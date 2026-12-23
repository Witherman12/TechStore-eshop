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

    Task<List<Order>> GetByUserIdAsync(
    Guid userId,
    CancellationToken cancellationToken);

    Task<Order?> GetByIdWithItemsAsync(
    Guid orderId,
    CancellationToken cancellationToken);

    Task<bool> TryCancelAsync(
        Guid orderId,
        Guid userId,
        CancellationToken cancellationToken);

    Task<bool> TryRestoreStockAsync(
        Guid productId,
        int quantity,
        CancellationToken cancellationToken);

    Task<List<Order>> GetForAnonymizationAsync(
    Guid userId,
    CancellationToken cancellationToken);

    Task SaveOrderChangesAsync(
        CancellationToken cancellationToken);
}