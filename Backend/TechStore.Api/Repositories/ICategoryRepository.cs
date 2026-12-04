using TechStore.Api.DTOs;

namespace TechStore.Api.Repositories;

public interface ICategoryRepository
{
    Task<List<CategoryDto>> GetAllAsync(CancellationToken cancellationToken);
}