namespace TechStore.Api.Entities;

public class AdBanner
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Title { get; set; } = string.Empty;

    public string ImageUrl { get; set; } = string.Empty;

    public string TargetUrl { get; set; } = string.Empty;

    public string SlotPosition { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}