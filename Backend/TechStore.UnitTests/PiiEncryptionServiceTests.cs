using System.Security.Cryptography;
using Microsoft.Extensions.Configuration;
using Moq;
using TechStore.Api.Services;
using Xunit;

namespace TechStore.UnitTests;

public class PiiEncryptionServiceTests
{
    private readonly PiiEncryptionService _service;

    public PiiEncryptionServiceTests()
    {
        var key = Convert.ToBase64String(
            RandomNumberGenerator.GetBytes(32));

        var configuration = new Mock<IConfiguration>();

        configuration
            .Setup(c => c["PiiEncryption:Key"])
            .Returns(key);

        _service = new PiiEncryptionService(configuration.Object);
    }

    [Theory]
    [InlineData("Εγνατίας 120, Θεσσαλονίκη, 54622")]
    [InlineData("6900000000")]
    public void EncryptDecrypt_RoundTrip_ReturnsOriginalText(
        string plaintext)
    {
        var ciphertext = _service.Encrypt(plaintext);

        Assert.False(string.IsNullOrWhiteSpace(ciphertext));
        Assert.NotEqual(plaintext, ciphertext);

        var decrypted = _service.Decrypt(ciphertext);

        Assert.Equal(plaintext, decrypted);
    }

    [Fact]
    public void Encrypt_SamePlaintext_ProducesDifferentCiphertexts()
    {
        const string plaintext = "Εγνατίας 120, Θεσσαλονίκη";

        var firstCiphertext = _service.Encrypt(plaintext);
        var secondCiphertext = _service.Encrypt(plaintext);

        Assert.NotEqual(firstCiphertext, secondCiphertext);

        Assert.Equal(
            plaintext,
            _service.Decrypt(firstCiphertext));

        Assert.Equal(
            plaintext,
            _service.Decrypt(secondCiphertext));
    }
}