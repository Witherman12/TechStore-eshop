using TechStore.Api.DTOs;

namespace TechStore.Api.Services;

public interface IOrderService
{
    Task<(OrderResponseDto? Order, string? ErrorMessage)> CreateAsync(
        Guid userId,
        CreateOrderRequestDto request,
        CancellationToken cancellationToken);

    Task<List<OrderResponseDto>> GetMyOrdersAsync(
    Guid userId,
    CancellationToken cancellationToken);

    Task<(OrderCancelStatus Status, OrderResponseDto? Order)> CancelAsync(
    Guid orderId,
    Guid userId,
    CancellationToken cancellationToken);

    Task<(PaginatedResponse<AdminOrderDto>? Result, string? ErrorMessage)>
    GetAdminOrdersAsync(
        string? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken);

    Task<(OrderStatusUpdateResult Result,
    AdminOrderDto? Order,
    string? ErrorMessage)> UpdateStatusAsync(
        Guid orderId,
        UpdateOrderStatusRequestDto request,
        CancellationToken cancellationToken);
}