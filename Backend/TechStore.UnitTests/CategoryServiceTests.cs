using Moq;
using TechStore.Api;
using TechStore.Api.DTOs;
using TechStore.Api.Entities;
using TechStore.Api.Repositories;
using TechStore.Api.Services;

namespace TechStore.UnitTests;

public class CategoryServiceTests
{
    private readonly Mock<ICategoryRepository> _repository = new(MockBehavior.Strict);
    private readonly CategoryService _service;
    private readonly CancellationToken _token = CancellationToken.None;

    public CategoryServiceTests()
    {
        _service = new CategoryService(_repository.Object);
    }

    [Fact]
    public async Task CreateAsync_WithValidName_ReturnsCreatedCategoryWithZeroProducts()
    {
        var id = Guid.NewGuid();
        var request = new CategoryRequestDto { Name = "Monitors" };

        _repository
            .Setup(r => r.TryCreateAsync(
                It.Is<Category>(c => c.Name == "Monitors" && c.Description == string.Empty),
                _token))
            .Callback<Category, CancellationToken>((category, _) => category.Id = id)
            .ReturnsAsync(true);

        var result = await _service.CreateAsync(request, _token);

        Assert.NotNull(result);
        Assert.Equal(id, result.Id);
        Assert.Equal("Monitors", result.Name);
        Assert.Equal(string.Empty, result.Description);
        Assert.Equal(0, result.ProductCount);
    }

    [Fact]
    public async Task CreateAsync_WhenNameAlreadyExists_ReturnsNull()
    {
        var request = new CategoryRequestDto { Name = "Laptops" };

        _repository
            .Setup(r => r.TryCreateAsync(It.Is<Category>(c => c.Name == "Laptops"), _token))
            .ReturnsAsync(false);

        var result = await _service.CreateAsync(request, _token);

        Assert.Null(result);
        _repository.Verify(r => r.TryCreateAsync(It.IsAny<Category>(), _token), Times.Once);
    }

    [Fact]
    public async Task UpdateAsync_WithValidRequest_SavesChangesAndReturnsActiveProductCount()
    {
        var category = new Category
        {
            Id = Guid.NewGuid(),
            Name = "Monitors",
            Description = "Old description"
        };
        var request = new CategoryRequestDto
        {
            Name = "Office Monitors",
            Description = "Updated description"
        };

        _repository.Setup(r => r.GetByIdAsync(category.Id, _token))
            .ReturnsAsync(category);
        _repository.Setup(r => r.TryUpdateAsync(category, _token))
            .ReturnsAsync(true);
        _repository.Setup(r => r.GetActiveProductCountAsync(category.Id, _token))
            .ReturnsAsync(2);

        var result = await _service.UpdateAsync(category.Id, request, _token);

        Assert.NotNull(result);
        Assert.Equal(category.Id, result.Id);
        Assert.Equal("Office Monitors", result.Name);
        Assert.Equal("Updated description", result.Description);
        Assert.Equal(2, result.ProductCount);

        _repository.Verify(r => r.TryUpdateAsync(
            It.Is<Category>(c => c.Id == category.Id
                && c.Name == "Office Monitors"
                && c.Description == "Updated description"),
            _token), Times.Once);
    }

    [Fact]
    public async Task DeleteAsync_WhenCategoryHasLinkedProducts_RefusesDeletion()
    {
        var category = new Category { Id = Guid.NewGuid(), Name = "Gaming", Description = "" };

        _repository.Setup(r => r.GetByIdAsync(category.Id, _token))
            .ReturnsAsync(category);
        _repository.Setup(r => r.HasLinkedProductsAsync(category.Id, _token))
            .ReturnsAsync(true);

        var result = await _service.DeleteAsync(category.Id, _token);

        Assert.Equal(CategoryDeleteResult.HasLinkedProducts, result);
        _repository.Verify(
            r => r.DeleteAsync(It.IsAny<Category>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task DeleteAsync_WhenCategoryIsEmpty_DeletesCategory()
    {
        var category = new Category { Id = Guid.NewGuid(), Name = "Gaming", Description = "" };

        _repository.Setup(r => r.GetByIdAsync(category.Id, _token))
            .ReturnsAsync(category);
        _repository.Setup(r => r.HasLinkedProductsAsync(category.Id, _token))
            .ReturnsAsync(false);
        _repository.Setup(r => r.DeleteAsync(category, _token))
            .ReturnsAsync(CategoryDeleteResult.Deleted);

        var result = await _service.DeleteAsync(category.Id, _token);

        Assert.Equal(CategoryDeleteResult.Deleted, result);
        _repository.Verify(r => r.DeleteAsync(category, _token), Times.Once);
    }
}