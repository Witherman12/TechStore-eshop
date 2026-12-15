using Microsoft.Extensions.DependencyInjection;
using TechStore.Api.Services;

namespace TechStore.IntegrationTests;

[Collection(nameof(TechStoreApiCollection))]
public class PiiEncryptionIntegrationTests
{
    private readonly IPiiEncryptionService _encryptionService;

    public PiiEncryptionIntegrationTests(
        TechStoreWebApplicationFactory factory)
    {
        _encryptionService = factory.Services
            .GetRequiredService<IPiiEncryptionService>();
    }

    [Theory]
    [InlineData("Εγνατίας 120, Θεσσαλονίκη, 54622")]
    [InlineData("6912345678")]
    public void EncryptAndDecrypt_ReturnsOriginalPlaintext(
        string plaintext)
    {
        var encrypted = _encryptionService.Encrypt(plaintext);

        Assert.NotEqual(plaintext, encrypted);
        Assert.False(string.IsNullOrWhiteSpace(encrypted));

        var decrypted = _encryptionService.Decrypt(encrypted);

        Assert.Equal(plaintext, decrypted);
    }

    [Fact]
    public void Encrypt_SamePlaintextTwice_ReturnsDifferentCiphertexts()
    {
        const string plaintext = "6912345678";

        var first = _encryptionService.Encrypt(plaintext);
        var second = _encryptionService.Encrypt(plaintext);

        Assert.NotEqual(first, second);

        Assert.Equal(plaintext, _encryptionService.Decrypt(first));
        Assert.Equal(plaintext, _encryptionService.Decrypt(second));
    }
}