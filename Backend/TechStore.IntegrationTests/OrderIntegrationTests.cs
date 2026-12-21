using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TechStore.Api.Data;
using TechStore.Api.DTOs;
using TechStore.Api.Entities;
using TechStore.Api.Services;
using Xunit;

namespace TechStore.IntegrationTests;

[Collection(nameof(TechStoreApiCollection))]
public class OrderIntegrationTests
{
    private readonly TechStoreWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public OrderIntegrationTests(
        TechStoreWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task CreateOrder_WithoutToken_ReturnsUnauthorized()
    {
        var request = new
        {
            shippingAddress = "Test Street 35",
            phone = "6900000000",
            items = new[]
            {
                new
                {
                    productId = Guid.NewGuid(),
                    quantity = 1
                }
            }
        };

        using var response = await _client.PostAsJsonAsync(
            "/api/orders",
            request);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    private async Task LoginAsCustomerAsync()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];

        using var response = await _client.PostAsJsonAsync(
            "/api/auth/register",
            new
            {
                username = $"tes35_{suffix}",
                email = $"tes35_{suffix}@example.com",
                password = "Password123!"
            });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var customer = await response.Content
            .ReadFromJsonAsync<AuthResponseDto>();

        Assert.NotNull(customer);
        Assert.Equal("Customer", customer.Role);
        Assert.False(string.IsNullOrWhiteSpace(customer.Token));

        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", customer.Token);
    }

    [Fact]
    public async Task CreateOrder_ValidCart_ReducesStockAndEncryptsPii()
    {
        await LoginAsCustomerAsync();

        var productId = Guid.NewGuid();

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider
                .GetRequiredService<AppDbContext>();

            var category = new Category
            {
                Id = Guid.NewGuid(),
                Name = $"TES35-{Guid.NewGuid():N}",
                Description = string.Empty
            };

            var product = new Product
            {
                Id = productId,
                Name = "TES35 Gaming Mouse",
                Description = string.Empty,
                Price = 49.90m,
                Stock = 10,
                ImageUrl = string.Empty,
                CategoryId = category.Id,
                IsDeleted = false
            };

            db.Categories.Add(category);
            db.Products.Add(product);

            await db.SaveChangesAsync();
        }

        var request = new
        {
            shippingAddress = "Εγνατίας 120, Θεσσαλονίκη",
            phone = "6900000000",
            items = new[]
            {
            new { productId, quantity = 2 }
        }
        };

        using var response = await _client.PostAsJsonAsync(
            "/api/orders",
            request);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var order = await response.Content
            .ReadFromJsonAsync<OrderResponseDto>();

        Assert.NotNull(order);
        Assert.NotEqual(Guid.Empty, order.Id);
        Assert.Equal("Pending", order.Status);
        Assert.Equal(99.80m, order.TotalAmount);
        Assert.Equal(request.shippingAddress, order.ShippingAddress);
        Assert.Equal(request.phone, order.Phone);

        var item = Assert.Single(order.Items);

        Assert.Equal(productId, item.ProductId);
        Assert.Equal(2, item.Quantity);
        Assert.Equal(49.90m, item.UnitPrice);

        using var verificationScope = _factory.Services.CreateScope();

        var verificationDb = verificationScope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var encryptionService = verificationScope.ServiceProvider
            .GetRequiredService<IPiiEncryptionService>();

        var savedProduct = await verificationDb.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == productId);

        Assert.Equal(8, savedProduct.Stock);

        var savedOrder = await verificationDb.Orders
            .AsNoTracking()
            .SingleAsync(o => o.Id == order.Id);

        Assert.Equal(99.80m, savedOrder.TotalAmount);
        Assert.Equal(OrderStatus.Pending, savedOrder.Status);

        Assert.NotEqual(
            request.shippingAddress,
            savedOrder.ShippingAddress);

        Assert.NotEqual(
            request.phone,
            savedOrder.Phone);

        Assert.Equal(
            request.shippingAddress,
            encryptionService.Decrypt(savedOrder.ShippingAddress));

        Assert.Equal(
            request.phone,
            encryptionService.Decrypt(savedOrder.Phone));
    }

    [Fact]
    public async Task CreateOrder_InsufficientStockOnSecondProduct_RollsBack()
    {
        await LoginAsCustomerAsync();

        var productIds = new[] { Guid.NewGuid(), Guid.NewGuid() };

        Array.Sort(productIds);

        var firstId = productIds[0];
        var secondId = productIds[1];

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider
                .GetRequiredService<AppDbContext>();

            var category = new Category
            {
                Id = Guid.NewGuid(),
                Name = $"TES35-{Guid.NewGuid():N}",
                Description = string.Empty
            };

            var firstProduct = new Product
            {
                Id = firstId,
                Name = "TES35 Gaming Mouse",
                Description = string.Empty,
                Price = 49.90m,
                Stock = 10,
                ImageUrl = string.Empty,
                CategoryId = category.Id,
                IsDeleted = false
            };

            var secondProduct = new Product
            {
                Id = secondId,
                Name = "TES35 Keyboard",
                Description = string.Empty,
                Price = 89.00m,
                Stock = 2,
                ImageUrl = string.Empty,
                CategoryId = category.Id,
                IsDeleted = false
            };

            db.Categories.Add(category);
            db.Products.AddRange(firstProduct, secondProduct);

            await db.SaveChangesAsync();
        }

        var request = new
        {
            shippingAddress = "Test Street 35",
            phone = "6900000000",
            items = new[]
            {
            new { productId = firstId, quantity = 1 },
            new { productId = secondId, quantity = 5 }
        }
        };

        using var response = await _client.PostAsJsonAsync(
            "/api/orders",
            request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var error = await response.Content
            .ReadFromJsonAsync<ErrorResponseDto>();

        Assert.NotNull(error);

        Assert.Equal(
            "Ανεπαρκές απόθεμα για το προϊόν TES35 Keyboard.",
            error.Message);

        using var verificationScope = _factory.Services.CreateScope();

        var verificationDb = verificationScope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var savedFirstProduct = await verificationDb.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == firstId);

        var savedSecondProduct = await verificationDb.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == secondId);

        Assert.Equal(10, savedFirstProduct.Stock);
        Assert.Equal(2, savedSecondProduct.Stock);

        var orderItemsExist = await verificationDb.OrderItems
            .AnyAsync(i =>
                i.ProductId == firstId ||
                i.ProductId == secondId);

        Assert.False(orderItemsExist);
    }
}