using System.Net;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;

namespace server.Services
{
    public interface IGalleryImageStorage
    {
        Task<string> UploadAsync(
            string objectName,
            Stream content,
            string contentType,
            CancellationToken cancellationToken = default);

        Task DeleteAsync(string objectName, CancellationToken cancellationToken = default);
    }

    /// <summary>
    /// Stores gallery image files in an Azure Blob Storage container. The
    /// container is expected to allow public read access for image display;
    /// if it does not exist, it is created with public blob access.
    /// </summary>
    public sealed class AzureBlobGalleryImageStorage : IGalleryImageStorage
    {
        private readonly BlobContainerClient? _containerClient;
        private readonly SemaphoreSlim _containerLock = new(1, 1);
        private volatile bool _containerEnsured;

        public AzureBlobGalleryImageStorage(IConfiguration configuration)
        {
            var connectionString = configuration["AzureBlobStorage:ConnectionString"];
            var containerName = configuration["AzureBlobStorage:ContainerName"];

            if (string.IsNullOrWhiteSpace(connectionString) || string.IsNullOrWhiteSpace(containerName))
            {
                return;
            }

            try
            {
                var serviceClient = new BlobServiceClient(connectionString);
                _containerClient = serviceClient.GetBlobContainerClient(containerName.Trim());
            }
            catch
            {
                // Invalid configuration is reported when storage is used rather than crashing startup.
                _containerClient = null;
            }
        }

        public async Task<string> UploadAsync(
            string objectName,
            Stream content,
            string contentType,
            CancellationToken cancellationToken = default)
        {
            var container = await GetContainerAsync(cancellationToken);
            var blobClient = container.GetBlobClient(objectName);

            await blobClient.UploadAsync(
                content,
                new BlobUploadOptions
                {
                    HttpHeaders = new BlobHttpHeaders
                    {
                        ContentType = contentType,
                        CacheControl = "public, max-age=31536000"
                    }
                },
                cancellationToken);

            return blobClient.Uri.ToString();
        }

        public async Task DeleteAsync(string objectName, CancellationToken cancellationToken = default)
        {
            if (_containerClient == null)
            {
                return;
            }

            try
            {
                await _containerClient.GetBlobClient(objectName)
                    .DeleteIfExistsAsync(cancellationToken: cancellationToken);
            }
            catch (Azure.RequestFailedException ex) when (ex.Status == (int)HttpStatusCode.NotFound)
            {
                // Already removed; nothing to clean up.
            }
        }

        private async Task<BlobContainerClient> GetContainerAsync(CancellationToken cancellationToken)
        {
            var container = _containerClient;
            if (container == null)
            {
                throw new InvalidOperationException(
                    "Azure Blob Storage is not configured. Set 'AzureBlobStorage:ConnectionString' and " +
                    "'AzureBlobStorage:ContainerName' in configuration before uploading gallery images.");
            }

            if (!_containerEnsured)
            {
                await _containerLock.WaitAsync(cancellationToken);
                try
                {
                    if (!_containerEnsured)
                    {
                        await container.CreateIfNotExistsAsync(
                            PublicAccessType.Blob,
                            cancellationToken: cancellationToken);
                        _containerEnsured = true;
                    }
                }
                finally
                {
                    _containerLock.Release();
                }
            }

            return container;
        }
    }
}
