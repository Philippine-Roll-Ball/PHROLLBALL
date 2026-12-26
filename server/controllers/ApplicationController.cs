using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;

namespace server.Controllers
{
    [ApiController]
    [Route("api/applications")]
    public class ApplicationController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IApplicantIdentityResolver _identityResolver;
        private readonly ICurrentUserService _currentUser;
        private readonly ApplicationPayloadService _payloadService;
        private readonly IApplicationDocumentStorage _documentStorage;
        private readonly IPlayerNumberGenerator _playerNumberGenerator;
        private readonly ILogger<ApplicationController> _logger;

        public ApplicationController(
            AppDbContext context,
            IApplicantIdentityResolver identityResolver,
            ICurrentUserService currentUser,
            ApplicationPayloadService payloadService,
            IApplicationDocumentStorage documentStorage,
            IPlayerNumberGenerator playerNumberGenerator,
            ILogger<ApplicationController> logger)
        {
            _context = context;
            _identityResolver = identityResolver;
            _currentUser = currentUser;
            _payloadService = payloadService;
            _documentStorage = documentStorage;
            _playerNumberGenerator = playerNumberGenerator;
            _logger = logger;
        }

        [HttpPost]
        public async Task<IActionResult> CreateApplication(
            [FromBody] CreateApplicationDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var identity = await ResolveIdentityAsync(cancellationToken);
                if (identity == null)
                {
                    return Unauthorized(new { message = "A valid PRBA session or Firebase ID token is required." });
                }

                var validation = _payloadService.Validate(request.Type, request.Payload);
                if (!validation.IsValid)
                {
                    return BadRequest(new { message = validation.Error });
                }

                var type = validation.CanonicalType!;
                int? organizationId = null;

                if (type == ApplicationTypes.Player)
                {
                    var playerPayload = (PlayerApplicationPayloadDto)validation.Payload!;
                    organizationId = playerPayload.OrganizationID;

                    var organizationError = await ValidateApprovedOrganizationAsync(organizationId, cancellationToken);
                    if (organizationError != null)
                    {
                        return BadRequest(new { message = organizationError });
                    }

                    var roleConflict = await CheckExistingUserRoleConflictAsync(identity, cancellationToken);
                    if (roleConflict != null)
                    {
                        return Conflict(new { message = roleConflict });
                    }
                }

                var now = DateTime.UtcNow;
                var application = new Application
                {
                    Type = type,
                    ApplicantFirebaseUid = identity.FirebaseUid,
                    ApplicantEmail = identity.Email,
                    ApplicantUserID = identity.UserId,
                    OrganizationID = organizationId,
                    Status = request.Submit ? ApplicationStatuses.Submitted : ApplicationStatuses.Draft,
                    PayloadJson = validation.CanonicalJson!,
                    SubmittedAt = request.Submit ? now : null,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await _context.Applications.AddAsync(application, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                return CreatedAtAction(
                    nameof(GetOwnApplication),
                    new { id = application.ApplicationID },
                    ToDetail(application));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create application.");
                return StatusCode(500, new { message = "Unable to create application." });
            }
        }

        [HttpGet]
        public async Task<IActionResult> GetOwnApplications(CancellationToken cancellationToken = default)
        {
            try
            {
                var identity = await ResolveIdentityAsync(cancellationToken);
                if (identity == null)
                {
                    return Unauthorized(new { message = "A valid PRBA session or Firebase ID token is required." });
                }

                var firebaseUid = identity.FirebaseUid;
                var emailLower = identity.Email.ToLowerInvariant();
                var userId = identity.UserId ?? string.Empty;

                var applications = await _context.Applications
                    .AsNoTracking()
                    .Include(a => a.Documents)
                    .Where(a =>
                        a.ApplicantFirebaseUid == firebaseUid
                        || a.ApplicantEmail.ToLower() == emailLower
                        || (userId != string.Empty && a.ApplicantUserID == userId))
                    .OrderByDescending(a => a.CreatedAt)
                    .ThenByDescending(a => a.ApplicationID)
                    .ToListAsync(cancellationToken);

                return Ok(applications.Select(ToSummary).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load applicant's applications.");
                return StatusCode(500, new { message = "Unable to load applications." });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetOwnApplication(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var identity = await ResolveIdentityAsync(cancellationToken);
                if (identity == null)
                {
                    return Unauthorized(new { message = "A valid PRBA session or Firebase ID token is required." });
                }

                var application = await _context.Applications
                    .AsNoTracking()
                    .Include(a => a.Documents)
                    .FirstOrDefaultAsync(a => a.ApplicationID == id, cancellationToken);

                if (application == null || !IsOwnedBy(application, identity))
                {
                    return NotFound(new { message = "Application not found." });
                }

                return Ok(ToDetail(application));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load application {ApplicationID}.", id);
                return StatusCode(500, new { message = "Unable to load application." });
            }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateApplication(
            int id,
            [FromBody] UpdateApplicationPayloadDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var identity = await ResolveIdentityAsync(cancellationToken);
                if (identity == null)
                {
                    return Unauthorized(new { message = "A valid PRBA session or Firebase ID token is required." });
                }

                var application = await _context.Applications
                    .Include(a => a.Documents)
                    .FirstOrDefaultAsync(a => a.ApplicationID == id, cancellationToken);

                if (application == null || !IsOwnedBy(application, identity))
                {
                    return NotFound(new { message = "Application not found." });
                }

                if (application.Status != ApplicationStatuses.Draft
                    && application.Status != ApplicationStatuses.NeedsRevision)
                {
                    return Conflict(new { message = "This application can no longer be edited." });
                }

                var validation = _payloadService.Validate(application.Type, request.Payload);
                if (!validation.IsValid)
                {
                    return BadRequest(new { message = validation.Error });
                }

                if (application.Type == ApplicationTypes.Player)
                {
                    var playerPayload = (PlayerApplicationPayloadDto)validation.Payload!;
                    var organizationError = await ValidateApprovedOrganizationAsync(
                        playerPayload.OrganizationID,
                        cancellationToken);
                    if (organizationError != null)
                    {
                        return BadRequest(new { message = organizationError });
                    }

                    var roleConflict = await CheckExistingUserRoleConflictAsync(identity, cancellationToken);
                    if (roleConflict != null)
                    {
                        return Conflict(new { message = roleConflict });
                    }

                    application.OrganizationID = playerPayload.OrganizationID;
                }

                application.PayloadJson = validation.CanonicalJson!;
                application.UpdatedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync(cancellationToken);

                return Ok(ToDetail(application));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update application {ApplicationID}.", id);
                return StatusCode(500, new { message = "Unable to update application." });
            }
        }

        [HttpPost("{id:int}/submit")]
        public async Task<IActionResult> SubmitApplication(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var identity = await ResolveIdentityAsync(cancellationToken);
                if (identity == null)
                {
                    return Unauthorized(new { message = "A valid PRBA session or Firebase ID token is required." });
                }

                var application = await _context.Applications
                    .Include(a => a.Documents)
                    .FirstOrDefaultAsync(a => a.ApplicationID == id, cancellationToken);

                if (application == null || !IsOwnedBy(application, identity))
                {
                    return NotFound(new { message = "Application not found." });
                }

                if (application.Status != ApplicationStatuses.Draft
                    && application.Status != ApplicationStatuses.NeedsRevision)
                {
                    return Conflict(new { message = "Only draft or revision-requested applications can be submitted." });
                }

                PayloadValidationResult validation;
                try
                {
                    using var document = JsonDocument.Parse(application.PayloadJson);
                    validation = _payloadService.Validate(application.Type, document.RootElement);
                }
                catch (JsonException)
                {
                    return BadRequest(new { message = "Application payload has an invalid format." });
                }

                if (!validation.IsValid)
                {
                    return BadRequest(new { message = validation.Error });
                }

                if (application.Type == ApplicationTypes.Player)
                {
                    var playerPayload = (PlayerApplicationPayloadDto)validation.Payload!;
                    var organizationError = await ValidateApprovedOrganizationAsync(
                        playerPayload.OrganizationID,
                        cancellationToken);
                    if (organizationError != null)
                    {
                        return BadRequest(new { message = organizationError });
                    }

                    var roleConflict = await CheckExistingUserRoleConflictAsync(identity, cancellationToken);
                    if (roleConflict != null)
                    {
                        return Conflict(new { message = roleConflict });
                    }

                    application.OrganizationID = playerPayload.OrganizationID;
                }

                var now = DateTime.UtcNow;
                application.PayloadJson = validation.CanonicalJson!;
                application.Status = ApplicationStatuses.Submitted;
                application.SubmittedAt = now;
                application.UpdatedAt = now;
                application.ReviewedBy = null;
                application.ReviewedAt = null;
                application.ReviewRemarks = null;

                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ToDetail(application));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to submit application {ApplicationID}.", id);
                return StatusCode(500, new { message = "Unable to submit application." });
            }
        }

        [HttpPost("{id:int}/documents")]
        [RequestSizeLimit(12 * 1024 * 1024)]
        [RequestFormLimits(MultipartBodyLengthLimit = 12 * 1024 * 1024)]
        public async Task<IActionResult> UploadDocument(
            int id,
            [FromForm] UploadApplicationDocumentDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var identity = await ResolveIdentityAsync(cancellationToken);
                if (identity == null)
                {
                    return Unauthorized(new { message = "A valid PRBA session or Firebase ID token is required." });
                }

                var application = await _context.Applications
                    .FirstOrDefaultAsync(a => a.ApplicationID == id, cancellationToken);

                if (application == null || !IsOwnedBy(application, identity))
                {
                    return NotFound(new { message = "Application not found." });
                }

                if (application.Status != ApplicationStatuses.Draft
                    && application.Status != ApplicationStatuses.Submitted
                    && application.Status != ApplicationStatuses.NeedsRevision)
                {
                    return Conflict(new { message = "Documents cannot be uploaded for this application status." });
                }

                var documentType = request.DocumentType?.Trim();
                if (string.IsNullOrWhiteSpace(documentType))
                {
                    return BadRequest(new { message = "Document type is required." });
                }

                if (documentType.Length > 50)
                {
                    return BadRequest(new { message = "Document type must be 50 characters or fewer." });
                }

                var (validated, validationError) =
                    await ApplicationDocumentValidator.ValidateAsync(request.File, cancellationToken);
                if (validated == null)
                {
                    return BadRequest(new { message = validationError ?? "Invalid document file." });
                }

                var objectPath = $"applications/{application.ApplicationID}/{Guid.NewGuid():N}{validated.Extension}";

                try
                {
                    using var stream = new MemoryStream(validated.Content);
                    await _documentStorage.UploadAsync(
                        objectPath,
                        stream,
                        validated.ContentType,
                        cancellationToken);

                    var document = new ApplicationDocument
                    {
                        ApplicationID = application.ApplicationID,
                        DocumentType = documentType,
                        OriginalFileName = validated.OriginalFileName,
                        StoragePath = objectPath,
                        ContentType = validated.ContentType,
                        ByteSize = validated.ByteSize,
                        UploadedBy = identity.Email,
                        UploadedAt = DateTime.UtcNow
                    };

                    await _context.ApplicationDocuments.AddAsync(document, cancellationToken);
                    application.UpdatedAt = DateTime.UtcNow;
                    await _context.SaveChangesAsync(cancellationToken);

                    return StatusCode(StatusCodes.Status201Created, ToDocumentDto(document));
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to store document for application {ApplicationID}.", application.ApplicationID);
                    try
                    {
                        await _documentStorage.DeleteAsync(objectPath, cancellationToken);
                    }
                    catch (Exception cleanupEx)
                    {
                        _logger.LogWarning(cleanupEx, "Failed to clean up uploaded document {ObjectPath}.", objectPath);
                    }

                    return StatusCode(500, new { message = "Unable to store the document. Please try again." });
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to upload application document for application {ApplicationID}.", id);
                return StatusCode(500, new { message = "Unable to upload document." });
            }
        }

        [HttpDelete("{id:int}/documents/{documentId:int}")]
        public async Task<IActionResult> DeleteDocument(
            int id,
            int documentId,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var identity = await ResolveIdentityAsync(cancellationToken);
                if (identity == null)
                {
                    return Unauthorized(new { message = "A valid PRBA session or Firebase ID token is required." });
                }

                var application = await _context.Applications
                    .Include(a => a.Documents)
                    .FirstOrDefaultAsync(a => a.ApplicationID == id, cancellationToken);

                if (application == null || !IsOwnedBy(application, identity))
                {
                    return NotFound(new { message = "Application not found." });
                }

                if (application.Status != ApplicationStatuses.Draft
                    && application.Status != ApplicationStatuses.Submitted
                    && application.Status != ApplicationStatuses.NeedsRevision)
                {
                    return Conflict(new { message = "Documents cannot be removed for this application status." });
                }

                var document = application.Documents.FirstOrDefault(d => d.DocumentID == documentId);
                if (document == null)
                {
                    return NotFound(new { message = "Document not found." });
                }

                var storagePath = document.StoragePath;
                _context.ApplicationDocuments.Remove(document);
                application.UpdatedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync(cancellationToken);

                try
                {
                    await _documentStorage.DeleteAsync(storagePath, cancellationToken);
                }
                catch (Exception cleanupEx)
                {
                    _logger.LogWarning(cleanupEx, "Failed to remove document object {StoragePath}.", storagePath);
                }

                return NoContent();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete document {DocumentID} for application {ApplicationID}.", documentId, id);
                return StatusCode(500, new { message = "Unable to delete document." });
            }
        }

