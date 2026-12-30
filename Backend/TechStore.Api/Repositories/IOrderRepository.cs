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

    Task<(List<Order> Orders, int TotalCount)> GetAdminPageAsync(
    OrderStatus? status,
    int page,
    int pageSize,
    CancellationToken cancellationToken);

    Task<Order?> GetAdminByIdAsync(
        Guid orderId,
        CancellationToken cancellationToken);

    Task<bool> TryUpdateStatusAsync(
        Guid orderId,
        OrderStatus expectedStatus,
        OrderStatus newStatus,
        CancellationToken cancellationToken);
}