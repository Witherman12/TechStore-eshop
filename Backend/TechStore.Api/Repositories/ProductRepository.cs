using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using TechStore.Api.Data;
using TechStore.Api.DTOs;
using TechStore.Api.Entities;

namespace TechStore.Api.Repositories;

public class ProductRepository : IProductRepository
{
    private readonly AppDbContext _context;

    public ProductRepository(AppDbContext context)
    {
        _context = context;
    }

    private static readonly Expression<Func<Product, ProductDto>> ToDto =
        product => new ProductDto
        {
            Id = product.Id,
            Name = product.Name,
            Description = product.Description,
            Price = product.Price,
            Stock = product.Stock,
            ImageUrl = product.ImageUrl,
            CategoryId = product.CategoryId,
            CategoryName = product.Category.Name,
            CreatedAt = DateTime.SpecifyKind(product.CreatedAt, DateTimeKind.Utc)
        };

    public async Task<(List<ProductDto> Items, int TotalCount)> GetPageAsync(
        string? search,
        Guid? categoryId,
        string sortBy,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var query = _context.Products.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(product =>
                product.Name.Contains(term) || product.Description.Contains(term));
        }

        if (categoryId.HasValue)
        {
            query = query.Where(product => product.CategoryId == categoryId.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var offset = ((long)page - 1) * pageSize;

        if (offset >= totalCount)
        {
            return (new List<ProductDto>(), totalCount);
        }

        var sortedQuery = sortBy switch
        {
            "price_asc" => query.OrderBy(product => product.Price),
            "price_desc" => query.OrderByDescending(product => product.Price),
            "name_asc" => query.OrderBy(product => product.Name),
            _ => query.OrderByDescending(product => product.CreatedAt)
        };

        var items = await sortedQuery
            .ThenBy(product => product.Id)
            .Skip((int)offset)
            .Take(pageSize)
            .Select(ToDto)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public Task<ProductDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken)
    {
        return _context.Products
            .AsNoTracking()
            .Where(product => product.Id == id)
            .Select(ToDto)
            .SingleOrDefaultAsync(cancellationToken);
    }
}