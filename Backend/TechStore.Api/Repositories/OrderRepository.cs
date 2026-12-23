using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using TechStore.Api.Data;
using TechStore.Api.Entities;

namespace TechStore.Api.Repositories;

public class OrderRepository : IOrderRepository
{
    private readonly AppDbContext _context;

    public OrderRepository(AppDbContext context)
    {
        _context = context;
    }

    public Task<IDbContextTransaction> BeginTransactionAsync(
        CancellationToken cancellationToken)
    {
        return _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken);
    }

    public Task<Product?> GetActiveProductAsync(
        Guid productId,
        CancellationToken cancellationToken)
    {
        return _context.Products
            .AsNoTracking()
            .SingleOrDefaultAsync(
                product => product.Id == productId,
                cancellationToken);
    }

    public async Task<bool> TryDeductStockAsync(
        Guid productId,
        int quantity,
        CancellationToken cancellationToken)
    {
        if (quantity <= 0)
        {
            return false;
        }

        var affectedRows = await _context.Products
            .Where(product =>
                product.Id == productId &&
                !product.IsDeleted &&
                product.Stock >= quantity)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    product => product.Stock,
                    product => product.Stock - quantity),
                cancellationToken);

        return affectedRows == 1;
    }

    public async Task SaveOrderAsync(
        Order order,
        CancellationToken cancellationToken)
    {
        _context.Orders.Add(order);

        await _context.SaveChangesAsync(cancellationToken);
    }

    public Task<List<Order>> GetByUserIdAsync(
    Guid userId,
    CancellationToken cancellationToken)
    {
        return _context.Orders
            .AsNoTracking()
            .Where(order => order.UserId == userId)
            .Include(order => order.Items)
            .OrderByDescending(order => order.CreatedAt)
            .ThenByDescending(order => order.Id)
            .ToListAsync(cancellationToken);
    }

    public Task<Order?> GetByIdWithItemsAsync(
    Guid orderId,
    CancellationToken cancellationToken)
    {
        return _context.Orders
            .AsNoTracking()
            .Include(order => order.Items)
            .SingleOrDefaultAsync(
                order => order.Id == orderId,
                cancellationToken);
    }

    public async Task<bool> TryCancelAsync(
        Guid orderId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var affectedRows = await _context.Orders
            .Where(order =>
                order.Id == orderId &&
                order.UserId == userId &&
                order.Status == OrderStatus.Pending)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    order => order.Status,
                    OrderStatus.Cancelled),
                cancellationToken);

        return affectedRows == 1;
    }

    public async Task<bool> TryRestoreStockAsync(
        Guid productId,
        int quantity,
        CancellationToken cancellationToken)
    {
        if (quantity <= 0)
        {
            return false;
        }

        var affectedRows = await _context.Products
            .IgnoreQueryFilters()
            .Where(product =>
                product.Id == productId &&
                product.Stock <= int.MaxValue - quantity)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    product => product.Stock,
                    product => product.Stock + quantity),
                cancellationToken);

        return affectedRows == 1;
    }

    public Task<List<Order>> GetForAnonymizationAsync(
    Guid userId,
    CancellationToken cancellationToken)
    {
        return _context.Orders
            .AsTracking()
            .Where(order => order.UserId == userId)
            .OrderBy(order => order.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task SaveOrderChangesAsync(
        CancellationToken cancellationToken)
    {
        await _context.SaveChangesAsync(cancellationToken);
    }
}