using Microsoft.EntityFrameworkCore.Storage;
using TechStore.Api.Entities;

namespace TechStore.Api.Repositories;

public interface IOrderRepository
{
    Task<IDbContextTransaction> BeginTransactionAsync(
        CancellationToken cancellationToken);

    Task<Product?> GetActiveProductAsync(
        Guid productId,
        CancellationToken cancellationToken);

    Task<bool> TryDeductStockAsync(
        Guid productId,
        int quantity,
        CancellationToken cancellationToken);

    Task SaveOrderAsync(
        Order order,
        CancellationToken cancellationToken);
}