        [HttpGet("{id:int}/documents/{documentId:int}/download")]
        public async Task<IActionResult> DownloadDocument(
            int id,
            int documentId,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var application = await _context.Applications
                    .AsNoTracking()
                    .Include(a => a.Documents)
                    .FirstOrDefaultAsync(a => a.ApplicationID == id, cancellationToken);

                if (application == null)
                {
                    return NotFound(new { message = "Application not found." });
                }

                if (!_currentUser.IsSuperAdmin)
                {
                    var identity = await ResolveIdentityAsync(cancellationToken);
                    if (identity == null)
                    {
                        return Unauthorized(new { message = "A valid PRBA session or Firebase ID token is required." });
                    }

                    if (!IsOwnedBy(application, identity))
                    {
                        return NotFound(new { message = "Application not found." });
                    }
                }

                var document = application.Documents.FirstOrDefault(d => d.DocumentID == documentId);
                if (document == null)
                {
                    return NotFound(new { message = "Document not found." });
                }

                try
                {
                    var stream = await _documentStorage.DownloadAsync(document.StoragePath, cancellationToken);
                    Response.Headers["X-Content-Type-Options"] = "nosniff";
                    return File(stream, document.ContentType, document.OriginalFileName);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to retrieve document {DocumentID} for application {ApplicationID}.", documentId, id);
                    return StatusCode(500, new { message = "Unable to download document." });
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to download document {DocumentID} for application {ApplicationID}.", documentId, id);
                return StatusCode(500, new { message = "Unable to download document." });
            }
        }

