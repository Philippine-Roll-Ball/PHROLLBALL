using FirebaseAdmin.Auth;

namespace server.Services
{
    public sealed record VerifiedFirebaseUser(string Uid, string? Email);

    public interface IFirebaseTokenVerifier
    {
        Task<VerifiedFirebaseUser> VerifyIdTokenAsync(string idToken, CancellationToken cancellationToken = default);
    }

    public sealed class FirebaseTokenVerifier : IFirebaseTokenVerifier
    {
        public async Task<VerifiedFirebaseUser> VerifyIdTokenAsync(
            string idToken,
            CancellationToken cancellationToken = default)
        {
            var decodedToken = await FirebaseAuth.DefaultInstance.VerifyIdTokenAsync(idToken, cancellationToken);
            decodedToken.Claims.TryGetValue("email", out var emailClaim);

            return new VerifiedFirebaseUser(decodedToken.Uid, emailClaim?.ToString());
        }
    }
}
