using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using TechStore.Api.Data;
using TechStore.Api.DTOs;
using TechStore.Api.Entities;
using MySqlConnector;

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

    private static readonly Expression<Func<Product, AdminProductDto>> ToAdminDto =
    product => new AdminProductDto
    {
        Id = product.Id,
        Name = product.Name,
        Description = product.Description,
        Price = product.Price,
        Stock = product.Stock,
        ImageUrl = product.ImageUrl,
        CategoryId = product.CategoryId,
        CategoryName = product.Category.Name,
        IsDeleted = product.IsDeleted,
        DeletedAt = product.DeletedAt.HasValue
            ? DateTime.SpecifyKind(product.DeletedAt.Value, DateTimeKind.Utc)
            : null,
        CreatedAt = DateTime.SpecifyKind(product.CreatedAt, DateTimeKind.Utc)
    };

    public Task<List<AdminProductDto>> GetAdminProductsAsync(
        string? search,
        bool includeDeleted,
        CancellationToken cancellationToken)
    {
        var query = _context.Products.AsNoTracking();

        if (includeDeleted)
        {
            query = query.IgnoreQueryFilters();
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(product =>
                product.Name.Contains(term) || product.Description.Contains(term));
        }

        return query
            .OrderBy(product => product.Name)
            .ThenBy(product => product.Id)
            .Select(ToAdminDto)
            .ToListAsync(cancellationToken);
    }

    public Task<bool> CategoryExistsAsync(
    Guid categoryId,
    CancellationToken cancellationToken)
    {
        return _context.Categories.AnyAsync(
            category => category.Id == categoryId,
            cancellationToken);
    }

    public async Task<AdminProductDto?> TryCreateAsync(
        Product product,
        CancellationToken cancellationToken)
    {
        await using var transaction =
            await _context.Database.BeginTransactionAsync(cancellationToken);

        _context.Products.Add(product);

        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is MySqlException { Number: 1452 })
        {
            _context.Entry(product).State = EntityState.Detached;
            return null;
        }

        var created = await _context.Products
            .AsNoTracking()
            .Where(p => p.Id == product.Id)
            .Select(ToAdminDto)
            .SingleAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);
        return created;
    }

    public async Task<(ProductUpdateStatus Status, AdminProductDto? Product)> TryUpdateAsync(
    Product product,
    CancellationToken cancellationToken)
    {
        await using var transaction =
            await _context.Database.BeginTransactionAsync(cancellationToken);

        var query = _context.Products.Where(p => p.Id == product.Id);

        try
        {
            await query.ExecuteUpdateAsync(setters => setters
                .SetProperty(p => p.Name, product.Name)
                .SetProperty(p => p.Description, product.Description)
                .SetProperty(p => p.Price, product.Price)
                .SetProperty(p => p.Stock, product.Stock)
                .SetProperty(p => p.ImageUrl, product.ImageUrl)
                .SetProperty(p => p.CategoryId, product.CategoryId),
                cancellationToken);
        }
        catch (MySqlException ex) when (ex.Number == 1452)
        {
            return (ProductUpdateStatus.CategoryNotFound, null);
        }

        var updated = await query
            .AsNoTracking()
            .Select(ToAdminDto)
            .SingleOrDefaultAsync(cancellationToken);

        if (updated is null)
        {
            return (ProductUpdateStatus.ProductNotFound, null);
        }

        await transaction.CommitAsync(cancellationToken);
        return (ProductUpdateStatus.Updated, updated);
    }

    public async Task<bool> SoftDeleteAsync(
    Guid id,
    DateTime deletedAt,
    CancellationToken cancellationToken)
    {
        var affectedRows = await _context.Products
            .Where(product => product.Id == id)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(product => product.IsDeleted, true)
                .SetProperty(product => product.DeletedAt, deletedAt),
                cancellationToken);

        return affectedRows > 0;
    }

    public async Task<AdminProductDto?> RestoreAsync(
        Guid id,
        CancellationToken cancellationToken)
    {
        await using var transaction =
            await _context.Database.BeginTransactionAsync(cancellationToken);

        var query = _context.Products
            .IgnoreQueryFilters()
            .Where(product => product.Id == id);

        await query.ExecuteUpdateAsync(setters => setters
            .SetProperty(product => product.IsDeleted, false)
            .SetProperty(product => product.DeletedAt, (DateTime?)null),
            cancellationToken);

        var restored = await query
            .AsNoTracking()
            .Select(ToAdminDto)
            .SingleOrDefaultAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return restored;
    }
}