using TechStore.Api.DTOs;
using TechStore.Api.Repositories;
using TechStore.Api.Entities;
using System.ComponentModel.DataAnnotations;

namespace TechStore.Api.Services;

public class ProductService : IProductService
{
    private readonly IProductRepository _productRepository;

    public ProductService(IProductRepository productRepository)
    {
        _productRepository = productRepository;
    }

    public async Task<PaginatedResponse<ProductDto>> GetPageAsync(
        ProductQueryDto query,
        CancellationToken cancellationToken)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = query.PageSize < 1 ? 12 : query.PageSize;

        var (items, totalCount) = await _productRepository.GetPageAsync(
            query.Search,
            query.CategoryId,
            query.SortBy ?? "newest",
            page,
            pageSize,
            cancellationToken);

        return new PaginatedResponse<ProductDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize
        };
    }

    public Task<ProductDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken)
    {
        return _productRepository.GetByIdAsync(id, cancellationToken);
    }

    public Task<List<AdminProductDto>> GetAdminProductsAsync(
    string? search,
    bool includeDeleted,
    CancellationToken cancellationToken)
    {
        return _productRepository.GetAdminProductsAsync(
            search, includeDeleted, cancellationToken);
    }

    public async Task<AdminProductDto?> CreateAsync(
    CreateProductRequestDto request,
    CancellationToken cancellationToken)
    {
        ValidateRequest(request);

        if (request.CategoryId is not Guid categoryId ||
            !await _productRepository.CategoryExistsAsync(categoryId, cancellationToken))
        {
            return null;
        }

        var product = new Product
        {
            Name = request.Name.Trim(),
            Description = request.Description?.Trim() ?? string.Empty,
            Price = request.Price!.Value,
            Stock = request.Stock!.Value,
            ImageUrl = request.ImageUrl?.Trim() ?? string.Empty,
            CategoryId = categoryId
        };

        return await _productRepository.TryCreateAsync(product, cancellationToken);
    }

    public async Task<(ProductUpdateStatus Status, AdminProductDto? Product)> UpdateAsync(
    Guid id,
    UpdateProductRequestDto request,
    CancellationToken cancellationToken)
    {
        ValidateRequest(request);

        var existing = await _productRepository.GetByIdAsync(id, cancellationToken);

        if (existing is null)
        {
            throw new KeyNotFoundException("Το προϊόν δεν βρέθηκε.");
        }

        if (request.CategoryId is not Guid categoryId ||
            !await _productRepository.CategoryExistsAsync(categoryId, cancellationToken))
        {
            return (ProductUpdateStatus.CategoryNotFound, null);
        }

        var product = new Product
        {
            Id = id,
            Name = request.Name.Trim(),
            Description = request.Description?.Trim() ?? string.Empty,
            Price = request.Price!.Value,
            Stock = request.Stock!.Value,
            ImageUrl = request.ImageUrl?.Trim() ?? string.Empty,
            CategoryId = categoryId
        };

        var result = await _productRepository.TryUpdateAsync(product, cancellationToken);

        if (result.Status == ProductUpdateStatus.ProductNotFound)
        {
            throw new KeyNotFoundException("Το προϊόν δεν βρέθηκε.");
        }

        return result;
    }

    private static void ValidateRequest(CreateProductRequestDto request)
    {
        Validator.ValidateObject(request, new ValidationContext(request), validateAllProperties: true);
    }

    public async Task<bool> SoftDeleteAsync(
    Guid id,
    CancellationToken cancellationToken)
    {
        var deleted = await _productRepository.SoftDeleteAsync(
            id,
            DateTime.UtcNow,
            cancellationToken);

        if (!deleted)
        {
            throw new KeyNotFoundException("Το προϊόν δεν βρέθηκε.");
        }

        return true;
    }

    public async Task<AdminProductDto?> RestoreAsync(
        Guid id,
        CancellationToken cancellationToken)
    {
        var restored = await _productRepository.RestoreAsync(
            id,
            cancellationToken);

        if (restored is null)
        {
            throw new KeyNotFoundException("Το προϊόν δεν βρέθηκε.");
        }

        return restored;
    }
}