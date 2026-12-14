using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TechStore.Api.Data;
using TechStore.Api.DTOs;

namespace TechStore.IntegrationTests;

[Collection(nameof(TechStoreApiCollection))]
public class ProductSoftDeleteIntegrationTests
{
    private readonly TechStoreWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public ProductSoftDeleteIntegrationTests(
        TechStoreWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Theory]
    [InlineData("DELETE", "")]
    [InlineData("PATCH", "/restore")]
    public async Task SoftDeleteEndpoints_WithCustomerToken_ReturnForbidden(
        string method,
        string suffix)
    {
        var uniqueId = Guid.NewGuid().ToString("N")[..8];

        using var register = await _client.PostAsJsonAsync(
            "/api/auth/register", new
            {
                username = $"tes30_{uniqueId}",
                email = $"tes30_{uniqueId}@example.com",
                password = "Password123!"
            });

        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        var customer = await register.Content
            .ReadFromJsonAsync<AuthResponseDto>();

        Assert.NotNull(customer);
        Assert.Equal("Customer", customer.Role);
        Assert.False(string.IsNullOrWhiteSpace(customer.Token));

        var productId = Guid.NewGuid();

        using var request = new HttpRequestMessage(
            new HttpMethod(method),
            $"/api/products/{productId}{suffix}");

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", customer.Token);

        using var response = await _client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task SoftDeleteAndRestore_AsAdmin_HidesAndRestoresProduct()
    {
        var password = Environment.GetEnvironmentVariable(
            "TECHSTORE_ADMIN_PASSWORD");

        Assert.False(string.IsNullOrWhiteSpace(password));

        using var login = await _client.PostAsJsonAsync("/api/auth/login", new
        {
            username = "admin",
            password
        });

        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        var admin = await login.Content.ReadFromJsonAsync<AuthResponseDto>();

        Assert.NotNull(admin);
        Assert.Equal("Admin", admin.Role);

        using var adminClient = _factory.CreateClient();

        adminClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", admin.Token);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var categoryId = await db.Categories
            .Select(c => c.Id)
            .FirstAsync();

        var productId = Guid.NewGuid();
        var name = $"TES30-{productId:N}";

        var product = new TechStore.Api.Entities.Product
        {
            Id = productId,
            Name = name,
            Description = "TES30 integration test",
            Price = 49.90m,
            Stock = 5,
            ImageUrl = "https://example.com/mouse.jpg",
            CategoryId = categoryId,
            IsDeleted = false,
            DeletedAt = null,
            CreatedAt = DateTime.UtcNow
        };

        db.Products.Add(product);
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var path = $"/api/products/{productId}";

        try
        {
            // Verify that the product is initially public.
            using var initial = await _client.GetAsync(path);
            Assert.Equal(HttpStatusCode.OK, initial.StatusCode);

            // Soft delete as Admin.
            using var deleteResponse = await adminClient.DeleteAsync(path);
            Assert.Equal(HttpStatusCode.NoContent, deleteResponse.StatusCode);

            // Verify that the public endpoint returns 404.
            using var hidden = await _client.GetAsync(path);
            Assert.Equal(HttpStatusCode.NotFound, hidden.StatusCode);

            // Verify that the product is hidden from the public catalog.
            var catalog = await _client
                .GetFromJsonAsync<PaginatedResponse<ProductDto>>(
                    $"/api/products?search={name}");

            Assert.NotNull(catalog);
            Assert.DoesNotContain(catalog.Items, p => p.Id == productId);
            Assert.Equal(0, catalog.TotalCount);

            // Verify that the record still exists in MySQL.
            var deletedProduct = await db.Products
                .IgnoreQueryFilters()
                .AsNoTracking()
                .SingleAsync(p => p.Id == productId);

            Assert.True(deletedProduct.IsDeleted);
            Assert.NotNull(deletedProduct.DeletedAt);

            // Deleting an already deleted product returns 404.
            using var secondDelete = await adminClient.DeleteAsync(path);
            Assert.Equal(HttpStatusCode.NotFound, secondDelete.StatusCode);

            // Restore the product as Admin.
            using var restoreResponse = await adminClient.PatchAsync(
                $"{path}/restore", null);

            Assert.Equal(HttpStatusCode.OK, restoreResponse.StatusCode);

            var restored = await restoreResponse.Content
                .ReadFromJsonAsync<AdminProductDto>();

            Assert.NotNull(restored);
            Assert.Equal(productId, restored.Id);
            Assert.False(restored.IsDeleted);
            Assert.Null(restored.DeletedAt);

            // Verify that the product is public again.
            using var visible = await _client.GetAsync(path);
            Assert.Equal(HttpStatusCode.OK, visible.StatusCode);

            var publicProduct = await visible.Content
                .ReadFromJsonAsync<ProductDto>();

            Assert.NotNull(publicProduct);
            Assert.Equal(productId, publicProduct.Id);

            // Verify the restored record in MySQL.
            var restoredProduct = await db.Products
                .AsNoTracking()
                .SingleAsync(p => p.Id == productId);

            Assert.False(restoredProduct.IsDeleted);
            Assert.Null(restoredProduct.DeletedAt);
        }
        finally
        {
            await db.Products
                .IgnoreQueryFilters()
                .Where(p => p.Id == productId)
                .ExecuteDeleteAsync();
        }
    }
}