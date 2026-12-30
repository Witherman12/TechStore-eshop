namespace TechStore.Api.DTOs;

public class AdminOrderDto : OrderResponseDto
{
    public string Username { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;
}