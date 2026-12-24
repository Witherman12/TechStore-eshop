namespace TechStore.Api.Services;

public sealed class RecaptchaVerificationException : Exception
{
    public RecaptchaVerificationException(string message)
        : base(message)
    {
    }
}