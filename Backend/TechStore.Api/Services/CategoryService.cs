using TechStore.Api.DTOs;
using TechStore.Api.Repositories;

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
}