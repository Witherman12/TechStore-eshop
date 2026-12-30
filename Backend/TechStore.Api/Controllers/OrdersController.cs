using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TechStore.Api.DTOs;
using TechStore.Api.Services;
using Microsoft.AspNetCore.RateLimiting;

namespace TechStore.Api.Controllers;

[ApiController]
[Route("api/orders")]
public class OrdersController : ControllerBase
{
    private readonly IOrderService _orderService;

    public OrdersController(IOrderService orderService)
    {
        _orderService = orderService;
    }

    [EnableRateLimiting("Orders")]
    [HttpPost]
    [Authorize]
    [ProducesResponseType(typeof(OrderResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> CreateOrder(
        [FromBody] CreateOrderRequestDto request,
        CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(userIdClaim, out var userId) ||
            userId == Guid.Empty)
        {
            return Unauthorized(
                new ErrorResponseDto("Μη έγκυρο αναγνωριστικό χρήστη."));
        }

        var (order, errorMessage) = await _orderService.CreateAsync(
            userId,
            request,
            cancellationToken);

        if (order is null)
        {
            return BadRequest(
                new ErrorResponseDto(
                    errorMessage ?? "Η δημιουργία της παραγγελίας απέτυχε."));
        }

        return StatusCode(StatusCodes.Status201Created, order);
    }

    [HttpGet("my")]
    [Authorize]
    [ProducesResponseType(typeof(List<OrderResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetMyOrders(
    CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(userIdClaim, out var userId) ||
            userId == Guid.Empty)
        {
            return Unauthorized(
                new ErrorResponseDto("Μη έγκυρο αναγνωριστικό χρήστη."));
        }

        var orders = await _orderService.GetMyOrdersAsync(
            userId,
            cancellationToken);

        return Ok(orders);
    }

    [HttpPut("{id:guid}/cancel")]
    [Authorize]
    [ProducesResponseType(typeof(OrderResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CancelOrder(
    Guid id,
    CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(userIdClaim, out var userId) ||
            userId == Guid.Empty)
        {
            return Unauthorized(
                new ErrorResponseDto("Μη έγκυρο αναγνωριστικό χρήστη."));
        }

        var (status, order) = await _orderService.CancelAsync(
            id,
            userId,
            cancellationToken);

        return status switch
        {
            OrderCancelStatus.Cancelled when order is not null =>
                Ok(order),

            OrderCancelStatus.NotFound =>
                NotFound(new ErrorResponseDto(
                    "Η παραγγελία δεν βρέθηκε.")),

            OrderCancelStatus.Forbidden =>
                StatusCode(StatusCodes.Status403Forbidden,
                    new ErrorResponseDto(
                        "Δεν έχετε δικαίωμα ακύρωσης αυτής της παραγγελίας.")),

            OrderCancelStatus.NotPending =>
                BadRequest(new ErrorResponseDto(
                    "Μόνο παραγγελίες σε κατάσταση Pending μπορούν να ακυρωθούν.")),

            OrderCancelStatus.StockRestoreFailed =>
                BadRequest(new ErrorResponseDto(
                    "Δεν ήταν δυνατή η επαναφορά του αποθέματος.")),

            _ => Problem("Παρουσιάστηκε απρόβλεπτο σφάλμα.")
        };
    }

    // GET /api/admin/orders
    [HttpGet("~/api/admin/orders")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(PaginatedResponse<AdminOrderDto>),
        StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponseDto),
        StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAdminOrders(
        [FromQuery] string? status = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
    {
        var (result, errorMessage) =
            await _orderService.GetAdminOrdersAsync(
                status,
                page,
                pageSize,
                cancellationToken);

        if (result is null)
        {
            return BadRequest(
                new ErrorResponseDto(
                    errorMessage ?? "Αποτυχία ανάκτησης παραγγελιών."));
        }

        return Ok(result);
    }

    // PUT /api/admin/orders/{id}/status
    [HttpPut("~/api/admin/orders/{id:guid}/status")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(AdminOrderDto),
        StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponseDto),
        StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ErrorResponseDto),
        StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateOrderStatus(
        Guid id,
        [FromBody] UpdateOrderStatusRequestDto request,
        CancellationToken cancellationToken)
    {
        var (result, order, errorMessage) =
            await _orderService.UpdateStatusAsync(
                id,
                request,
                cancellationToken);

        return result switch
        {
            OrderStatusUpdateResult.Updated when order is not null =>
                Ok(order),

            OrderStatusUpdateResult.NotFound =>
                NotFound(new ErrorResponseDto(
                    errorMessage ?? "Η παραγγελία δεν βρέθηκε.")),

            OrderStatusUpdateResult.Rejected =>
                BadRequest(new ErrorResponseDto(
                    errorMessage ?? "Η ενημέρωση της κατάστασης απέτυχε.")),

            _ => Problem("Παρουσιάστηκε απρόβλεπτο σφάλμα.")
        };
    }
}