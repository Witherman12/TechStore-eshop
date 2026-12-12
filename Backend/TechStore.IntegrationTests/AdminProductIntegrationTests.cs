using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using TechStore.Api.DTOs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TechStore.Api.Data;

namespace TechStore.IntegrationTests;

[Collection(nameof(TechStoreApiCollection))]
public class AdminProductIntegrationTests
{
    private readonly TechStoreWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public AdminProductIntegrationTests(TechStoreWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Theory]
    [InlineData("GET", "/api/admin/products")]
    [InlineData("POST", "/api/products")]
    [InlineData("PUT", "/api/products/00000000-0000-0000-0000-000000000001")]
    public async Task AdminProductEndpoints_WithCustomerToken_ReturnForbidden(
        string method,
        string path)
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];

        using var register = await _client.PostAsJsonAsync("/api/auth/register", new
        {
            username = $"tes26_{suffix}",
            email = $"tes26_{suffix}@example.com",
            password = "Password123!"
        });

        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        var customer = await register.Content.ReadFromJsonAsync<AuthResponseDto>();
        Assert.NotNull(customer);
        Assert.Equal("Customer", customer.Role);
        Assert.False(string.IsNullOrWhiteSpace(customer.Token));

        using var request = new HttpRequestMessage(new HttpMethod(method), path);
        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", customer.Token);

        if (method != "GET")
        {
            request.Content = JsonContent.Create(new
            {
                name = "TES26 Mouse",
                description = "Product access test",
                price = 25.90m,
                stock = 5,
                imageUrl = "https://example.com/mouse.jpg",
                categoryId = Guid.NewGuid()
            });
        }

        using var response = await _client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Admin_CanCreateAndUpdateProduct_AndInvalidUpdatePreservesStoredValues()
    {
        var adminToken = await LoginAsAdminAsync();

        var categories = await _client.GetFromJsonAsync<List<CategoryDto>>("/api/categories");
        Assert.NotNull(categories);
        Assert.NotEmpty(categories);
        var category = categories[0];

        var name = $"TES26-{Guid.NewGuid():N}";

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "/api/products");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
            request.Content = JsonContent.Create(new
            {
                name,
                description = "TES26 integration test",
                price = 49.90m,
                stock = 5,
                imageUrl = "https://example.com/mouse.jpg",
                categoryId = category.Id
            });

            using var createResponse = await _client.SendAsync(request);
            Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);

            var created = await createResponse.Content.ReadFromJsonAsync<AdminProductDto>();
            Assert.NotNull(created);
            Assert.NotEqual(Guid.Empty, created.Id);
            Assert.False(created.IsDeleted);

            // Το token μπήκε μόνο στο POST. Αυτό το GET γίνεται ως επισκέπτης.
            using var publicResponse = await _client.GetAsync($"/api/products/{created.Id}");
            Assert.Equal(HttpStatusCode.OK, publicResponse.StatusCode);

            var product = await publicResponse.Content.ReadFromJsonAsync<ProductDto>();
            Assert.NotNull(product);
            Assert.Equal(created.Id, product.Id);
            Assert.Equal(name, product.Name);
            Assert.Equal(49.90m, product.Price);
            Assert.Equal(5, product.Stock);
            Assert.Equal(category.Id, product.CategoryId);
            Assert.Equal(category.Name, product.CategoryName);

            using var adminClient = _factory.CreateClient();
            adminClient.DefaultRequestHeaders.Authorization =
                new AuthenticationHeaderValue("Bearer", adminToken);

            var path = $"/api/products/{created.Id}";
            var update = new UpdateProductRequestDto
            {
                Name = name,
                Description = "Updated TES26 product",
                Price = 39.90m,
                Stock = 12,
                ImageUrl = product.ImageUrl,
                CategoryId = category.Id
            };

            // Ο Admin αλλάζει την τιμή από 49.90 σε 39.90 και το απόθεμα από 5 σε 12.
            using var updateResponse = await adminClient.PutAsJsonAsync(path, update);
            Assert.Equal(HttpStatusCode.OK, updateResponse.StatusCode);

            var updated = await updateResponse.Content.ReadFromJsonAsync<AdminProductDto>();
            Assert.NotNull(updated);
            Assert.Equal(created.Id, updated.Id);
            Assert.Equal(39.90m, updated.Price);
            Assert.Equal(12, updated.Stock);

            // Το ίδιο αίτημα με αρνητικό απόθεμα πρέπει να απορριφθεί.
            update.Stock = -1;
            using var invalidResponse = await adminClient.PutAsJsonAsync(path, update);
            Assert.Equal(HttpStatusCode.BadRequest, invalidResponse.StatusCode);

            // Διαβάζουμε ξανά μέσω του δημόσιου API για να ελέγξουμε τι αποθηκεύτηκε.
            var stored = await _client.GetFromJsonAsync<ProductDto>(path);
            Assert.NotNull(stored);
            Assert.Equal(39.90m, stored.Price);
            Assert.Equal(12, stored.Stock);
        }
        finally
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            await db.Products
                .IgnoreQueryFilters()
                .Where(p => p.Name == name)
                .ExecuteDeleteAsync();
        }
    }

    private async Task<string> LoginAsAdminAsync()
    {
        var password = Environment.GetEnvironmentVariable("TECHSTORE_ADMIN_PASSWORD");
        Assert.False(string.IsNullOrWhiteSpace(password));

        using var response = await _client.PostAsJsonAsync("/api/auth/login", new
        {
            username = "admin",
            password
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var admin = await response.Content.ReadFromJsonAsync<AuthResponseDto>();
        Assert.NotNull(admin);
        Assert.Equal("Admin", admin.Role);
        Assert.False(string.IsNullOrWhiteSpace(admin.Token));

        return admin.Token;
    }
}