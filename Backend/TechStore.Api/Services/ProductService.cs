using TechStore.Api.DTOs;
using TechStore.Api.Repositories;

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
        var (items, totalCount) = await _productRepository.GetPageAsync(
            query.Search,
            query.CategoryId,
            query.SortBy ?? "newest",
            query.Page,
            query.PageSize,
            cancellationToken);

        return new PaginatedResponse<ProductDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = query.Page,
            PageSize = query.PageSize
        };
    }

    public Task<ProductDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken)
    {
        return _productRepository.GetByIdAsync(id, cancellationToken);
    }
}