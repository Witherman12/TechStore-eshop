namespace TechStore.Api.DTOs;

public class AdBannerDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public string TargetUrl { get; set; } = string.Empty;
    public string SlotPosition { get; set; } = string.Empty;
}