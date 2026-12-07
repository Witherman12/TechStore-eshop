using TechStore.Api.DTOs;
using TechStore.Api.Entities;

namespace TechStore.Api.Repositories;

public interface ICategoryRepository
{
    Task<List<CategoryDto>> GetAllAsync(CancellationToken cancellationToken);
    Task<bool> HasLinkedProductsAsync(Guid categoryId, CancellationToken cancellationToken);
    Task<bool> TryCreateAsync(Category category, CancellationToken cancellationToken);
    Task<Category?> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<int> GetActiveProductCountAsync(Guid categoryId, CancellationToken cancellationToken);
    Task<bool> TryUpdateAsync(Category category, CancellationToken cancellationToken);
    Task<CategoryDeleteResult> DeleteAsync(Category category,CancellationToken cancellationToken);
}