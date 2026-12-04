using TechStore.Api.DTOs;

namespace TechStore.Api.Repositories;

public interface IProductRepository
{
    Task<(List<ProductDto> Items, int TotalCount)> GetPageAsync(
        string? search,
        Guid? categoryId,
        string sortBy,
        int page,
        int pageSize,
        CancellationToken cancellationToken);

    Task<ProductDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken);
}