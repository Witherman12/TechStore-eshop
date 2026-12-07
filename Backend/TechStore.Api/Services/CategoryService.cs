using TechStore.Api.DTOs;
using TechStore.Api.Repositories;
using TechStore.Api.Entities;

namespace TechStore.Api.Services;

public class CategoryService : ICategoryService
{
    private readonly ICategoryRepository _categoryRepository;

    public CategoryService(ICategoryRepository categoryRepository)
    {
        _categoryRepository = categoryRepository;
    }

    public Task<List<CategoryDto>> GetAllAsync(CancellationToken cancellationToken)
    {
        return _categoryRepository.GetAllAsync(cancellationToken);
    }

    public async Task<CategoryDto?> CreateAsync(
    CategoryRequestDto request,
    CancellationToken cancellationToken)
    {
        var category = new Category
        {
            Name = request.Name,
            Description = request.Description ?? string.Empty
        };

        var created = await _categoryRepository.TryCreateAsync(category, cancellationToken);

        if (!created)
        {
            return null;
        }

        return new CategoryDto
        {
            Id = category.Id,
            Name = category.Name,
            Description = category.Description,
            ProductCount = 0
        };
    }

    public async Task<CategoryDto?> UpdateAsync(
    Guid id,
    CategoryRequestDto request,
    CancellationToken cancellationToken)
    {
        var category = await _categoryRepository.GetByIdAsync(id, cancellationToken);

        if (category is null)
        {
            return null;
        }

        category.Name = request.Name;
        category.Description = request.Description ?? string.Empty;

        var updated = await _categoryRepository.TryUpdateAsync(category, cancellationToken);

        if (!updated)
        {
            return null;
        }

        return new CategoryDto
        {
            Id = category.Id,
            Name = category.Name,
            Description = category.Description,
            ProductCount = await _categoryRepository.GetActiveProductCountAsync(
                category.Id, cancellationToken)
        };
    }

    public async Task<CategoryDeleteResult> DeleteAsync(
    Guid id,
    CancellationToken cancellationToken)
    {
        var category = await _categoryRepository.GetByIdAsync(id, cancellationToken);

        if (category is null)
        {
            return CategoryDeleteResult.NotFound;
        }

        if (await _categoryRepository.HasLinkedProductsAsync(id, cancellationToken))
        {
            return CategoryDeleteResult.HasLinkedProducts;
        }

        return await _categoryRepository.DeleteAsync(category, cancellationToken);
    }
}