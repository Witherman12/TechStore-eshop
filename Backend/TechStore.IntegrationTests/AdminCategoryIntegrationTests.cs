using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using TechStore.Api.DTOs;
using Microsoft.Extensions.DependencyInjection;
using TechStore.Api.Data;
using TechStore.Api.Entities;

namespace TechStore.IntegrationTests;

[Collection(nameof(TechStoreApiCollection))]
public class AdminCategoryIntegrationTests
{
    private readonly HttpClient _client;
    private readonly TechStoreWebApplicationFactory _factory;

    public AdminCategoryIntegrationTests(TechStoreWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
        _factory = factory;
    }

    [Theory]
    [InlineData("POST", false, HttpStatusCode.Unauthorized)]
    [InlineData("PUT", false, HttpStatusCode.Unauthorized)]
    [InlineData("DELETE", false, HttpStatusCode.Unauthorized)]
    [InlineData("POST", true, HttpStatusCode.Forbidden)]
    [InlineData("PUT", true, HttpStatusCode.Forbidden)]
    [InlineData("DELETE", true, HttpStatusCode.Forbidden)]
    public async Task CategoryWrite_RequiresAdmin(
        string method,
        bool useCustomerToken,
        HttpStatusCode expectedStatus)
    {
        var path = method == "POST"
            ? "/api/categories"
            : $"/api/categories/{Guid.NewGuid()}";

        using var request = new HttpRequestMessage(new HttpMethod(method), path);

        if (method != "DELETE")
        {
            request.Content = JsonContent.Create(new
            {
                name = "Test category",
                description = "RBAC test"
            });
        }

        if (useCustomerToken)
        {
            var token = await RegisterCustomerAsync();
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        using var response = await _client.SendAsync(request);

        Assert.Equal(expectedStatus, response.StatusCode);
    }

    [Fact]
    public async Task Admin_CanManageCategory_AndCannotDeleteItWhileProductsAreLinked()
    {
        // Σύνδεση ως Admin.
        var password = Environment.GetEnvironmentVariable("TECHSTORE_ADMIN_PASSWORD");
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
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", admin.Token);

        // POST: δημιουργούμε μια δική μας κατηγορία.
        var name = $"TES22-{Guid.NewGuid():N}";
        using var create = await _client.PostAsJsonAsync("/api/categories", new { name });

        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var category = await create.Content.ReadFromJsonAsync<CategoryDto>();
        Assert.NotNull(category);
        Assert.Equal(name, category.Name);
        Assert.Equal(0, category.ProductCount);

        var path = $"/api/categories/{category.Id}";

        // Προσθέτουμε ένα προϊόν στη MySQL του test.
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var product = new Product
        {
            Id = Guid.NewGuid(),
            CategoryId = category.Id,
            Name = "TES22 product",
            Description = "",
            Price = 10m,
            Stock = 1,
            ImageUrl = "",
            IsDeleted = false,
            CreatedAt = DateTime.UtcNow
        };
        db.Products.Add(product);
        await db.SaveChangesAsync();

        // PUT: αλλάζουμε το όνομα και ελέγχουμε ότι μετράει το προϊόν.
        var newName = $"{name}-updated";
        using var update = await _client.PutAsJsonAsync(path, new
        {
            name = newName,
            description = "Updated description"
        });

        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        var updated = await update.Content.ReadFromJsonAsync<CategoryDto>();
        Assert.NotNull(updated);
        Assert.Equal(category.Id, updated.Id);
        Assert.Equal(newName, updated.Name);
        Assert.Equal("Updated description", updated.Description);
        Assert.Equal(1, updated.ProductCount);

        // Ίδιο όνομα με κεφαλαία: περιμένουμε 409.
        using var duplicate = await _client.PostAsJsonAsync("/api/categories", new
        {
            name = newName.ToUpperInvariant()
        });
        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);

        // Με soft-deleted προϊόν, το GET δείχνει 0 και το DELETE επιστρέφει 409.
        product.IsDeleted = true;
        await db.SaveChangesAsync();

        var categories = await _client.GetFromJsonAsync<List<CategoryDto>>("/api/categories");
        Assert.NotNull(categories);
        var listed = Assert.Single(categories, c => c.Id == category.Id);
        Assert.Equal(newName, listed.Name);
        Assert.Equal(0, listed.ProductCount);

        using var blocked = await _client.DeleteAsync(path);
        Assert.Equal(HttpStatusCode.Conflict, blocked.StatusCode);

        // Αφαιρούμε το προϊόν από τη δοκιμαστική βάση και διαγράφουμε την κενή κατηγορία.
        db.Products.Remove(product);
        await db.SaveChangesAsync();

        using var deleted = await _client.DeleteAsync(path);
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);

        var remaining = await _client.GetFromJsonAsync<List<CategoryDto>>("/api/categories");
        Assert.NotNull(remaining);
        Assert.DoesNotContain(remaining, c => c.Id == category.Id);
    }
    private async Task<string> RegisterCustomerAsync()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];

        using var response = await _client.PostAsJsonAsync("/api/auth/register", new
        {
            username = $"tes22_{suffix}",
            email = $"tes22_{suffix}@example.com",
            password = "Password123!"
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var customer = await response.Content.ReadFromJsonAsync<AuthResponseDto>();
        Assert.NotNull(customer);
        Assert.Equal("Customer", customer.Role);
        Assert.False(string.IsNullOrWhiteSpace(customer.Token));

        return customer.Token;
    }
}