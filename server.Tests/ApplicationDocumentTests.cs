using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Controllers;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;
using Xunit;

namespace server.Tests;

public class ApplicationDocumentTests
{
    private static readonly ApplicantIdentity Applicant =
        new("firebase-applicant-1", "applicant@example.com", null);

    private static async Task<int> CreateDraftApplicationAsync(
        ApplicationController controller,
        AppDbContext context)
    {
        var result = await controller.CreateApplication(new CreateApplicationDto
        {
            Type = "Organization",
            Payload = TestSupport.Json(TestSupport.OrganizationPayloadJson("Document Org"))
        });
        var created = Assert.IsType<CreatedAtActionResult>(result);
        return Assert.IsType<ApplicationDetailDto>(created.Value).ApplicationID;
    }

    [Fact]
    public async Task Validator_AcceptsPdfJpegAndPng()
    {
        var pdf = await ApplicationDocumentValidator.ValidateAsync(
            TestSupport.File("permit.pdf", "application/pdf", TestSupport.PdfBytes()));
        Assert.Null(pdf.Error);
        Assert.NotNull(pdf.Document);
        Assert.Equal("application/pdf", pdf.Document!.ContentType);
        Assert.Equal(".pdf", pdf.Document.Extension);

        var jpeg = await ApplicationDocumentValidator.ValidateAsync(
            TestSupport.File("photo.jpeg", "image/jpeg", TestSupport.JpegBytes()));
        Assert.Null(jpeg.Error);
        Assert.Equal("image/jpeg", jpeg.Document!.ContentType);

        var png = await ApplicationDocumentValidator.ValidateAsync(
            TestSupport.File("logo.png", "image/png", TestSupport.PngBytes()));
        Assert.Null(png.Error);
        Assert.Equal("image/png", png.Document!.ContentType);
    }

    [Fact]
    public async Task Validator_RejectsUnsupportedMismatchedOversizedAndEmptyFiles()
    {
        var unsupported = await ApplicationDocumentValidator.ValidateAsync(
            TestSupport.File("notes.txt", "text/plain", Encoding.UTF8.GetBytes("hello")));
        Assert.Null(unsupported.Document);
        Assert.Contains("Unsupported file type", unsupported.Error);

        var extensionMismatch = await ApplicationDocumentValidator.ValidateAsync(
            TestSupport.File("permit.png", "application/pdf", TestSupport.PdfBytes()));
        Assert.Null(extensionMismatch.Document);
        Assert.Contains("extension", extensionMismatch.Error, StringComparison.OrdinalIgnoreCase);

        var signatureMismatch = await ApplicationDocumentValidator.ValidateAsync(
            TestSupport.File("fake.pdf", "application/pdf", Encoding.UTF8.GetBytes("not a pdf")));
        Assert.Null(signatureMismatch.Document);
        Assert.Contains("does not match", signatureMismatch.Error);

        var empty = await ApplicationDocumentValidator.ValidateAsync(
            TestSupport.File("empty.pdf", "application/pdf", Array.Empty<byte>()));
        Assert.Null(empty.Document);
        Assert.Contains("empty", empty.Error, StringComparison.OrdinalIgnoreCase);

        var oversized = await ApplicationDocumentValidator.ValidateAsync(
            TestSupport.File(
                "large.pdf",
                "application/pdf",
                new byte[ApplicationDocumentValidator.MaxFileSizeBytes + 1]));
        Assert.Null(oversized.Document);
        Assert.Contains("10 MB", oversized.Error);

        var missing = await ApplicationDocumentValidator.ValidateAsync(null);
        Assert.Null(missing.Document);
        Assert.NotNull(missing.Error);
    }

    [Fact]
    public void SanitizeFileName_RemovesPathsControlsAndLimitsLength()
    {
        Assert.Equal("passport.pdf", ApplicationDocumentValidator.SanitizeFileName(@"C:\fakepath\passport.pdf"));
        Assert.Equal("passport.pdf", ApplicationDocumentValidator.SanitizeFileName("../../passport.pdf"));
        Assert.Equal("bad.pdf", ApplicationDocumentValidator.SanitizeFileName("bad\u0000name.pdf").Replace("name", string.Empty));
        Assert.Equal(string.Empty, ApplicationDocumentValidator.SanitizeFileName("   "));

        var longName = new string('a', 300) + ".pdf";
        var sanitized = ApplicationDocumentValidator.SanitizeFileName(longName);
        Assert.True(sanitized.Length <= 200);
        Assert.EndsWith(".pdf", sanitized);
    }

