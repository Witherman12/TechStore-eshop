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

    Task<List<AdminProductDto>> GetAdminProductsAsync(
    string? search,
    bool includeDeleted,
    CancellationToken cancellationToken);

    Task<AdminProductDto?> CreateAsync(
    CreateProductRequestDto request,
    CancellationToken cancellationToken);

    Task<(ProductUpdateStatus Status, AdminProductDto? Product)> UpdateAsync(
    Guid id,
    UpdateProductRequestDto request,
    CancellationToken cancellationToken);

    Task<bool> SoftDeleteAsync(
    Guid id,
    CancellationToken cancellationToken);

    Task<AdminProductDto?> RestoreAsync(
        Guid id,
        CancellationToken cancellationToken);
}