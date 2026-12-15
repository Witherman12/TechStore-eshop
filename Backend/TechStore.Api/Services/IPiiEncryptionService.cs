namespace TechStore.Api.Services;

public interface IPiiEncryptionService
{
    string Encrypt(string plaintext);

    string Decrypt(string ciphertext);
}