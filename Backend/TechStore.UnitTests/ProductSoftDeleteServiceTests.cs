using Moq;
using TechStore.Api.DTOs;
using TechStore.Api.Repositories;
using TechStore.Api.Services;

namespace TechStore.UnitTests;

public class ProductSoftDeleteServiceTests
{
    private readonly Mock<IProductRepository> _repository;
    private readonly ProductService _service;

    public ProductSoftDeleteServiceTests()
    {
        _repository = new Mock<IProductRepository>(MockBehavior.Strict);
        _service = new ProductService(_repository.Object);
    }

    [Fact]
    public async Task SoftDeleteAsync_WhenProductExists_ReturnsTrueAndPassesUtcTimestamp()
    {
        var productId = Guid.NewGuid();
        var token = CancellationToken.None;

        _repository
            .Setup(r => r.SoftDeleteAsync(
                productId, It.IsAny<DateTime>(), token))
            .ReturnsAsync(true);

        var before = DateTime.UtcNow;

        var result = await _service.SoftDeleteAsync(productId, token);

        var after = DateTime.UtcNow;

        Assert.True(result);

        _repository.Verify(r => r.SoftDeleteAsync(
            productId,
            It.Is<DateTime>(date =>
                date.Kind == DateTimeKind.Utc &&
                date >= before &&
                date <= after),
            token), Times.Once);
    }

    [Fact]
    public async Task SoftDeleteAsync_WhenProductDoesNotExist_ThrowsKeyNotFoundException()
    {
        var productId = Guid.NewGuid();
        var token = CancellationToken.None;

        _repository
            .Setup(r => r.SoftDeleteAsync(
                productId, It.IsAny<DateTime>(), token))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<KeyNotFoundException>(
            () => _service.SoftDeleteAsync(productId, token));

        _repository.Verify(r => r.SoftDeleteAsync(
            productId, It.IsAny<DateTime>(), token), Times.Once);
    }

    [Fact]
    public async Task RestoreAsync_WhenProductExists_ReturnsRestoredProduct()
    {
        var productId = Guid.NewGuid();
        var token = CancellationToken.None;

        var restoredProduct = new AdminProductDto
        {
            Id = productId,
            Name = "Gaming Mouse",
            IsDeleted = false,
            DeletedAt = null
        };

        _repository
            .Setup(r => r.RestoreAsync(productId, token))
            .ReturnsAsync(restoredProduct);

        var result = await _service.RestoreAsync(productId, token);

        Assert.NotNull(result);
        Assert.Equal(productId, result.Id);
        Assert.False(result.IsDeleted);
        Assert.Null(result.DeletedAt);

        _repository.Verify(
            r => r.RestoreAsync(productId, token),
            Times.Once);
    }

    [Fact]
    public async Task RestoreAsync_WhenProductDoesNotExist_ThrowsKeyNotFoundException()
    {
        var productId = Guid.NewGuid();
        var token = CancellationToken.None;

        _repository
            .Setup(r => r.RestoreAsync(productId, token))
            .ReturnsAsync((AdminProductDto?)null);

        await Assert.ThrowsAsync<KeyNotFoundException>(
            () => _service.RestoreAsync(productId, token));

        _repository.Verify(
            r => r.RestoreAsync(productId, token),
            Times.Once);
    }
}