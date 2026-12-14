using TechStore.Api.DTOs;
using TechStore.Api.Entities;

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

    Task<List<AdminProductDto>> GetAdminProductsAsync(
    string? search,
    bool includeDeleted,
    CancellationToken cancellationToken);

    Task<bool> CategoryExistsAsync(
    Guid categoryId,
    CancellationToken cancellationToken);

    Task<AdminProductDto?> TryCreateAsync(
        Product product,
        CancellationToken cancellationToken);

    Task<(ProductUpdateStatus Status, AdminProductDto? Product)> TryUpdateAsync(
    Product product,
    CancellationToken cancellationToken);

    Task<bool> SoftDeleteAsync(
    Guid id,
    DateTime deletedAt,
    CancellationToken cancellationToken);

    Task<AdminProductDto?> RestoreAsync(
        Guid id,
        CancellationToken cancellationToken);
}