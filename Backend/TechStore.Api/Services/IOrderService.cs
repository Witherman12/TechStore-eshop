using TechStore.Api.DTOs;

namespace TechStore.Api.Services;

public interface IOrderService
{
    Task<(OrderResponseDto? Order, string? ErrorMessage)> CreateAsync(
        Guid userId,
        CreateOrderRequestDto request,
        CancellationToken cancellationToken);
}