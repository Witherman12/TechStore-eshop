using Microsoft.EntityFrameworkCore.Storage;
using Moq;
using TechStore.Api.DTOs;
using TechStore.Api.Entities;
using TechStore.Api.Repositories;
using TechStore.Api.Services;
using Xunit;

namespace TechStore.UnitTests;

public class OrderServiceTests
{
    private readonly Mock<IOrderRepository> _repository = new();
    private readonly Mock<IPiiEncryptionService> _encryption = new();
    private readonly Mock<IDbContextTransaction> _transaction = new();
    private readonly OrderService _service;

    public OrderServiceTests()
    {
        _service = new OrderService(
            _repository.Object,
            _encryption.Object);

        _repository
            .Setup(r => r.BeginTransactionAsync(
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(_transaction.Object);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task CreateAsync_EmptyCart_ReturnsError(
        bool nullItems)
    {
        var request = new CreateOrderRequestDto
        {
            ShippingAddress = "Test Street 35",
            Phone = "6900000000",
            Items = nullItems
                ? null
                : new List<OrderItemRequestDto>()
        };

        var (order, errorMessage) = await _service.CreateAsync(
            Guid.NewGuid(),
            request,
            CancellationToken.None);

        Assert.Null(order);
        Assert.Equal("Το καλάθι είναι κενό.", errorMessage);

        _repository.Verify(
            r => r.BeginTransactionAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);

        _repository.Verify(
            r => r.SaveOrderAsync(
                It.IsAny<Order>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task CreateAsync_ValidCart_CalculatesTotalAndCommits()
    {
        var userId = Guid.NewGuid();

        var mouse = new Product
        {
            Id = Guid.NewGuid(),
            Name = "Gaming Mouse",
            Price = 49.90m,
            Stock = 10
        };

        var keyboard = new Product
        {
            Id = Guid.NewGuid(),
            Name = "Keyboard",
            Price = 89.00m,
            Stock = 10
        };

        var request = new CreateOrderRequestDto
        {
            ShippingAddress = "Test Street 35",
            Phone = "6900000000",
            Items = new List<OrderItemRequestDto>
        {
            new() { ProductId = mouse.Id, Quantity = 1 },
            new() { ProductId = mouse.Id, Quantity = 2 },
            new() { ProductId = keyboard.Id, Quantity = 1 }
        }
        };

        _repository
            .Setup(r => r.TryDeductStockAsync(
                mouse.Id, 3, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(r => r.TryDeductStockAsync(
                keyboard.Id, 1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(r => r.GetActiveProductAsync(
                mouse.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(mouse);

        _repository
            .Setup(r => r.GetActiveProductAsync(
                keyboard.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(keyboard);

        _encryption
            .Setup(e => e.Encrypt(request.ShippingAddress))
            .Returns("encrypted-address");

        _encryption
            .Setup(e => e.Encrypt(request.Phone))
            .Returns("encrypted-phone");

        _encryption
            .Setup(e => e.Decrypt("encrypted-address"))
            .Returns(request.ShippingAddress);

        _encryption
            .Setup(e => e.Decrypt("encrypted-phone"))
            .Returns(request.Phone);

        var (order, errorMessage) = await _service.CreateAsync(
            userId,
            request,
            CancellationToken.None);

        Assert.Null(errorMessage);
        Assert.NotNull(order);
        Assert.Equal("Pending", order.Status);
        Assert.Equal(238.70m, order.TotalAmount);
        Assert.Equal(request.ShippingAddress, order.ShippingAddress);
        Assert.Equal(request.Phone, order.Phone);

        var mouseItem = Assert.Single(
            order.Items, i => i.ProductId == mouse.Id);

        Assert.Equal(3, mouseItem.Quantity);
        Assert.Equal(49.90m, mouseItem.UnitPrice);

        var keyboardItem = Assert.Single(
            order.Items, i => i.ProductId == keyboard.Id);

        Assert.Equal(1, keyboardItem.Quantity);
        Assert.Equal(89.00m, keyboardItem.UnitPrice);

        _repository.Verify(
            r => r.SaveOrderAsync(
                It.Is<Order>(o =>
                    o.UserId == userId &&
                    o.TotalAmount == 238.70m &&
                    o.Items.Count == 2 &&
                    o.ShippingAddress == "encrypted-address" &&
                    o.Phone == "encrypted-phone"),
                It.IsAny<CancellationToken>()),
            Times.Once);

        _transaction.Verify(
            t => t.CommitAsync(It.IsAny<CancellationToken>()),
            Times.Once);

        _transaction.Verify(
            t => t.RollbackAsync(It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task CreateAsync_InsufficientStock_RollsBackTransaction()
    {
        var mouse = new Product
        {
            Id = Guid.Parse("00000000-0000-0000-0000-000000000001"),
            Name = "Gaming Mouse",
            Price = 49.90m,
            Stock = 10
        };

        var keyboard = new Product
        {
            Id = Guid.Parse("00000000-0000-0000-0000-000000000002"),
            Name = "Keyboard",
            Price = 89.00m,
            Stock = 2
        };

        var request = new CreateOrderRequestDto
        {
            ShippingAddress = "Test Street 35",
            Phone = "6900000000",
            Items = new List<OrderItemRequestDto>
        {
            new() { ProductId = mouse.Id, Quantity = 1 },
            new() { ProductId = keyboard.Id, Quantity = 5 }
        }
        };

        _encryption
            .Setup(e => e.Encrypt(It.IsAny<string>()))
            .Returns("encrypted-value");

        _repository
            .Setup(r => r.TryDeductStockAsync(
                mouse.Id, 1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(r => r.GetActiveProductAsync(
                mouse.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(mouse);

        _repository
            .Setup(r => r.TryDeductStockAsync(
                keyboard.Id, 5, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        _repository
            .Setup(r => r.GetActiveProductAsync(
                keyboard.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(keyboard);

        var (order, errorMessage) = await _service.CreateAsync(
            Guid.NewGuid(),
            request,
            CancellationToken.None);

        Assert.Null(order);

        Assert.Equal(
            "Ανεπαρκές απόθεμα για το προϊόν Keyboard.",
            errorMessage);

        _repository.Verify(
            r => r.TryDeductStockAsync(
                mouse.Id, 1, It.IsAny<CancellationToken>()),
            Times.Once);

        _repository.Verify(
            r => r.TryDeductStockAsync(
                keyboard.Id, 5, It.IsAny<CancellationToken>()),
            Times.Once);

        _transaction.Verify(
            t => t.RollbackAsync(It.IsAny<CancellationToken>()),
            Times.Once);

        _transaction.Verify(
            t => t.CommitAsync(It.IsAny<CancellationToken>()),
            Times.Never);

        _repository.Verify(
            r => r.SaveOrderAsync(
                It.IsAny<Order>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task CreateAsync_SoftDeletedProduct_ReturnsErrorAndRollsBack()
    {
        var productId = Guid.NewGuid();

        var request = new CreateOrderRequestDto
        {
            ShippingAddress = "Test Street 35",
            Phone = "6900000000",
            Items = new List<OrderItemRequestDto>
        {
            new() { ProductId = productId, Quantity = 1 }
        }
        };

        _encryption
            .Setup(e => e.Encrypt(It.IsAny<string>()))
            .Returns("encrypted-value");

        _repository
            .Setup(r => r.TryDeductStockAsync(
                productId, 1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        _repository
            .Setup(r => r.GetActiveProductAsync(
                productId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Product?)null);

        var (order, errorMessage) = await _service.CreateAsync(
            Guid.NewGuid(),
            request,
            CancellationToken.None);

        Assert.Null(order);

        Assert.Equal(
            "Το προϊόν δεν υπάρχει ή έχει διαγραφεί.",
            errorMessage);

        _repository.Verify(
            r => r.GetActiveProductAsync(
                productId, It.IsAny<CancellationToken>()),
            Times.Once);

        _transaction.Verify(
            t => t.RollbackAsync(It.IsAny<CancellationToken>()),
            Times.Once);

        _transaction.Verify(
            t => t.CommitAsync(It.IsAny<CancellationToken>()),
            Times.Never);

        _repository.Verify(
            r => r.SaveOrderAsync(
                It.IsAny<Order>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task CancelAsync_OrderNotFound_ReturnsNotFound()
    {
        var orderId = Guid.NewGuid();
        var userId = Guid.NewGuid();

        _repository
            .Setup(r => r.GetByIdWithItemsAsync(
                orderId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((Order?)null);

        var (status, order) = await _service.CancelAsync(
            orderId,
            userId,
            CancellationToken.None);

        Assert.Equal(OrderCancelStatus.NotFound, status);
        Assert.Null(order);

        _repository.Verify(
            r => r.GetByIdWithItemsAsync(
                orderId,
                It.IsAny<CancellationToken>()),
            Times.Once);

        VerifyNoCancellationChanges();
    }

    [Fact]
    public async Task CancelAsync_OrderBelongsToAnotherUser_ReturnsForbidden()
    {
        var orderId = Guid.NewGuid();
        var userId = Guid.NewGuid();

        var existingOrder = new Order
        {
            Id = orderId,
            UserId = Guid.NewGuid(),
            Status = OrderStatus.Pending
        };

        _repository
            .Setup(r => r.GetByIdWithItemsAsync(
                orderId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(existingOrder);

        var (status, order) = await _service.CancelAsync(
            orderId,
            userId,
            CancellationToken.None);

        Assert.Equal(OrderCancelStatus.Forbidden, status);
        Assert.Null(order);

        VerifyNoCancellationChanges();
    }

    [Theory]
    [InlineData(OrderStatus.Processing)]
    [InlineData(OrderStatus.Shipped)]
    [InlineData(OrderStatus.Delivered)]
    [InlineData(OrderStatus.Cancelled)]
    public async Task CancelAsync_OrderIsNotPending_ReturnsNotPending(
    OrderStatus orderStatus)
    {
        var orderId = Guid.NewGuid();
        var userId = Guid.NewGuid();

        var existingOrder = new Order
        {
            Id = orderId,
            UserId = userId,
            Status = orderStatus
        };

        _repository
            .Setup(r => r.GetByIdWithItemsAsync(
                orderId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(existingOrder);

        var (status, order) = await _service.CancelAsync(
            orderId,
            userId,
            CancellationToken.None);

        Assert.Equal(OrderCancelStatus.NotPending, status);
        Assert.Null(order);
        Assert.Equal(orderStatus, existingOrder.Status);

        VerifyNoCancellationChanges();
    }

    [Fact]
    public async Task CancelAsync_PendingOrder_CancelsAndRestoresStock()
    {
        var orderId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var productId1 = Guid.NewGuid();
        var productId2 = Guid.NewGuid();

        var existingOrder = new Order
        {
            Id = orderId,
            UserId = userId,
            Status = OrderStatus.Pending,
            TotalAmount = 250m,
            ShippingAddress = "encrypted-address",
            Phone = "encrypted-phone",
            CreatedAt = DateTime.UtcNow
        };

        existingOrder.Items.Add(new OrderItem
        {
            OrderId = orderId,
            ProductId = productId1,
            ProductName = "Test Product 1",
            UnitPrice = 50m,
            Quantity = 2
        });

        existingOrder.Items.Add(new OrderItem
        {
            OrderId = orderId,
            ProductId = productId2,
            ProductName = "Test Product 2",
            UnitPrice = 50m,
            Quantity = 3
        });

        _repository
            .Setup(r => r.GetByIdWithItemsAsync(
                orderId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(existingOrder);

        _repository
            .Setup(r => r.TryCancelAsync(
                orderId,
                userId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(r => r.TryRestoreStockAsync(
                productId1,
                2,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _repository
            .Setup(r => r.TryRestoreStockAsync(
                productId2,
                3,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        _encryption
            .Setup(e => e.Decrypt("encrypted-address"))
            .Returns("Test Street 41");

        _encryption
            .Setup(e => e.Decrypt("encrypted-phone"))
            .Returns("6900000041");

        var (status, order) = await _service.CancelAsync(
            orderId,
            userId,
            CancellationToken.None);

        Assert.Equal(OrderCancelStatus.Cancelled, status);
        Assert.NotNull(order);
        Assert.Equal(orderId, order.Id);
        Assert.Equal("Cancelled", order.Status);
        Assert.Equal(250m, order.TotalAmount);
        Assert.Equal("Test Street 41", order.ShippingAddress);
        Assert.Equal("6900000041", order.Phone);

        _repository.Verify(
            r => r.TryCancelAsync(
                orderId,
                userId,
                It.IsAny<CancellationToken>()),
            Times.Once);

        _repository.Verify(
            r => r.TryRestoreStockAsync(
                productId1,
                2,
                It.IsAny<CancellationToken>()),
            Times.Once);

        _repository.Verify(
            r => r.TryRestoreStockAsync(
                productId2,
                3,
                It.IsAny<CancellationToken>()),
            Times.Once);

        _transaction.Verify(
            t => t.CommitAsync(
                It.IsAny<CancellationToken>()),
            Times.Once);

        _transaction.Verify(
            t => t.RollbackAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    private void VerifyNoCancellationChanges()
    {
        _repository.Verify(
            r => r.TryCancelAsync(
                It.IsAny<Guid>(),
                It.IsAny<Guid>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        _repository.Verify(
            r => r.TryRestoreStockAsync(
                It.IsAny<Guid>(),
                It.IsAny<int>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        _transaction.Verify(
            t => t.CommitAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }
}