    [Fact]
    public async Task UploadDownloadDeleteLifecycle_UsesPrivateStorageAndAuthorizedAccess()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, resolver, storage, _, _) = TestSupport.CreateApplicationController(context, Applicant);
        var appId = await CreateDraftApplicationAsync(controller, context);

        var pdf = TestSupport.PdfBytes("private-document-content");
        var upload = await controller.UploadDocument(
            appId,
            new UploadApplicationDocumentDto
            {
                File = TestSupport.File(@"C:\fakepath\business-permit.pdf", "application/pdf", pdf),
                DocumentType = "Business Permit"
            });

        var created = Assert.IsType<ObjectResult>(upload);
        Assert.Equal(201, created.StatusCode);
        var uploadDto = Assert.IsType<ApplicationDocumentDto>(created.Value);
        Assert.Equal("Business Permit", uploadDto.DocumentType);
        Assert.Equal("business-permit.pdf", uploadDto.OriginalFileName);
        Assert.Equal("application/pdf", uploadDto.ContentType);
        Assert.Equal(pdf.LongLength, uploadDto.ByteSize);

        var document = await context.ApplicationDocuments.SingleAsync();
        Assert.StartsWith($"applications/{appId}/", document.StoragePath);
        Assert.EndsWith(".pdf", document.StoragePath);
        Assert.Equal(Applicant.Email, document.UploadedBy);
        Assert.Single(storage.Objects);
        Assert.Equal(pdf, storage.Objects[document.StoragePath].Content);
        Assert.DoesNotContain("http", document.StoragePath, StringComparison.OrdinalIgnoreCase);

        var download = await controller.DownloadDocument(appId, document.DocumentID);
        var fileResult = Assert.IsType<FileStreamResult>(download);
        await using (var downloaded = new MemoryStream())
        {
            await fileResult.FileStream.CopyToAsync(downloaded);
            Assert.Equal(pdf, downloaded.ToArray());
        }

        Assert.Equal("application/pdf", fileResult.ContentType);
        Assert.Equal("business-permit.pdf", fileResult.FileDownloadName);
        Assert.Equal("nosniff", controller.Response.Headers["X-Content-Type-Options"].ToString());

        resolver.Identity = new ApplicantIdentity("other-uid", "other@example.com", null);
        Assert.IsType<NotFoundObjectResult>(await controller.DownloadDocument(appId, document.DocumentID));
        Assert.IsType<NotFoundObjectResult>(await controller.DeleteDocument(appId, document.DocumentID));

        resolver.Identity = Applicant;
        var delete = await controller.DeleteDocument(appId, document.DocumentID);
        Assert.IsType<NoContentResult>(delete);
        Assert.Empty(context.ApplicationDocuments);
        Assert.Empty(storage.Objects);
    }

    [Fact]
    public async Task DownloadDocument_AllowsSuperAdminAndRejectsAnonymous()
    {
        await using var context = TestSupport.CreateContext();
        var (applicantController, resolver, storage, _, _) =
            TestSupport.CreateApplicationController(context, Applicant);
        var appId = await CreateDraftApplicationAsync(applicantController, context);
        var upload = await applicantController.UploadDocument(
            appId,
            new UploadApplicationDocumentDto
            {
                File = TestSupport.File("id.png", "image/png", TestSupport.PngBytes()),
                DocumentType = "Valid ID"
            });
        var docId = Assert.IsType<ApplicationDocumentDto>(
            Assert.IsType<ObjectResult>(upload).Value).DocumentID;

        resolver.Identity = null;
        Assert.IsType<UnauthorizedObjectResult>(
            await applicantController.DownloadDocument(appId, docId));

        var (superController, _, _, _, _) = TestSupport.CreateApplicationController(
            context,
            identity: null,
            currentUser: FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com"),
            storage: storage);
        var adminDownload = await superController.DownloadDocument(appId, docId);
        Assert.IsType<FileStreamResult>(adminDownload);
    }

    [Fact]
    public async Task UploadDocument_RejectsInvalidDocumentsAndUnknownApplication()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, _, storage, _, _) = TestSupport.CreateApplicationController(context, Applicant);
        var appId = await CreateDraftApplicationAsync(controller, context);

        var invalidFile = await controller.UploadDocument(
            appId,
            new UploadApplicationDocumentDto
            {
                File = TestSupport.File("virus.exe", "application/pdf", TestSupport.PdfBytes()),
                DocumentType = "Permit"
            });
        Assert.IsType<BadRequestObjectResult>(invalidFile);

        var missingType = await controller.UploadDocument(
            appId,
            new UploadApplicationDocumentDto
            {
                File = TestSupport.File("permit.pdf", "application/pdf", TestSupport.PdfBytes()),
                DocumentType = "   "
            });
        Assert.IsType<BadRequestObjectResult>(missingType);

        var missingApplication = await controller.UploadDocument(
            9999,
            new UploadApplicationDocumentDto
            {
                File = TestSupport.File("permit.pdf", "application/pdf", TestSupport.PdfBytes()),
                DocumentType = "Permit"
            });
        Assert.IsType<NotFoundObjectResult>(missingApplication);
        Assert.Empty(storage.Objects);
        Assert.Empty(context.ApplicationDocuments);
    }

    [Fact]
    public async Task DocumentMutations_AreBlockedForFinalApplicationsButAllowedWhileSubmitted()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, resolver, _, _, _) = TestSupport.CreateApplicationController(context, Applicant);
        var appId = await CreateDraftApplicationAsync(controller, context);

        var upload = await controller.UploadDocument(
            appId,
            new UploadApplicationDocumentDto
            {
                File = TestSupport.File("permit.pdf", "application/pdf", TestSupport.PdfBytes()),
                DocumentType = "Permit"
            });
        var docId = Assert.IsType<ApplicationDocumentDto>(
            Assert.IsType<ObjectResult>(upload).Value).DocumentID;

        Assert.IsType<OkObjectResult>(await controller.SubmitApplication(appId));

        var submittedUpload = await controller.UploadDocument(
            appId,
            new UploadApplicationDocumentDto
            {
                File = TestSupport.File("second.png", "image/png", TestSupport.PngBytes()),
                DocumentType = "Proof"
            });
        Assert.Equal(201, Assert.IsType<ObjectResult>(submittedUpload).StatusCode);

        var application = await context.Applications.SingleAsync(a => a.ApplicationID == appId);
        application.Status = ApplicationStatuses.Approved;
        await context.SaveChangesAsync();

        resolver.Identity = Applicant;
        var blockedUpload = await controller.UploadDocument(
            appId,
            new UploadApplicationDocumentDto
            {
                File = TestSupport.File("third.pdf", "application/pdf", TestSupport.PdfBytes()),
                DocumentType = "Late"
            });
        Assert.IsType<ConflictObjectResult>(blockedUpload);

        var blockedDelete = await controller.DeleteDocument(appId, docId);
        Assert.IsType<ConflictObjectResult>(blockedDelete);
    }
}