        [HttpGet("admin")]
        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        public async Task<IActionResult> GetApplicationsForReview(
            [FromQuery] string? type = null,
            [FromQuery] string? status = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var query = _context.Applications.AsNoTracking().Include(a => a.Documents).AsQueryable();

                if (!string.IsNullOrWhiteSpace(type))
                {
                    var normalizedType = ApplicationTypes.Normalize(type);
                    if (normalizedType == null)
                    {
                        return BadRequest(new { message = "Invalid application type filter." });
                    }

                    query = query.Where(a => a.Type == normalizedType);
                }

                if (!string.IsNullOrWhiteSpace(status))
                {
                    var normalizedStatus = ApplicationStatuses.Normalize(status);
                    if (normalizedStatus == null)
                    {
                        return BadRequest(new { message = "Invalid application status filter." });
                    }

                    query = query.Where(a => a.Status == normalizedStatus);
                }

                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim().ToLowerInvariant();
                    query = query.Where(a =>
                        a.ApplicantEmail.ToLower().Contains(term)
                        || a.PayloadJson.ToLower().Contains(term));
                }

                var safePage = Math.Max(1, page);
                var safePageSize = Math.Clamp(pageSize, 1, 100);

                var total = await query.CountAsync(cancellationToken);
                var applications = await query
                    .OrderByDescending(a => a.CreatedAt)
                    .ThenByDescending(a => a.ApplicationID)
                    .Skip((safePage - 1) * safePageSize)
                    .Take(safePageSize)
                    .ToListAsync(cancellationToken);

