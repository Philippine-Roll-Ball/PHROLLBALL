using Google;
using Google.Cloud.Storage.V1;

namespace server.Services
{
    public interface IApplicationDocumentStorage
    {
        Task UploadAsync(
            string objectPath,
            Stream content,
            string contentType,
            CancellationToken cancellationToken = default);

        Task<Stream> DownloadAsync(string objectPath, CancellationToken cancellationToken = default);

        Task DeleteAsync(string objectPath, CancellationToken cancellationToken = default);
    }

    /// <summary>
    /// Stores application documents in a private Cloud Storage bucket. Objects are
    /// only read back through authorized API endpoints and are never made public.
    /// </summary>
    public sealed class GoogleCloudApplicationDocumentStorage : IApplicationDocumentStorage
    {
        private const string DefaultBucket = "prbf-895e5.firebasestorage.app";
        private readonly StorageClient _storageClient;
        private readonly string _bucketName;

        public GoogleCloudApplicationDocumentStorage(
            StorageClient storageClient,
            IConfiguration configuration)
        {
            _storageClient = storageClient;
            var configuredBucket = configuration["Firebase:StorageBucket"];
            _bucketName = string.IsNullOrWhiteSpace(configuredBucket)
                ? DefaultBucket
                : configuredBucket.Trim();
        }

        public async Task UploadAsync(
            string objectPath,
            Stream content,
            string contentType,
            CancellationToken cancellationToken = default)
        {
            await _storageClient.UploadObjectAsync(
                _bucketName,
                objectPath,
                contentType,
                content,
                cancellationToken: cancellationToken);
        }

        public async Task<Stream> DownloadAsync(
            string objectPath,
            CancellationToken cancellationToken = default)
        {
            var buffer = new MemoryStream();
            await _storageClient.DownloadObjectAsync(
                _bucketName,
                objectPath,
                buffer,
                cancellationToken: cancellationToken);
            buffer.Position = 0;
            return buffer;
        }

        public async Task DeleteAsync(
            string objectPath,
            CancellationToken cancellationToken = default)
        {
            try
            {
                await _storageClient.DeleteObjectAsync(
                    _bucketName,
                    objectPath,
                    cancellationToken: cancellationToken);
            }
            catch (GoogleApiException ex) when (ex.HttpStatusCode == System.Net.HttpStatusCode.NotFound)
            {
                // Already removed; nothing to clean up.
            }
        }
    }
}
