using TechStore.Api.DTOs;

namespace TechStore.Api.Services;

public interface ICategoryService
{
    Task<List<CategoryDto>> GetAllAsync(CancellationToken cancellationToken);
}