                return Ok(new PagedResultDto<ApplicationSummaryDto>
                {
                    Items = applications.Select(ToSummary).ToList(),
                    Total = total,
                    Page = safePage,
                    PageSize = safePageSize
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load applications for review.");
                return StatusCode(500, new { message = "Unable to load applications." });
            }
        }

        [HttpGet("admin/{id:int}")]
        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        public async Task<IActionResult> GetApplicationForReview(
            int id,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var application = await _context.Applications
                    .AsNoTracking()
                    .Include(a => a.Documents)
                    .FirstOrDefaultAsync(a => a.ApplicationID == id, cancellationToken);

                if (application == null)
                {
                    return NotFound(new { message = "Application not found." });
                }

                return Ok(ToDetail(application));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load application {ApplicationID} for review.", id);
                return StatusCode(500, new { message = "Unable to load application." });
            }
        }

        [HttpPost("{id:int}/review")]
        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        public async Task<IActionResult> ReviewApplication(
            int id,
            [FromBody] ReviewApplicationDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var decision = NormalizeReviewDecision(request.Decision);
                if (decision == null)
                {
                    return BadRequest(new
                    {
                        message = "Invalid review decision. Allowed decisions are UnderReview, Approved, Rejected, and NeedsRevision."
                    });
                }

                var remarks = request.Remarks?.Trim();
                if (decision != ApplicationStatuses.UnderReview && string.IsNullOrWhiteSpace(remarks))
                {
                    return BadRequest(new { message = "Review remarks are required for approval, rejection, or revision requests." });
                }

                if (remarks != null && remarks.Length > 1000)
                {
                    return BadRequest(new { message = "Review remarks must be 1000 characters or fewer." });
                }

                var application = await _context.Applications
                    .Include(a => a.Documents)
                    .FirstOrDefaultAsync(a => a.ApplicationID == id, cancellationToken);

                if (application == null)
                {
                    return NotFound(new { message = "Application not found." });
                }

                if (application.Status == ApplicationStatuses.Approved
                    || application.Status == ApplicationStatuses.Rejected)
                {
                    return Conflict(new { message = "This application has already been reviewed." });
                }

                if (application.Status != ApplicationStatuses.Submitted
                    && application.Status != ApplicationStatuses.UnderReview)
                {
                    return Conflict(new { message = "Only submitted applications can be reviewed." });
                }

                if (decision == ApplicationStatuses.UnderReview)
                {
                    if (application.Status != ApplicationStatuses.UnderReview)
                    {
                        application.Status = ApplicationStatuses.UnderReview;
                        application.UpdatedAt = DateTime.UtcNow;
                        await _context.SaveChangesAsync(cancellationToken);
                    }

                    return Ok(ToDetail(application));
                }

                if (decision == ApplicationStatuses.NeedsRevision)
                {
                    application.Status = ApplicationStatuses.NeedsRevision;
                    application.ReviewRemarks = remarks;
                    application.ReviewedBy = GetActor();
                    application.ReviewedAt = DateTime.UtcNow;
                    application.UpdatedAt = DateTime.UtcNow;
                    await _context.SaveChangesAsync(cancellationToken);
                    return Ok(ToDetail(application));
                }

                if (decision == ApplicationStatuses.Rejected)
                {
                    application.Status = ApplicationStatuses.Rejected;
                    application.ReviewRemarks = remarks;
                    application.ReviewedBy = GetActor();
                    application.ReviewedAt = DateTime.UtcNow;
                    application.UpdatedAt = DateTime.UtcNow;
                    await _context.SaveChangesAsync(cancellationToken);
                    return Ok(ToDetail(application));
                }

                return await ApproveApplicationAsync(application, remarks!, cancellationToken);
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "Review of application {ApplicationID} conflicted with existing data.", id);
                return Conflict(new { message = "The review could not be completed because the record conflicts with existing data." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to review application {ApplicationID}.", id);
                return StatusCode(500, new { message = "Unable to review application." });
            }
        }

        private async Task<IActionResult> ApproveApplicationAsync(
            Application application,
            string remarks,
            CancellationToken cancellationToken)
        {
            PayloadValidationResult validation;
            try
            {
                using var document = JsonDocument.Parse(application.PayloadJson);
                validation = _payloadService.Validate(application.Type, document.RootElement);
            }
            catch (JsonException)
            {
                return Conflict(new { message = "Application payload is invalid and cannot be approved." });
            }

            if (!validation.IsValid)
            {
                return Conflict(new { message = $"Application payload is invalid: {validation.Error}" });
            }

            var now = DateTime.UtcNow;
            var actor = GetActor();
            var existingUser = await FindExistingUserAsync(application, cancellationToken);

            if (application.Type == ApplicationTypes.Organization)
            {
                var payload = (OrganizationApplicationPayloadDto)validation.Payload!;
                var organizationDetails = payload.Organization;
                var representative = payload.Representative;

                var nameLower = organizationDetails.Name.ToLowerInvariant();
                if (await _context.Organizations.AnyAsync(
                        o => o.Name.ToLower() == nameLower,
                        cancellationToken))
                {
                    return Conflict(new { message = "An organization with this name already exists." });
                }

                if (organizationDetails.Acronym != null)
                {
                    var acronymLower = organizationDetails.Acronym.ToLowerInvariant();
                    if (await _context.Organizations.AnyAsync(
                            o => o.Acronym != null && o.Acronym.ToLower() == acronymLower,
                            cancellationToken))
                    {
                        return Conflict(new { message = "An organization with this acronym already exists." });
                    }
                }

                if (existingUser != null)
                {
                    if (RoleNames.IsSuperAdmin(existingUser.Role))
                    {
                        // Keep the higher privilege; still associate the organization.
                    }
                    else if (RoleNames.IsOrganizationAdmin(existingUser.Role))
                    {
                        if (existingUser.OrganizationID != null)
                        {
                            return Conflict(new { message = "The applicant account is already linked to another organization." });
                        }
                    }
                    else
                    {
                        existingUser.Role = RoleNames.OrganizationAdmin;
                    }

                    if (!RoleNames.IsSuperAdmin(existingUser.Role))
                    {
                        ApplyRepresentativeProfile(existingUser, representative);
                    }

                    if (string.IsNullOrWhiteSpace(existingUser.MembershipStatus))
                    {
                        existingUser.MembershipStatus = "Active";
                    }

                    application.ApplicantUserID = existingUser.UserID;
                }

                var organization = new Organization
                {
                    Name = organizationDetails.Name,
                    Acronym = organizationDetails.Acronym,
                    Address = organizationDetails.Address,
                    ContactEmail = organizationDetails.ContactEmail,
                    ContactPhone = organizationDetails.ContactPhone,
                    Description = organizationDetails.Description,
                    LogoUrl = organizationDetails.LogoUrl,
                    Status = OrganizationStatuses.Approved,
                    CreatedAt = now,
                    UpdatedAt = now,
                    ApprovedBy = actor,
                    ApprovedAt = now
                };

                await _context.Organizations.AddAsync(organization, cancellationToken);

                if (existingUser != null)
                {
                    existingUser.Organization = organization;
                }
                else
                {
                    var newAdmin = new OrganizationAdmin
                    {
                        UserID = application.ApplicantFirebaseUid,
                        Email = application.ApplicantEmail,
                        Role = RoleNames.OrganizationAdmin,
                        BirthDate = representative.BirthDate,
                        DateRegistered = now,
                        Organization = organization,
                        MembershipStatus = "Active",
                        FirstName = representative.FirstName,
                        MiddleName = representative.MiddleName,
                        LastName = representative.LastName,
                        Suffix = representative.Suffix,
                        ContactNumber = representative.ContactNumber,
                        Address = representative.Address,
                        Sex = representative.Sex,
                        EducationalAttainment = representative.EducationalAttainment,
                        Nationality = representative.Nationality,
                        Occupation = representative.Occupation,
                        OtherSports = representative.OtherSports?.ToList() ?? new List<string?>()
                    };

                    await _context.Users.AddAsync(newAdmin, cancellationToken);
                    application.ApplicantUserID = newAdmin.UserID;
                }

                application.Organization = organization;
            }
            else if (application.Type == ApplicationTypes.Player)
            {
                var payload = (PlayerApplicationPayloadDto)validation.Payload!;
                Organization? organization = null;

                if (payload.OrganizationID.HasValue)
                {
                    organization = await _context.Organizations
                        .FirstOrDefaultAsync(o => o.OrganizationID == payload.OrganizationID.Value, cancellationToken);

                    if (organization == null
                        || !string.Equals(organization.Status, OrganizationStatuses.Approved, StringComparison.OrdinalIgnoreCase))
                    {
                        return Conflict(new { message = "Selected organization was not found or is not approved." });
                    }
                }

                if (existingUser != null)
                {
                    if (!RoleNames.IsPlayer(existingUser.Role))
                    {
                        return Conflict(new { message = "An account with this email already exists with a different role." });
                    }

                    ApplyPlayerProfile(existingUser, payload);
                    existingUser.Organization = organization;
                    existingUser.MembershipStatus = "Active";

                    if (string.IsNullOrWhiteSpace(existingUser.PlayerNumber))
                    {
                        existingUser.PlayerNumber = await _playerNumberGenerator.GenerateAsync(cancellationToken);
                    }

                    application.ApplicantUserID = existingUser.UserID;
                }
                else
                {
                    var player = new Player
                    {
                        UserID = application.ApplicantFirebaseUid,
                        Email = application.ApplicantEmail,
                        Role = RoleNames.Player,
                        BirthDate = payload.BirthDate,
                        DateRegistered = now,
                        Organization = organization,
                        MembershipStatus = "Active",
                        PlayerNumber = await _playerNumberGenerator.GenerateAsync(cancellationToken),
                        FirstName = payload.FirstName,
                        MiddleName = payload.MiddleName,
                        LastName = payload.LastName,
                        Suffix = payload.Suffix,
                        ContactNumber = payload.ContactNumber,
                        Address = payload.Address,
                        Sex = payload.Sex,
                        EducationalAttainment = payload.EducationalAttainment,
                        ProfileImageUrl = payload.ProfileImageUrl,
                        Nationality = payload.Nationality,
                        Occupation = payload.Occupation,
                        OtherSports = payload.OtherSports?.ToList() ?? new List<string?>()
                    };

                    await _context.Users.AddAsync(player, cancellationToken);
                    application.ApplicantUserID = player.UserID;
                }

                application.Organization = organization;
            }
            else
            {
                return Conflict(new { message = "Unsupported application type." });
            }

            application.Status = ApplicationStatuses.Approved;
            application.ReviewRemarks = remarks;
            application.ReviewedBy = actor;
            application.ReviewedAt = now;
            application.UpdatedAt = now;

            await _context.SaveChangesAsync(cancellationToken);
            return Ok(ToDetail(application));
        }

        private async Task<User?> FindExistingUserAsync(
            Application application,
            CancellationToken cancellationToken)
        {
            var firebaseUid = application.ApplicantFirebaseUid;
            var applicantUserId = application.ApplicantUserID;
            var emailLower = application.ApplicantEmail.ToLowerInvariant();

            return await _context.Users.FirstOrDefaultAsync(
                u => u.UserID == firebaseUid
                    || (applicantUserId != null && u.UserID == applicantUserId)
                    || (u.Email != null && u.Email.ToLower() == emailLower),
                cancellationToken);
        }

        private async Task<string?> ValidateApprovedOrganizationAsync(
            int? organizationId,
            CancellationToken cancellationToken)
        {
            if (!organizationId.HasValue)
            {
                return null;
            }

            var organization = await _context.Organizations
                .AsNoTracking()
                .FirstOrDefaultAsync(o => o.OrganizationID == organizationId.Value, cancellationToken);

            if (organization == null
                || !string.Equals(organization.Status, OrganizationStatuses.Approved, StringComparison.OrdinalIgnoreCase))
            {
                return "Selected organization was not found or is not approved.";
            }

            return null;
        }

        private async Task<string?> CheckExistingUserRoleConflictAsync(
            ApplicantIdentity identity,
            CancellationToken cancellationToken)
        {
            var firebaseUid = identity.FirebaseUid;
            var userId = identity.UserId;
            var emailLower = identity.Email.ToLowerInvariant();

            var existingUser = await _context.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    u => u.UserID == firebaseUid
                        || (userId != null && u.UserID == userId)
                        || (u.Email != null && u.Email.ToLower() == emailLower),
                    cancellationToken);

            if (existingUser != null && !RoleNames.IsPlayer(existingUser.Role))
            {
                return "An account with this email already exists with a different role.";
            }

            return null;
        }

        private Task<ApplicantIdentity?> ResolveIdentityAsync(CancellationToken cancellationToken)
        {
            return _identityResolver.ResolveAsync(Request, cancellationToken);
        }

        private string GetActor()
        {
            return _currentUser.Email ?? _currentUser.UserId ?? "system";
        }

        private static bool IsOwnedBy(Application application, ApplicantIdentity identity)
        {
            return string.Equals(application.ApplicantFirebaseUid, identity.FirebaseUid, StringComparison.OrdinalIgnoreCase)
                || string.Equals(application.ApplicantEmail, identity.Email, StringComparison.OrdinalIgnoreCase)
                || (application.ApplicantUserID != null
                    && identity.UserId != null
                    && string.Equals(application.ApplicantUserID, identity.UserId, StringComparison.OrdinalIgnoreCase));
        }

        private static string? NormalizeReviewDecision(string? decision)
        {
            return decision?.Trim().ToLowerInvariant() switch
            {
                "underreview" or "under_review" or "under review" or "startreview" or "start_review" =>
                    ApplicationStatuses.UnderReview,
                "approved" or "approve" => ApplicationStatuses.Approved,
                "rejected" or "reject" => ApplicationStatuses.Rejected,
                "needsrevision" or "needs_revision" or "needs revision" or "requestrevision"
                    or "request_revision" or "revision" => ApplicationStatuses.NeedsRevision,
                _ => null
            };
        }

        private static void ApplyRepresentativeProfile(User user, RepresentativeDetailsDto representative)
        {
            user.FirstName = representative.FirstName;
            user.MiddleName = representative.MiddleName;
            user.LastName = representative.LastName;
            user.Suffix = representative.Suffix;
            user.ContactNumber = representative.ContactNumber;
            user.BirthDate = representative.BirthDate;
            user.Address = representative.Address;
            user.Sex = representative.Sex;
            user.EducationalAttainment = representative.EducationalAttainment;
            user.Nationality = representative.Nationality;
            user.Occupation = representative.Occupation;
            user.OtherSports = representative.OtherSports?.ToList() ?? new List<string?>();
        }

        private static void ApplyPlayerProfile(User user, PlayerApplicationPayloadDto payload)
        {
            user.FirstName = payload.FirstName;
            user.MiddleName = payload.MiddleName;
            user.LastName = payload.LastName;
            user.Suffix = payload.Suffix;
            user.ContactNumber = payload.ContactNumber;
            user.BirthDate = payload.BirthDate;
            user.Address = payload.Address;
            user.Sex = payload.Sex;
            user.EducationalAttainment = payload.EducationalAttainment;
            user.ProfileImageUrl = payload.ProfileImageUrl;
            user.Nationality = payload.Nationality;
            user.Occupation = payload.Occupation;
            user.OtherSports = payload.OtherSports?.ToList() ?? new List<string?>();
        }

        private static ApplicationSummaryDto ToSummary(Application application)
        {
            return new ApplicationSummaryDto
            {
                ApplicationID = application.ApplicationID,
                Type = application.Type,
                Status = application.Status,
                ApplicantEmail = application.ApplicantEmail,
                OrganizationID = application.OrganizationID,
                SubmittedAt = application.SubmittedAt,
                ReviewedBy = application.ReviewedBy,
                ReviewedAt = application.ReviewedAt,
                ReviewRemarks = application.ReviewRemarks,
                CreatedAt = application.CreatedAt,
                UpdatedAt = application.UpdatedAt,
                DocumentCount = application.Documents?.Count ?? 0
            };
        }

        private static ApplicationDetailDto ToDetail(Application application)
        {
            return new ApplicationDetailDto
            {
                ApplicationID = application.ApplicationID,
                Type = application.Type,
                Status = application.Status,
                ApplicantEmail = application.ApplicantEmail,
                ApplicantUserID = application.ApplicantUserID ?? string.Empty,
                OrganizationID = application.OrganizationID,
                SubmittedAt = application.SubmittedAt,
                ReviewedBy = application.ReviewedBy,
                ReviewedAt = application.ReviewedAt,
                ReviewRemarks = application.ReviewRemarks,
                CreatedAt = application.CreatedAt,
                UpdatedAt = application.UpdatedAt,
                DocumentCount = application.Documents?.Count ?? 0,
                Payload = ParsePayload(application.PayloadJson),
                Documents = application.Documents?.Select(ToDocumentDto).ToList() ?? new List<ApplicationDocumentDto>()
            };
        }

        private static ApplicationDocumentDto ToDocumentDto(ApplicationDocument document)
        {
            return new ApplicationDocumentDto
            {
                DocumentID = document.DocumentID,
                DocumentType = document.DocumentType,
                OriginalFileName = document.OriginalFileName,
                ContentType = document.ContentType,
                ByteSize = document.ByteSize,
                UploadedAt = document.UploadedAt
            };
        }

        private static JsonElement ParsePayload(string payloadJson)
        {
            try
            {
                using var document = JsonDocument.Parse(payloadJson);
                return document.RootElement.Clone();
            }
            catch (JsonException)
            {
                return default;
            }
        }
    }
}
