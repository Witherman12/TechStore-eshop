using Moq;
using TechStore.Api.DTOs;
using TechStore.Api.Repositories;
using TechStore.Api.Services;

namespace TechStore.UnitTests;

public class ProductServiceTests
{
    private readonly Mock<IProductRepository> _productRepositoryMock;
    private readonly ProductService _productService;

    public ProductServiceTests()
    {
        _productRepositoryMock = new Mock<IProductRepository>(MockBehavior.Strict);
        _productService = new ProductService(_productRepositoryMock.Object);
    }

    [Fact]
    public async Task GetPageAsync_WhenLastPageIsPartial_ReturnsCorrectItemsAndTotalPages()
    {
        var query = new ProductQueryDto
        {
            Page = 3,
            PageSize = 12
        };

        var product = new ProductDto
        {
            Id = Guid.NewGuid(),
            Name = "Mechanical Keyboard"
        };

        var items = new List<ProductDto> { product };

        _productRepositoryMock
            .Setup(repository => repository.GetPageAsync(
                null, null, "newest", 3, 12, CancellationToken.None))
            .ReturnsAsync((items, 25));

        var result = await _productService.GetPageAsync(query, CancellationToken.None);

        Assert.Equal(3, result.Page);
        Assert.Equal(12, result.PageSize);
        Assert.Equal(25, result.TotalCount);
        Assert.Equal(3, result.TotalPages);

        var returnedProduct = Assert.Single(result.Items);
        Assert.Equal(product.Id, returnedProduct.Id);
    }

    [Fact]
    public async Task GetPageAsync_WithDefaultQueryAndEmptyCatalog_ReturnsEmptyFirstPage()
    {
        var query = new ProductQueryDto();

        _productRepositoryMock
            .Setup(repository => repository.GetPageAsync(
                null, null, "newest", 1, 12, CancellationToken.None))
            .ReturnsAsync((new List<ProductDto>(), 0));

        var result = await _productService.GetPageAsync(query, CancellationToken.None);

        Assert.Equal(1, result.Page);
        Assert.Equal(12, result.PageSize);
        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
        Assert.Equal(0, result.TotalPages);
    }

    [Fact]
    public async Task GetByIdAsync_WhenRepositoryReturnsNull_ReturnsNull()
    {
        var productId = Guid.NewGuid();

        _productRepositoryMock
            .Setup(repository => repository.GetByIdAsync(
                productId, CancellationToken.None))
            .ReturnsAsync((ProductDto?)null);

        var result = await _productService.GetByIdAsync(
            productId, CancellationToken.None);

        Assert.Null(result);

        _productRepositoryMock.Verify(
            repository => repository.GetByIdAsync(productId, CancellationToken.None),
            Times.Once);
    }

    [Theory]
    [InlineData(0, 5, 1, 5)]
    [InlineData(2, 0, 2, 12)]
    [InlineData(-1, -3, 1, 12)]
    public async Task GetPageAsync_WithInvalidBounds_UsesPaginationDefaults(
    int page, int pageSize, int expectedPage, int expectedPageSize)
    {
        var query = new ProductQueryDto { Page = page, PageSize = pageSize };

        _productRepositoryMock
            .Setup(repository => repository.GetPageAsync(
                null, null, "newest", expectedPage, expectedPageSize,
                CancellationToken.None))
            .ReturnsAsync((new List<ProductDto>(), 0));

        var result = await _productService.GetPageAsync(query, CancellationToken.None);

        Assert.Equal(expectedPage, result.Page);
        Assert.Equal(expectedPageSize, result.PageSize);
    }
}