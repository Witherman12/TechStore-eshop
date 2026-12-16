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
}