namespace TechStore.Api.Entities;

public class User
{
    public const string AnonymizedPasswordHash = "!ANONYMIZED!";
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty; // Κρυπτογραφημένος κωδικός
    public UserRole Role { get; set; } = UserRole.Customer;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}