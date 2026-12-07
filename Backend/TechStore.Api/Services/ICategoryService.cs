using TechStore.Api.DTOs;

namespace TechStore.Api.Services;

public interface ICategoryService
{
    Task<List<CategoryDto>> GetAllAsync(CancellationToken cancellationToken);
    Task<CategoryDto?> CreateAsync(CategoryRequestDto request,CancellationToken cancellationToken);
    Task<CategoryDto?> UpdateAsync(Guid id,CategoryRequestDto request,CancellationToken cancellationToken);
    Task<CategoryDeleteResult> DeleteAsync(Guid id,CancellationToken cancellationToken);
}