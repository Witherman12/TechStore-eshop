using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore;
using TechStore.Api.Data;
using TechStore.Api.DTOs;
using TechStore.Api.Entities;
using System.Text.Json;

namespace TechStore.IntegrationTests;

[Collection(nameof(TechStoreApiCollection))]
public class CatalogIntegrationTests
{
    private readonly TechStoreWebApplicationFactory _factory;

    public CatalogIntegrationTests(TechStoreWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task GetProductById_WhenProductIsSoftDeleted_ChangesFrom200To404()
    {
        using var client = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var product = new Product
        {
            Name = "Catalog test keyboard",
            Price = 79.90m,
            Stock = 3,
            Category = new Category { Name = "Catalog test accessories" }
        };

        db.Products.Add(product);
        await db.SaveChangesAsync();

        var url = $"/api/products/{product.Id}";

        using var activeResponse = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, activeResponse.StatusCode);
        var body = await activeResponse.Content.ReadFromJsonAsync<ProductDto>();
        Assert.NotNull(body);
        Assert.Equal(product.Id, body.Id);
        Assert.Equal(product.Name, body.Name);

        product.IsDeleted = true;
        await db.SaveChangesAsync();

        using var deletedResponse = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.NotFound, deletedResponse.StatusCode);
    }

    [Theory]
    [InlineData("price_asc", 30)]
    [InlineData("price_desc", 10)]
    public async Task GetProducts_ByCategoryAndPrice_ReturnsCorrectSecondPage(
    string sortBy, int expectedPrice)
    {
        using var client = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var category = new Category { Name = $"Price test {Guid.NewGuid():N}" };

        var cheaper = new Product
        {
            Name = "Basic mouse",
            Price = 10m,
            Category = category
        };
        var pricier = new Product
        {
            Name = "Gaming mouse",
            Price = 30m,
            Category = category
        };
        var deleted = new Product
        {
            Name = "Retired mouse",
            Price = 50m,
            Category = category,
            IsDeleted = true
        };

        db.Products.AddRange(cheaper, pricier, deleted);
        await db.SaveChangesAsync();

        var url = $"/api/products?categoryId={category.Id}&sortBy={sortBy}&page=2&pageSize=1";
        using var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(2, body.GetProperty("page").GetInt32());
        Assert.Equal(1, body.GetProperty("pageSize").GetInt32());
        Assert.Equal(2, body.GetProperty("totalCount").GetInt32());
        Assert.Equal(2, body.GetProperty("totalPages").GetInt32());

        var item = Assert.Single(body.GetProperty("items").EnumerateArray());
        Assert.Equal(category.Id, item.GetProperty("categoryId").GetGuid());
        Assert.Equal((decimal)expectedPrice, item.GetProperty("price").GetDecimal());
    }

    [Fact]
    public async Task GetProducts_WithSearch_ReturnsMatchingProductsNewestFirst()
    {
        using var client = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var term = $"keyboard-{Guid.NewGuid():N}";
        var category = new Category { Name = $"Search test {Guid.NewGuid():N}" };
        var firstDate = new DateTime(2026, 1, 10, 0, 0, 0, DateTimeKind.Utc);

        var older = new Product
        {
            Name = $"Basic {term}",
            Category = category,
            Price = 20m,
            CreatedAt = firstDate
        };
        var newer = new Product
        {
            Name = $"Wireless {term}",
            Category = category,
            Price = 40m,
            CreatedAt = firstDate.AddDays(1)
        };
        var unrelated = new Product
        {
            Name = "USB cable",
            Category = category,
            Price = 5m,
            CreatedAt = firstDate.AddDays(2)
        };

        db.Products.AddRange(older, newer, unrelated);
        await db.SaveChangesAsync();

        using var response = await client.GetAsync($"/api/products?search={term}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(2, body.GetProperty("totalCount").GetInt32());
        Assert.Equal(1, body.GetProperty("page").GetInt32());
        Assert.Equal(12, body.GetProperty("pageSize").GetInt32());

        var ids = body.GetProperty("items").EnumerateArray()
            .Select(item => item.GetProperty("id").GetGuid())
            .ToArray();

        Assert.Equal(new[] { newer.Id, older.Id }, ids);
    }

    [Fact]
    public async Task GetProductById_WhenIdDoesNotExist_Returns404WithMessage()
    {
        using var client = _factory.CreateClient();

        var missingId = Guid.NewGuid();
        using var response = await client.GetAsync($"/api/products/{missingId}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var message = body.GetProperty("message").GetString();

        Assert.False(string.IsNullOrWhiteSpace(message));
    }

    [Fact]
    public async Task GetCategories_WithoutAuthentication_ReturnsCategoryDetails()
    {
        using var client = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var category = new Category
        {
            Name = $"Monitors-{Guid.NewGuid():N}",
            Description = "Gaming and office monitors"
        };

        db.Categories.Add(category);
        await db.SaveChangesAsync();

        using var response = await client.GetAsync("/api/categories");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var item = Assert.Single(body.EnumerateArray(),
            entry => entry.GetProperty("id").GetGuid() == category.Id);

        Assert.Equal(category.Name, item.GetProperty("name").GetString());
        Assert.Equal(category.Description, item.GetProperty("description").GetString());
    }

    [Fact]
    public async Task GetActiveBanners_ReturnsActiveBannerAndExcludesInactiveBanner()
    {
        using var client = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var active = new AdBanner
        {
            Title = "Active offer",
            ImageUrl = "/images/active-offer.jpg",
            TargetUrl = "/products",
            SlotPosition = "top",
            IsActive = true
        };

        var inactive = new AdBanner
        {
            Title = "Expired offer",
            ImageUrl = "/images/expired-offer.jpg",
            TargetUrl = "/",
            SlotPosition = "sidebar",
            IsActive = false
        };

        db.AdBanners.AddRange(active, inactive);
        await db.SaveChangesAsync();

        using var response = await client.GetAsync("/api/banners/active");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var banners = body.EnumerateArray().ToArray();

        var item = Assert.Single(banners,
            banner => banner.GetProperty("id").GetGuid() == active.Id);

        Assert.Equal(active.Title, item.GetProperty("title").GetString());
        Assert.Equal(active.ImageUrl, item.GetProperty("imageUrl").GetString());
        Assert.Equal(active.TargetUrl, item.GetProperty("targetUrl").GetString());
        Assert.Equal(active.SlotPosition, item.GetProperty("slotPosition").GetString());

        Assert.DoesNotContain(banners,
            banner => banner.GetProperty("id").GetGuid() == inactive.Id);
    }

    [Fact]
    public async Task GetProducts_WithoutQueryParameters_ReturnsFirstPageOfTwelve()
    {
        using var client = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var category = new Category { Name = $"Default page test {Guid.NewGuid():N}" };

        for (var i = 1; i <= 13; i++)
        {
            db.Products.Add(new Product
            {
                Name = $"Catalog item {i}",
                Category = category,
                Price = 10m,
                Stock = 1
            });
        }

        await db.SaveChangesAsync();

        var expectedTotal = await db.Products
            .IgnoreQueryFilters()
            .CountAsync(product => !product.IsDeleted);

        using var response = await client.GetAsync("/api/products");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(1, body.GetProperty("page").GetInt32());
        Assert.Equal(12, body.GetProperty("pageSize").GetInt32());
        Assert.Equal(12, body.GetProperty("items").GetArrayLength());
        Assert.Equal(expectedTotal, body.GetProperty("totalCount").GetInt32());
        Assert.Equal((int)Math.Ceiling(expectedTotal / 12.0),
            body.GetProperty("totalPages").GetInt32());
    }

    [Theory]
    [InlineData("page", 0)]
    [InlineData("page", -1)]
    [InlineData("pageSize", 0)]
    [InlineData("pageSize", -1)]
    public async Task GetProducts_WithInvalidPagination_Returns400(
    string parameter, int value)
    {
        using var client = _factory.CreateClient();

        using var response = await client.GetAsync(
            $"/api/products?{parameter}={value}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var errors = body.GetProperty("errors");

        Assert.Contains(errors.EnumerateObject(), error =>
            string.Equals(error.Name, parameter, StringComparison.OrdinalIgnoreCase));
    }
}