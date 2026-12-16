using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TechStore.Api.DTOs;
using TechStore.Api.Services;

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
}