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
}