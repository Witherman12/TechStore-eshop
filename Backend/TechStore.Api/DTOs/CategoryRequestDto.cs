using System.ComponentModel.DataAnnotations;

namespace TechStore.Api.DTOs;

public class CategoryRequestDto
{
    private string _name = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Name
    {
        get => _name;
        set => _name = value?.Trim() ?? string.Empty;
    }

    [MaxLength(500)]
    public string? Description { get; set; } = string.Empty;
}