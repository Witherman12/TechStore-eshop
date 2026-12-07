using Microsoft.EntityFrameworkCore;
using TechStore.Api.Data;
using TechStore.Api.DTOs;
using MySqlConnector;
using TechStore.Api.Entities;

namespace TechStore.Api.Repositories;

public class CategoryRepository : ICategoryRepository
{
    private readonly AppDbContext _context;

    public CategoryRepository(AppDbContext context)
    {
        _context = context;
    }

    public Task<List<CategoryDto>> GetAllAsync(CancellationToken cancellationToken)
    {
        return _context.Categories
            .AsNoTracking()
            .OrderBy(category => category.Name)
            .ThenBy(category => category.Id)
            .Select(category => new CategoryDto
            {
                Id = category.Id,
                Name = category.Name,
                Description = category.Description,
                ProductCount = category.Products.Count(product => !product.IsDeleted)
            })
            .ToListAsync(cancellationToken);
    }

    public Task<bool> HasLinkedProductsAsync(
        Guid categoryId,
        CancellationToken cancellationToken)
    {
        return _context.Products
            .IgnoreQueryFilters()
            .AnyAsync(product => product.CategoryId == categoryId, cancellationToken);
    }

    public async Task<bool> TryCreateAsync(
    Category category,
    CancellationToken cancellationToken)
    {
        _context.Categories.Add(category);

        try
        {
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException ex) when (
            ex.InnerException is MySqlException { Number: 1062 } mysql &&
            mysql.Message.Contains("IX_Categories_Name", StringComparison.OrdinalIgnoreCase))
        {
            _context.Entry(category).State = EntityState.Detached;
            return false;
        }
    }

    public Task<Category?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return _context.Categories
            .SingleOrDefaultAsync(category => category.Id == id, cancellationToken);
    }

    public Task<int> GetActiveProductCountAsync(
        Guid categoryId,
        CancellationToken cancellationToken)
    {
        return _context.Products
            .CountAsync(product => product.CategoryId == categoryId, cancellationToken);
    }

    public async Task<bool> TryUpdateAsync(
    Category category,
    CancellationToken cancellationToken)
    {
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            _context.Entry(category).State = EntityState.Detached;
            return false;
        }
        catch (DbUpdateException ex) when (
            ex.InnerException is MySqlException { Number: 1062 } mysql &&
            mysql.Message.Contains("IX_Categories_Name", StringComparison.OrdinalIgnoreCase))
        {
            _context.Entry(category).State = EntityState.Detached;
            throw new CategoryNameConflictException(ex);
        }
    }

    public async Task<CategoryDeleteResult> DeleteAsync(
    Category category,
    CancellationToken cancellationToken)
    {
        _context.Categories.Remove(category);

        try
        {
            await _context.SaveChangesAsync(cancellationToken);
            return CategoryDeleteResult.Deleted;
        }
        catch (DbUpdateConcurrencyException)
        {
            _context.Entry(category).State = EntityState.Detached;
            return CategoryDeleteResult.NotFound;
        }
        catch (DbUpdateException ex) when (
            ex.InnerException is MySqlException { Number: 1451 } mysql &&
            mysql.Message.Contains("FK_Products_Categories_CategoryId",
                StringComparison.OrdinalIgnoreCase))
        {
            _context.Entry(category).State = EntityState.Detached;
            return CategoryDeleteResult.HasLinkedProducts;
        }
    }
}