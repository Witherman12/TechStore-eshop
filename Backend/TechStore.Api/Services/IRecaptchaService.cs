namespace TechStore.Api.Services;

public interface IRecaptchaService
{
    Task<bool> VerifyAsync(
        string? token,
        CancellationToken cancellationToken = default);
}