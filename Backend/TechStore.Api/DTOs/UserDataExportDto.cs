namespace TechStore.Api.DTOs;

public class UserDataExportDto
{
    public UserExportProfileDto Profile { get; set; } = new();

    public List<OrderResponseDto> Orders { get; set; } = new();

    public DateTime ExportedAt { get; set; }
}

public class UserExportProfileDto
{
    public Guid UserId { get; set; }

    public string Username { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;

    public string Role { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }
}