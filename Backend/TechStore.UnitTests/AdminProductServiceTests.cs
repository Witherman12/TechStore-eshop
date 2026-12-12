using System.ComponentModel.DataAnnotations;
using Moq;
using TechStore.Api.DTOs;
using TechStore.Api.Repositories;
using TechStore.Api.Services;
using TechStore.Api;
using TechStore.Api.Entities;

namespace TechStore.UnitTests;

public class AdminProductServiceTests
{
    private readonly Mock<IProductRepository> _repository = new(MockBehavior.Strict);
    private readonly ProductService _service;

    public AdminProductServiceTests()
    {
        _service = new ProductService(_repository.Object);
    }

    [Theory]
    [InlineData(0, 5)]
    [InlineData(-1, 5)]
    [InlineData(10, -1)]
    public async Task CreateAsync_WithInvalidPriceOrStock_RejectsRequest(int price, int stock)
    {
        var request = new CreateProductRequestDto
        {
            Name = "Test Mouse",
            Price = price,
            Stock = stock,
            CategoryId = Guid.NewGuid()
        };

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.CreateAsync(request, CancellationToken.None));

        _repository.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(0, 5)]
    [InlineData(-1, 5)]
    [InlineData(10, -1)]
    public async Task UpdateAsync_WithInvalidPriceOrStock_RejectsRequest(int price, int stock)
    {
        var request = new UpdateProductRequestDto
        {
            Name = "Test Mouse",
            Price = price,
            Stock = stock,
            CategoryId = Guid.NewGuid()
        };

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateAsync(Guid.NewGuid(), request, CancellationToken.None));

        _repository.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task CreateAsync_WhenCategoryDoesNotExist_ReturnsNull()
    {
        var categoryId = Guid.NewGuid();
        var request = new CreateProductRequestDto
        {
            Name = "Test Mouse",
            Price = 25m,
            Stock = 5,
            CategoryId = categoryId
        };

        _repository.Setup(r => r.CategoryExistsAsync(categoryId, CancellationToken.None))
            .ReturnsAsync(false);

        var result = await _service.CreateAsync(request, CancellationToken.None);

        Assert.Null(result);
        _repository.Verify(
            r => r.CategoryExistsAsync(categoryId, CancellationToken.None), Times.Once);
        _repository.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task UpdateAsync_WhenCategoryDoesNotExist_ReturnsCategoryNotFound()
    {
        var productId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();
        var request = new UpdateProductRequestDto
        {
            Name = "Updated Mouse",
            Price = 30m,
            Stock = 2,
            CategoryId = categoryId
        };

        _repository.Setup(r => r.GetByIdAsync(productId, CancellationToken.None))
            .ReturnsAsync(new ProductDto { Id = productId });

        _repository.Setup(r => r.CategoryExistsAsync(categoryId, CancellationToken.None))
            .ReturnsAsync(false);

        var result = await _service.UpdateAsync(productId, request, CancellationToken.None);

        Assert.Equal(ProductUpdateStatus.CategoryNotFound, result.Status);
        Assert.Null(result.Product);
        _repository.Verify(
            r => r.GetByIdAsync(productId, CancellationToken.None), Times.Once);
        _repository.Verify(
            r => r.CategoryExistsAsync(categoryId, CancellationToken.None), Times.Once);
        _repository.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task CreateAsync_WithValidProductAndZeroStock_ReturnsCreatedProduct()
    {
        var categoryId = Guid.NewGuid();
        var token = CancellationToken.None;

        var request = new CreateProductRequestDto
        {
            Name = "Gaming Mouse",
            Price = 49.90m,
            Stock = 0,
            CategoryId = categoryId
        };

        var saved = new AdminProductDto
        {
            Id = Guid.NewGuid(),
            Name = "Gaming Mouse",
            Price = 49.90m,
            Stock = 0,
            CategoryId = categoryId,
            CategoryName = "Accessories"
        };

        _repository.Setup(r => r.CategoryExistsAsync(categoryId, token))
            .ReturnsAsync(true);

        _repository.Setup(r => r.TryCreateAsync(
            It.Is<Product>(p =>
                p.Name == "Gaming Mouse" &&
                p.Price == 49.90m &&
                p.Stock == 0 &&
                p.CategoryId == categoryId),
            token))
            .ReturnsAsync(saved);

        var result = await _service.CreateAsync(request, token);

        Assert.NotNull(result);
        Assert.Equal(saved.Id, result.Id);
        Assert.Equal("Accessories", result.CategoryName);
        Assert.Equal(0, result.Stock);
    }

    [Fact]
    public async Task UpdateAsync_WithValidProduct_UpdatesPriceAndStock()
    {
        var productId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();
        var token = CancellationToken.None;

        var request = new UpdateProductRequestDto
        {
            Name = "Gaming Mouse",
            Price = 39.90m,
            Stock = 12,
            CategoryId = categoryId
        };

        var saved = new AdminProductDto
        {
            Id = productId,
            Name = "Gaming Mouse",
            Price = 39.90m,
            Stock = 12,
            CategoryId = categoryId,
            CategoryName = "Accessories"
        };

        _repository.Setup(r => r.GetByIdAsync(productId, token))
            .ReturnsAsync(new ProductDto { Id = productId, Price = 49.90m, Stock = 0 });

        _repository.Setup(r => r.CategoryExistsAsync(categoryId, token))
            .ReturnsAsync(true);

        _repository.Setup(r => r.TryUpdateAsync(
            It.Is<Product>(p =>
                p.Id == productId &&
                p.Name == "Gaming Mouse" &&
                p.Price == 39.90m &&
                p.Stock == 12 &&
                p.CategoryId == categoryId),
            token))
            .ReturnsAsync((ProductUpdateStatus.Updated, (AdminProductDto?)saved));

        var result = await _service.UpdateAsync(productId, request, token);

        Assert.Equal(ProductUpdateStatus.Updated, result.Status);
        Assert.NotNull(result.Product);
        Assert.Equal(productId, result.Product.Id);
        Assert.Equal(39.90m, result.Product.Price);
        Assert.Equal(12, result.Product.Stock);
    }

    [Fact]
    public async Task UpdateAsync_WhenProductDoesNotExist_ThrowsKeyNotFoundException()
    {
        var productId = Guid.NewGuid();
        var token = CancellationToken.None;

        var request = new UpdateProductRequestDto
        {
            Name = "Gaming Mouse",
            Price = 49.90m,
            Stock = 5,
            CategoryId = Guid.NewGuid()
        };

        _repository.Setup(r => r.GetByIdAsync(productId, token))
            .ReturnsAsync((ProductDto?)null);

        await Assert.ThrowsAsync<KeyNotFoundException>(
            () => _service.UpdateAsync(productId, request, token));

        _repository.Verify(r => r.GetByIdAsync(productId, token), Times.Once);
        _repository.VerifyNoOtherCalls();
    }
}