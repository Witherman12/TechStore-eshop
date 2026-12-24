using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace TechStore.Api.Services;

public class RecaptchaService : IRecaptchaService
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly ILogger<RecaptchaService> _logger;

    public RecaptchaService(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<RecaptchaService> logger)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<bool> VerifyAsync(
        string? token,
        CancellationToken cancellationToken = default)
    {
        var enabled = _configuration.GetValue<bool>(
            "Recaptcha:Enabled", false);

        if (!enabled)
        {
            return true;
        }

        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        var secretKey = _configuration["Recaptcha:SecretKey"];

        if (string.IsNullOrWhiteSpace(secretKey))
        {
            _logger.LogError(
                "Recaptcha:SecretKey is not configured.");

            return false;
        }

        using var content = new FormUrlEncodedContent(
            new Dictionary<string, string>
            {
                ["secret"] = secretKey,
                ["response"] = token
            });

        try
        {
            using var response = await _httpClient.PostAsync(
                "https://www.google.com/recaptcha/api/siteverify",
                content,
                cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning(
                    "reCAPTCHA verification returned HTTP {StatusCode}.",
                    response.StatusCode);

                return false;
            }

            var result = await response.Content
                .ReadFromJsonAsync<RecaptchaResponse>(
                    cancellationToken: cancellationToken);

            return result?.Success == true;
        }
        catch (HttpRequestException)
        {
            _logger.LogWarning(
                "Unable to connect to reCAPTCHA verification service.");

            return false;
        }
        catch (OperationCanceledException)
            when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogWarning(
                "reCAPTCHA verification timed out.");

            return false;
        }
        catch (JsonException)
        {
            _logger.LogWarning(
                "Invalid reCAPTCHA verification response.");

            return false;
        }
    }

    private sealed class RecaptchaResponse
    {
        [JsonPropertyName("success")]
        public bool Success { get; set; }
    }
}