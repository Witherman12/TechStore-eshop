namespace TechStore.Api.Entities;

public class Product
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public decimal Price { get; set; }

    public int Stock { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public string ImageUrl { get; set; } = string.Empty;

    public bool IsDeleted { get; set; } = false;
   
    public DateTime? DeletedAt { get; set; }

    public Guid CategoryId { get; set; }

    public Category Category { get; set; } = null!;
}