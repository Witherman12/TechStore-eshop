using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;

namespace TechStore.Api.Services;

public sealed class PiiEncryptionService : IPiiEncryptionService
{
    private const int KeySize = 32;
    private const int NonceSize = 12;
    private const int TagSize = 16;

    private readonly byte[] _key = new byte[KeySize];

    public PiiEncryptionService(IConfiguration configuration)
    {
        var configuredKey = configuration["PiiEncryption:Key"];

        if (string.IsNullOrWhiteSpace(configuredKey))
        {
            throw new InvalidOperationException(
                "PiiEncryption:Key is not configured.");
        }

        if (!Convert.TryFromBase64String(
                configuredKey, _key, out var bytesWritten)
            || bytesWritten != KeySize)
        {
            throw new InvalidOperationException(
                "PiiEncryption:Key must be a Base64-encoded 256-bit key.");
        }
    }

    public string Encrypt(string plaintext)
    {
        ArgumentNullException.ThrowIfNull(plaintext);

        var plaintextBytes = Encoding.UTF8.GetBytes(plaintext);
        var nonce = RandomNumberGenerator.GetBytes(NonceSize);
        var ciphertext = new byte[plaintextBytes.Length];
        var tag = new byte[TagSize];

        using var aes = new AesGcm(_key, TagSize);

        aes.Encrypt(nonce, plaintextBytes, ciphertext, tag);

        var result = new byte[NonceSize + TagSize + ciphertext.Length];

        nonce.CopyTo(result, 0);
        tag.CopyTo(result, NonceSize);
        ciphertext.CopyTo(result, NonceSize + TagSize);

        return Convert.ToBase64String(result);
    }

    public string Decrypt(string ciphertext)
    {
        ArgumentNullException.ThrowIfNull(ciphertext);

        var encryptedBytes = Convert.FromBase64String(ciphertext);

        if (encryptedBytes.Length < NonceSize + TagSize)
        {
            throw new CryptographicException(
                "Invalid encrypted data.");
        }

        var nonce = encryptedBytes.AsSpan(0, NonceSize);
        var tag = encryptedBytes.AsSpan(NonceSize, TagSize);
        var encryptedData = encryptedBytes.AsSpan(NonceSize + TagSize);

        var plaintextBytes = new byte[encryptedData.Length];

        using var aes = new AesGcm(_key, TagSize);

        aes.Decrypt(nonce, encryptedData, tag, plaintextBytes);

        return Encoding.UTF8.GetString(plaintextBytes);
    }
}