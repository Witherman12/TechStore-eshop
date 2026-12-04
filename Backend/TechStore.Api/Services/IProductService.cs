using TechStore.Api.DTOs;

namespace TechStore.Api.Services;

public interface IProductService
{
    Task<PaginatedResponse<ProductDto>> GetPageAsync(
        ProductQueryDto query,
        CancellationToken cancellationToken);

    Task<ProductDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken);
}