using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TechStore.Api.Data;
using TechStore.Api.DTOs;
using TechStore.Api.Entities;
using TechStore.Api.Services;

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

    private async Task<AuthResponseDto> LoginAsCustomerAsync()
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

        return customer;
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

    private async Task<Guid> CreateTestProductAsync()
    {
        using var scope = _factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var category = new Category
        {
            Id = Guid.NewGuid(),
            Name = $"TES41-{Guid.NewGuid():N}",
            Description = string.Empty
        };

        var product = new Product
        {
            Id = Guid.NewGuid(),
            Name = "TES41 Gaming Mouse",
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

        return product.Id;
    }

    private async Task<OrderResponseDto> CreateTestOrderAsync(
    Guid productId,
    string shippingAddress,
    string phone,
    int quantity = 1)
    {
        var request = new
        {
            shippingAddress,
            phone,
            items = new[]
            {
            new { productId, quantity }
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

        return order;
    }

    [Fact]
    public async Task GetMyOrders_ReturnsOnlyOwnOrdersWithDecryptedPiiNewestFirst()
    {
        var productId = await CreateTestProductAsync();

        // Δημιουργία πρώτου χρήστη και ξένης παραγγελίας
        await LoginAsCustomerAsync();

        var foreignOrder = await CreateTestOrderAsync(
            productId,
            "Foreign Street 41",
            "6900000041");

        // Σύνδεση διαφορετικού χρήστη
        _client.DefaultRequestHeaders.Authorization = null;

        await LoginAsCustomerAsync();

        var newerOrder = await CreateTestOrderAsync(
            productId,
            "Test Street 41B",
            "6900000042",
            2);

        var olderOrder = await CreateTestOrderAsync(
            productId,
            "Test Street 41A",
            "6900000043",
            1);

        // Καθορισμός ημερομηνιών για αξιόπιστο έλεγχο ταξινόμησης
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider
                .GetRequiredService<AppDbContext>();

            var first = await db.Orders
                .SingleAsync(o => o.Id == newerOrder.Id);

            var second = await db.Orders
                .SingleAsync(o => o.Id == olderOrder.Id);

            first.CreatedAt = new DateTime(
                2026, 12, 20, 12, 0, 0, DateTimeKind.Utc);

            second.CreatedAt = new DateTime(
                2026, 12, 19, 12, 0, 0, DateTimeKind.Utc);

            await db.SaveChangesAsync();
        }

        // Ανάκτηση ιστορικού
        using var response = await _client.GetAsync(
            "/api/orders/my");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var orders = await response.Content
            .ReadFromJsonAsync<List<OrderResponseDto>>();

        Assert.NotNull(orders);

        // Έλεγχος ιδιοκτησίας
        Assert.DoesNotContain(
            orders,
            o => o.Id == foreignOrder.Id);

        // Έλεγχος ταξινόμησης και αποκρυπτογράφησης PII
        Assert.Collection(
            orders,
            newer =>
            {
                Assert.Equal(newerOrder.Id, newer.Id);
                Assert.Equal("Test Street 41B", newer.ShippingAddress);
                Assert.Equal("6900000042", newer.Phone);
                Assert.Equal(99.80m, newer.TotalAmount);
            },
            older =>
            {
                Assert.Equal(olderOrder.Id, older.Id);
                Assert.Equal("Test Street 41A", older.ShippingAddress);
                Assert.Equal("6900000043", older.Phone);
                Assert.Equal(49.90m, older.TotalAmount);
            });

        Assert.True(orders[0].CreatedAt > orders[1].CreatedAt);
    }

    [Fact]
    public async Task CancelOrder_ByAnotherUser_ReturnsForbiddenAndPreservesStock()
    {
        var productId = await CreateTestProductAsync();

        // Δημιουργία παραγγελίας από τον πρώτο χρήστη
        await LoginAsCustomerAsync();

        var order = await CreateTestOrderAsync(
            productId,
            "Test Street 41",
            "6900000041",
            2);

        // Σύνδεση διαφορετικού χρήστη
        _client.DefaultRequestHeaders.Authorization = null;

        await LoginAsCustomerAsync();

        // Προσπάθεια ακύρωσης ξένης παραγγελίας
        using var response = await _client.PutAsync(
            $"/api/orders/{order.Id}/cancel",
            null);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);

        // Επιβεβαίωση στη MySQL
        using var scope = _factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var savedOrder = await db.Orders
            .AsNoTracking()
            .SingleAsync(o => o.Id == order.Id);

        var savedProduct = await db.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == productId);

        Assert.Equal(OrderStatus.Pending, savedOrder.Status);
        Assert.Equal(8, savedProduct.Stock);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task CancelOrder_ByOwner_RestoresStockAndReturnsCancelled(
    bool softDeleteProduct)
    {
        var productId = await CreateTestProductAsync();

        await LoginAsCustomerAsync();

        var order = await CreateTestOrderAsync(
            productId,
            "Test Street 41",
            "6900000041",
            2);

        // Έλεγχος αποθέματος μετά την αγορά
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider
                .GetRequiredService<AppDbContext>();

            var product = await db.Products
                .SingleAsync(p => p.Id == productId);

            Assert.Equal(8, product.Stock);

            // Προαιρετικό soft delete μετά την αγορά
            if (softDeleteProduct)
            {
                product.IsDeleted = true;

                await db.SaveChangesAsync();

                Assert.False(await db.Products
                    .AnyAsync(p => p.Id == productId));
            }
        }

        // Ακύρωση από τον ιδιοκτήτη
        using var response = await _client.PutAsync(
            $"/api/orders/{order.Id}/cancel",
            null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var cancelledOrder = await response.Content
            .ReadFromJsonAsync<OrderResponseDto>();

        Assert.NotNull(cancelledOrder);
        Assert.Equal(order.Id, cancelledOrder.Id);
        Assert.Equal("Cancelled", cancelledOrder.Status);
        Assert.Equal(99.80m, cancelledOrder.TotalAmount);

        // Επιβεβαίωση στη MySQL
        using var verificationScope = _factory.Services.CreateScope();

        var verificationDb = verificationScope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var savedOrder = await verificationDb.Orders
            .AsNoTracking()
            .SingleAsync(o => o.Id == order.Id);

        var savedProduct = await verificationDb.Products
            .IgnoreQueryFilters()
            .AsNoTracking()
            .SingleAsync(p => p.Id == productId);

        Assert.Equal(OrderStatus.Cancelled, savedOrder.Status);
        Assert.Equal(10, savedProduct.Stock);
        Assert.Equal(softDeleteProduct, savedProduct.IsDeleted);
    }

    [Fact]
    public async Task ExportMyData_ReturnsOnlyOwnProfileAndOrders()
    {
        var productId = await CreateTestProductAsync();

        // Δημιουργία παραγγελίας διαφορετικού χρήστη
        await LoginAsCustomerAsync();

        var foreignOrder = await CreateTestOrderAsync(
            productId,
            "Foreign Street 41",
            "6900000051");

        // Δημιουργία χρήστη που θα κάνει export
        _client.DefaultRequestHeaders.Authorization = null;

        var customer = await LoginAsCustomerAsync();

        var ownOrder = await CreateTestOrderAsync(
            productId,
            "GDPR Street 41",
            "6900000052",
            2);

        // Εξαγωγή προσωπικών δεδομένων
        using var response = await _client.GetAsync(
            "/api/users/me/export");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var export = await response.Content
            .ReadFromJsonAsync<UserDataExportDto>();

        Assert.NotNull(export);
        Assert.NotNull(export.Profile);

        // Έλεγχος στοιχείων προφίλ
        Assert.Equal(customer.UserId, export.Profile.UserId);
        Assert.Equal(customer.Username, export.Profile.Username);
        Assert.Equal(customer.Email, export.Profile.Email);
        Assert.Equal("Customer", export.Profile.Role);

        Assert.NotEqual(default(DateTime), export.Profile.CreatedAt);
        Assert.NotEqual(default(DateTime), export.ExportedAt);
        Assert.True(export.ExportedAt >= export.Profile.CreatedAt);

        // Έλεγχος ιδιοκτησίας παραγγελιών
        Assert.DoesNotContain(
            export.Orders,
            o => o.Id == foreignOrder.Id);

        var exportedOrder = Assert.Single(export.Orders);

        Assert.Equal(ownOrder.Id, exportedOrder.Id);
        Assert.Equal("Pending", exportedOrder.Status);
        Assert.Equal(99.80m, exportedOrder.TotalAmount);

        // Έλεγχος αποκρυπτογραφημένων PII
        Assert.Equal(
            "GDPR Street 41",
            exportedOrder.ShippingAddress);

        Assert.Equal(
            "6900000052",
            exportedOrder.Phone);

        // Έλεγχος προϊόντων παραγγελίας
        var item = Assert.Single(exportedOrder.Items);

        Assert.Equal(productId, item.ProductId);
        Assert.Equal(2, item.Quantity);
        Assert.Equal(49.90m, item.UnitPrice);
    }

    [Fact]
    public async Task DeleteMyAccount_AnonymizesUserAndOrdersAndPreventsLogin()
    {
        var productId = await CreateTestProductAsync();

        var customer = await LoginAsCustomerAsync();

        // Δημιουργία δύο παραγγελιών
        var firstOrder = await CreateTestOrderAsync(
            productId,
            "GDPR Street 41A",
            "6900000061",
            1);

        var secondOrder = await CreateTestOrderAsync(
            productId,
            "GDPR Street 41B",
            "6900000062",
            2);

        var loginRequest = new
        {
            username = customer.Username,
            password = "Password123!"
        };

        // Επιβεβαίωση επιτυχούς login πριν τη διαγραφή
        using var loginClient = _factory.CreateClient();

        using var loginBeforeDelete = await loginClient
            .PostAsJsonAsync("/api/auth/login", loginRequest);

        Assert.Equal(
            HttpStatusCode.OK,
            loginBeforeDelete.StatusCode);

        // Ανωνυμοποίηση λογαριασμού
        using var response = await _client.DeleteAsync(
            "/api/users/me");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        // Επιβεβαίωση απευθείας στη MySQL
        using var scope = _factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var encryptionService = scope.ServiceProvider
            .GetRequiredService<IPiiEncryptionService>();

        var savedUser = await db.Users
            .AsNoTracking()
            .SingleAsync(u => u.Id == customer.UserId);

        // Έλεγχος ανωνυμοποίησης χρήστη
        Assert.Equal(customer.UserId, savedUser.Id);

        Assert.NotEqual(customer.Username, savedUser.Username);
        Assert.NotEqual(customer.Email, savedUser.Email);

        Assert.Matches(
            "^deleted_[a-zA-Z0-9]+$",
            savedUser.Username);

        Assert.Equal(
            $"{savedUser.Username}@anonymized.local",
            savedUser.Email);

        Assert.Equal(
            User.AnonymizedPasswordHash,
            savedUser.PasswordHash);

        // Έλεγχος διατήρησης παραγγελιών
        var savedOrders = await db.Orders
            .AsNoTracking()
            .Where(o => o.UserId == customer.UserId)
            .ToListAsync();

        Assert.Contains(savedOrders, o => o.Id == firstOrder.Id);
        Assert.Contains(savedOrders, o => o.Id == secondOrder.Id);

        // Έλεγχος κρυπτογραφημένης ανωνυμοποίησης PII
        Assert.All(savedOrders, order =>
        {
            Assert.Equal(customer.UserId, order.UserId);

            Assert.NotEqual(
                "[ANONYMIZED]",
                order.ShippingAddress);

            Assert.NotEqual(
                "[ANONYMIZED]",
                order.Phone);

            Assert.Equal(
                "[ANONYMIZED]",
                encryptionService.Decrypt(order.ShippingAddress));

            Assert.Equal(
                "[ANONYMIZED]",
                encryptionService.Decrypt(order.Phone));
        });

        // Επιβεβαίωση απόρριψης του παλιού JWT
        using var oldTokenResponse = await _client.GetAsync(
            "/api/users/me/export");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            oldTokenResponse.StatusCode);

        // Επιβεβαίωση αποτυχημένου login μετά τη διαγραφή
        using var loginAfterDelete = await loginClient
            .PostAsJsonAsync("/api/auth/login", loginRequest);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            loginAfterDelete.StatusCode);
    }

    [Fact]
    public async Task GetAdminOrders_AsCustomer_ReturnsForbidden()
    {
        await LoginAsCustomerAsync();

        using var response = await _client.GetAsync(
            "/api/admin/orders");

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task UpdateOrderStatus_AsCustomer_ReturnsForbidden()
    {
        var productId = await CreateTestProductAsync();

        await LoginAsCustomerAsync();

        var order = await CreateTestOrderAsync(
            productId,
            "Test Street 46",
            "6900000046",
            2);

        var request = new UpdateOrderStatusRequestDto
        {
            Status = "Cancelled"
        };

        using var response = await _client.PutAsJsonAsync(
            $"/api/admin/orders/{order.Id}/status",
            request);

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);

        // Επιβεβαίωση στη MySQL
        using var scope = _factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var savedOrder = await db.Orders
            .AsNoTracking()
            .SingleAsync(o => o.Id == order.Id);

        var savedProduct = await db.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == productId);

        Assert.Equal(OrderStatus.Pending, savedOrder.Status);
        Assert.Equal(8, savedProduct.Stock);
    }

    private static async Task LoginAsAdminAsync(HttpClient client)
    {
        var password = Environment.GetEnvironmentVariable(
            "TECHSTORE_ADMIN_PASSWORD");

        Assert.False(string.IsNullOrWhiteSpace(password));

        using var response = await client.PostAsJsonAsync(
            "/api/auth/login",
            new
            {
                username = "admin",
                password
            });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var admin = await response.Content
            .ReadFromJsonAsync<AuthResponseDto>();

        Assert.NotNull(admin);
        Assert.Equal("Admin", admin.Role);
        Assert.False(string.IsNullOrWhiteSpace(admin.Token));

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", admin.Token);
    }

    [Fact]
    public async Task UpdateOrderStatus_AsAdmin_ValidTransitions_ReturnsOk()
    {
        var productId = await CreateTestProductAsync();

        var customer = await LoginAsCustomerAsync();

        var order = await CreateTestOrderAsync(
            productId,
            "Test Street 46",
            "6900000046",
            2);

        Assert.Equal("Pending", order.Status);

        // Σύνδεση ως Admin
        using var adminClient = _factory.CreateClient();

        await LoginAsAdminAsync(adminClient);

        // Έγκυρη ακολουθία μεταβάσεων
        var transitions = new[]
        {
        OrderStatus.Processing,
        OrderStatus.Shipped,
        OrderStatus.Delivered
    };

        foreach (var targetStatus in transitions)
        {
            var request = new UpdateOrderStatusRequestDto
            {
                Status = targetStatus.ToString()
            };

            using var response = await adminClient.PutAsJsonAsync(
                $"/api/admin/orders/{order.Id}/status",
                request);

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            var updatedOrder = await response.Content
                .ReadFromJsonAsync<AdminOrderDto>();

            Assert.NotNull(updatedOrder);

            // Έλεγχος στοιχείων παραγγελίας
            Assert.Equal(order.Id, updatedOrder.Id);
            Assert.Equal(targetStatus.ToString(), updatedOrder.Status);
            Assert.Equal(order.TotalAmount, updatedOrder.TotalAmount);

            // Έλεγχος στοιχείων πελάτη
            Assert.Equal(customer.Username, updatedOrder.Username);
            Assert.Equal(customer.Email, updatedOrder.Email);

            // Έλεγχος αποκρυπτογραφημένων PII
            Assert.Equal(
                order.ShippingAddress,
                updatedOrder.ShippingAddress);

            Assert.Equal(order.Phone, updatedOrder.Phone);

            // Επιβεβαίωση κάθε μετάβασης στη MySQL
            using var scope = _factory.Services.CreateScope();

            var db = scope.ServiceProvider
                .GetRequiredService<AppDbContext>();

            var savedOrder = await db.Orders
                .AsNoTracking()
                .SingleAsync(o => o.Id == order.Id);

            var savedProduct = await db.Products
                .AsNoTracking()
                .SingleAsync(p => p.Id == productId);

            Assert.Equal(targetStatus, savedOrder.Status);

            // Το απόθεμα παραμένει αμετάβλητο
            Assert.Equal(8, savedProduct.Stock);
        }
    }

    [Fact]
    public async Task UpdateOrderStatus_AsAdmin_InvalidTransition_ReturnsBadRequest()
    {
        var productId = await CreateTestProductAsync();

        await LoginAsCustomerAsync();

        var order = await CreateTestOrderAsync(
            productId,
            "Test Street 46",
            "6900000046",
            2);

        Assert.Equal("Pending", order.Status);

        // Σύνδεση ως Admin
        using var adminClient = _factory.CreateClient();

        await LoginAsAdminAsync(adminClient);

        // Απαγορευμένη μετάβαση Pending -> Delivered
        var request = new UpdateOrderStatusRequestDto
        {
            Status = "Delivered"
        };

        using var response = await adminClient.PutAsJsonAsync(
            $"/api/admin/orders/{order.Id}/status",
            request);

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);

        // Έλεγχος μηνύματος σφάλματος
        var error = await response.Content
            .ReadFromJsonAsync<ErrorResponseDto>();

        Assert.NotNull(error);

        Assert.Equal(
            "Δεν επιτρέπεται η μετάβαση από Pending σε Delivered.",
            error.Message);

        // Επιβεβαίωση αμετάβλητων δεδομένων στη MySQL
        using var scope = _factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var savedOrder = await db.Orders
            .AsNoTracking()
            .SingleAsync(o => o.Id == order.Id);

        var savedProduct = await db.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == productId);

        Assert.Equal(OrderStatus.Pending, savedOrder.Status);
        Assert.Equal(8, savedProduct.Stock);
    }

    [Theory]
    [InlineData(OrderStatus.Pending, 2)]
    [InlineData(OrderStatus.Processing, 3)]
    public async Task UpdateOrderStatus_AsAdmin_Cancellation_RestoresStock(
    OrderStatus initialStatus,
    int quantity)
    {
        var productId = await CreateTestProductAsync();

        await LoginAsCustomerAsync();

        var order = await CreateTestOrderAsync(
            productId,
            "Test Street 46",
            "6900000046",
            quantity);

        Assert.Equal("Pending", order.Status);

        // Σύνδεση ως Admin
        using var adminClient = _factory.CreateClient();

        await LoginAsAdminAsync(adminClient);

        var url = $"/api/admin/orders/{order.Id}/status";

        // Μετάβαση σε Processing όπου απαιτείται
        if (initialStatus == OrderStatus.Processing)
        {
            var processingRequest = new UpdateOrderStatusRequestDto
            {
                Status = "Processing"
            };

            using var processingResponse =
                await adminClient.PutAsJsonAsync(
                    url,
                    processingRequest);

            Assert.Equal(
                HttpStatusCode.OK,
                processingResponse.StatusCode);
        }

        // Έλεγχος στη MySQL πριν την ακύρωση
        using var scope = _factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var orderBeforeCancel = await db.Orders
            .AsNoTracking()
            .SingleAsync(o => o.Id == order.Id);

        var productBeforeCancel = await db.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == productId);

        Assert.Equal(initialStatus, orderBeforeCancel.Status);
        Assert.Equal(10 - quantity, productBeforeCancel.Stock);

        // Ακύρωση παραγγελίας από Admin
        var cancelRequest = new UpdateOrderStatusRequestDto
        {
            Status = "Cancelled"
        };

        using var cancelResponse =
            await adminClient.PutAsJsonAsync(
                url,
                cancelRequest);

        Assert.Equal(
            HttpStatusCode.OK,
            cancelResponse.StatusCode);

        var cancelledOrder = await cancelResponse.Content
            .ReadFromJsonAsync<AdminOrderDto>();

        Assert.NotNull(cancelledOrder);
        Assert.Equal(order.Id, cancelledOrder.Id);
        Assert.Equal("Cancelled", cancelledOrder.Status);
        Assert.Equal(order.TotalAmount, cancelledOrder.TotalAmount);

        // Επιβεβαίωση επαναφοράς αποθέματος στη MySQL
        var savedOrder = await db.Orders
            .AsNoTracking()
            .SingleAsync(o => o.Id == order.Id);

        var restoredProduct = await db.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == productId);

        Assert.Equal(OrderStatus.Cancelled, savedOrder.Status);
        Assert.Equal(10, restoredProduct.Stock);

        // Απόπειρα δεύτερης ακύρωσης
        using var secondCancelResponse =
            await adminClient.PutAsJsonAsync(
                url,
                cancelRequest);

        Assert.Equal(
            HttpStatusCode.BadRequest,
            secondCancelResponse.StatusCode);

        // Επιβεβαίωση ότι δεν έγινε διπλή επαναφορά
        var finalProduct = await db.Products
            .AsNoTracking()
            .SingleAsync(p => p.Id == productId);

        Assert.Equal(10, finalProduct.Stock);
    }
}