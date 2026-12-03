using Microsoft.EntityFrameworkCore;
using TechStore.Api.Entities;

namespace TechStore.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext context)
    {
        // 1. Admin account
        if (!await context.Users.AnyAsync(u =>
    u.Username == "admin" ||
    u.Email == "admin@techstore.local"))
        {
            var admin = new User
            {
                Username = "admin",
                Email = "admin@techstore.local",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(
                    Environment.GetEnvironmentVariable("TECHSTORE_ADMIN_PASSWORD")
                    ?? throw new InvalidOperationException(
                        "TECHSTORE_ADMIN_PASSWORD environment variable is required."
                    )
                ),
                Role = UserRole.Admin,
                CreatedAt = DateTime.UtcNow
            };

            context.Users.Add(admin);
        }

        // 2. Categories
        var categoryNames = new[]
        {
            "Laptops",
            "Smartphones",
            "Monitors",
            "Accessories",
            "Gaming"
        };

        foreach (var name in categoryNames)
        {
            if (!await context.Categories.AnyAsync(c => c.Name == name))
            {
                context.Categories.Add(new Category
                {
                    Name = name,
                    Description = $"Products in the {name} category"
                });
            }
        }

        await context.SaveChangesAsync();

        // 3. Products
        var products = new[]
        {
            new { Name = "MacBook Air M3", Category = "Laptops", Price = 1199m, Stock = 10 },
            new { Name = "Dell XPS 15", Category = "Laptops", Price = 1499m, Stock = 8 },
            new { Name = "iPhone 16", Category = "Smartphones", Price = 999m, Stock = 15 },
            new { Name = "Samsung Galaxy S25", Category = "Smartphones", Price = 899m, Stock = 12 },
            new { Name = "LG UltraGear", Category = "Monitors", Price = 349m, Stock = 7 },
            new { Name = "Samsung Odyssey", Category = "Monitors", Price = 599m, Stock = 5 },
            new { Name = "Logitech MX Master 3S", Category = "Accessories", Price = 99m, Stock = 20 },
            new { Name = "Keychron K2", Category = "Accessories", Price = 89m, Stock = 18 },
            new { Name = "PlayStation 5", Category = "Gaming", Price = 549m, Stock = 10 },
            new { Name = "Xbox Wireless Controller", Category = "Gaming", Price = 69m, Stock = 25 }
        };

        foreach (var item in products)
        {
            if (!await context.Products.AnyAsync(p => p.Name == item.Name))
            {
                var category = await context.Categories
                    .FirstAsync(c => c.Name == item.Category);

                context.Products.Add(new Product
                {
                    Name = item.Name,
                    Description = item.Name,
                    Price = item.Price,
                    Stock = item.Stock,
                    ImageUrl = string.Empty,
                    IsDeleted = false,
                    CategoryId = category.Id
                });
            }
        }

        // 4. Promotional banners
        if (!await context.AdBanners.AnyAsync(b => b.Title == "TechStore Summer Deals"))
        {
            context.AdBanners.Add(new AdBanner
            {
                Title = "TechStore Summer Deals",
                ImageUrl = "/images/banners/summer-deals.jpg",
                TargetUrl = "/products",
                SlotPosition = "HomeTop",
                IsActive = true
            });
        }

        if (!await context.AdBanners.AnyAsync(b => b.Title == "Gaming Collection"))
        {
            context.AdBanners.Add(new AdBanner
            {
                Title = "Gaming Collection",
                ImageUrl = "/images/banners/gaming.jpg",
                TargetUrl = "/products?category=Gaming",
                SlotPosition = "HomeBottom",
                IsActive = true
            });
        }

        await context.SaveChangesAsync();
    }
}