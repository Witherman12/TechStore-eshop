using TechStore.Api.DTOs;
using TechStore.Api.Entities;
using TechStore.Api.Repositories;

namespace TechStore.Api.Services;

public class OrderService : IOrderService
{
    private readonly IOrderRepository _orderRepository;
    private readonly IPiiEncryptionService _piiEncryptionService;

    public OrderService(
        IOrderRepository orderRepository,
        IPiiEncryptionService piiEncryptionService)
    {
        _orderRepository = orderRepository;
        _piiEncryptionService = piiEncryptionService;
    }

    public async Task<(OrderResponseDto? Order, string? ErrorMessage)> CreateAsync(
        Guid userId,
        CreateOrderRequestDto request,
        CancellationToken cancellationToken)
    {
        if (request.Items is null || request.Items.Count == 0)
        {
            return (null, "Το καλάθι είναι κενό.");
        }

        // Ομαδοποίηση ποσοτήτων και ταξινόμηση προϊόντων
        var quantities = new SortedDictionary<Guid, int>();

        foreach (var item in request.Items)
        {
            if (item is null ||
                item.ProductId is not Guid productId ||
                productId == Guid.Empty)
            {
                return (null, "Μη έγκυρο προϊόν.");
            }

            if (item.Quantity <= 0)
            {
                return (null, "Η ποσότητα πρέπει να είναι θετική.");
            }

            quantities.TryGetValue(productId, out var currentQuantity);

            if (item.Quantity > int.MaxValue - currentQuantity)
            {
                return (null, "Η συνολική ποσότητα είναι υπερβολικά μεγάλη.");
            }

            quantities[productId] = currentQuantity + item.Quantity;
        }

        await using var transaction =
            await _orderRepository.BeginTransactionAsync(cancellationToken);

        var order = new Order
        {
            UserId = userId,
            Status = OrderStatus.Pending,
            TotalAmount = 0m,
            CreatedAt = DateTime.UtcNow,
            ShippingAddress = _piiEncryptionService.Encrypt(
                request.ShippingAddress.Trim()),
            Phone = _piiEncryptionService.Encrypt(
                request.Phone.Trim())
        };

        foreach (var (productId, quantity) in quantities)
        {
            // Ατομική αφαίρεση αποθέματος
            var deducted = await _orderRepository.TryDeductStockAsync(
                productId,
                quantity,
                cancellationToken);

            var product = await _orderRepository.GetActiveProductAsync(
                productId,
                cancellationToken);

            if (product is null)
            {
                await transaction.RollbackAsync(cancellationToken);

                return (null, "Το προϊόν δεν υπάρχει ή έχει διαγραφεί.");
            }

            if (!deducted)
            {
                await transaction.RollbackAsync(cancellationToken);

                return (null,
                    $"Ανεπαρκές απόθεμα για το προϊόν {product.Name}.");
            }

            // Αποθήκευση της τιμής από τη βάση
            var orderItem = new OrderItem
            {
                OrderId = order.Id,
                ProductId = product.Id,
                ProductName = product.Name,
                UnitPrice = product.Price,
                Quantity = quantity
            };

            order.Items.Add(orderItem);

            order.TotalAmount += product.Price * quantity;

            if (order.TotalAmount > 999_999_999_999_999_999.99m)
            {
                await transaction.RollbackAsync(cancellationToken);

                return (null, "Το συνολικό ποσό υπερβαίνει το επιτρεπτό όριο.");
            }
        }

        await _orderRepository.SaveOrderAsync(order, cancellationToken);

        var response = ToResponseDto(order);

        await transaction.CommitAsync(cancellationToken);

        return (response, null);
    }

    public async Task<List<OrderResponseDto>> GetMyOrdersAsync(
    Guid userId,
    CancellationToken cancellationToken)
    {
        var orders = await _orderRepository.GetByUserIdAsync(
            userId,
            cancellationToken);

        return orders.Select(ToResponseDto).ToList();
    }

    private OrderResponseDto ToResponseDto(Order order)
    {
        return new OrderResponseDto
        {
            Id = order.Id,
            Status = order.Status.ToString(),
            TotalAmount = order.TotalAmount,
            ShippingAddress = _piiEncryptionService.Decrypt(
                order.ShippingAddress),
            Phone = _piiEncryptionService.Decrypt(order.Phone),
            CreatedAt = DateTime.SpecifyKind(
                order.CreatedAt, DateTimeKind.Utc),
            Items = order.Items.Select(item => new OrderItemResponseDto
            {
                ProductId = item.ProductId,
                ProductName = item.ProductName,
                UnitPrice = item.UnitPrice,
                Quantity = item.Quantity
            }).ToList()
        };
    }

    public async Task<(OrderCancelStatus Status, OrderResponseDto? Order)> CancelAsync(
    Guid orderId,
    Guid userId,
    CancellationToken cancellationToken)
    {
        await using var transaction =
            await _orderRepository.BeginTransactionAsync(cancellationToken);

        var order = await _orderRepository.GetByIdWithItemsAsync(
            orderId,
            cancellationToken);

        if (order is null)
        {
            return (OrderCancelStatus.NotFound, null);
        }

        if (order.UserId != userId)
        {
            return (OrderCancelStatus.Forbidden, null);
        }

        if (order.Status != OrderStatus.Pending)
        {
            return (OrderCancelStatus.NotPending, null);
        }

        var cancelled = await _orderRepository.TryCancelAsync(
            orderId,
            userId,
            cancellationToken);

        if (!cancelled)
        {
            await transaction.RollbackAsync(cancellationToken);

            return (OrderCancelStatus.NotPending, null);
        }

        foreach (var item in order.Items.OrderBy(i => i.ProductId))
        {
            var restored = await _orderRepository.TryRestoreStockAsync(
                item.ProductId,
                item.Quantity,
                cancellationToken);

            if (!restored)
            {
                await transaction.RollbackAsync(cancellationToken);

                return (OrderCancelStatus.StockRestoreFailed, null);
            }
        }

        order.Status = OrderStatus.Cancelled;

        var response = ToResponseDto(order);

        await transaction.CommitAsync(cancellationToken);

        return (OrderCancelStatus.Cancelled, response);
    }

    // Έλεγχος επιτρεπόμενων μεταβάσεων κατάστασης
    private static bool IsValidTransition(
        OrderStatus currentStatus,
        OrderStatus newStatus)
    {
        return currentStatus switch
        {
            OrderStatus.Pending =>
                newStatus is OrderStatus.Processing
                    or OrderStatus.Cancelled,

            OrderStatus.Processing =>
                newStatus is OrderStatus.Shipped
                    or OrderStatus.Cancelled,

            OrderStatus.Shipped =>
                newStatus == OrderStatus.Delivered,

            _ => false
        };
    }

    // Μετατροπή του status από string σε OrderStatus
    private static bool TryParseOrderStatus(
        string? value,
        out OrderStatus status)
    {
        var text = value?.Trim();

        foreach (var candidate in Enum.GetValues<OrderStatus>())
        {
            if (string.Equals(
                candidate.ToString(),
                text,
                StringComparison.OrdinalIgnoreCase))
            {
                status = candidate;
                return true;
            }
        }

        status = default;
        return false;
    }

    private AdminOrderDto ToAdminOrderDto(Order order)
    {
        var dto = ToResponseDto(order);

        return new AdminOrderDto
        {
            Id = dto.Id,
            Username = order.User.Username,
            Email = order.User.Email,
            Status = dto.Status,
            TotalAmount = dto.TotalAmount,
            ShippingAddress = dto.ShippingAddress,
            Phone = dto.Phone,
            CreatedAt = dto.CreatedAt,
            Items = dto.Items
        };
    }

    public async Task<(PaginatedResponse<AdminOrderDto>? Result,
    string? ErrorMessage)> GetAdminOrdersAsync(
        string? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        if (page < 1)
        {
            return (null,
                "Ο αριθμός σελίδας πρέπει να είναι τουλάχιστον 1.");
        }

        if (pageSize < 1 || pageSize > 100)
        {
            return (null,
                "Το μέγεθος σελίδας πρέπει να είναι από 1 έως 100.");
        }

        OrderStatus? statusFilter = null;

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!TryParseOrderStatus(status, out var parsedStatus))
            {
                return (null,
                    "Μη έγκυρη κατάσταση παραγγελίας.");
            }

            statusFilter = parsedStatus;
        }

        var (orders, totalCount) =
            await _orderRepository.GetAdminPageAsync(
                statusFilter,
                page,
                pageSize,
                cancellationToken);

        var result = new PaginatedResponse<AdminOrderDto>
        {
            Items = orders.Select(ToAdminOrderDto).ToList(),
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize
        };

        return (result, null);
    }

    public async Task<(OrderStatusUpdateResult Result,
    AdminOrderDto? Order,
    string? ErrorMessage)> UpdateStatusAsync(
        Guid orderId,
        UpdateOrderStatusRequestDto request,
        CancellationToken cancellationToken)
    {
        // Έλεγχος εγκυρότητας της νέας κατάστασης
        if (!TryParseOrderStatus(request.Status, out var newStatus))
        {
            return (
                OrderStatusUpdateResult.Rejected,
                null,
                "Μη έγκυρη κατάσταση παραγγελίας.");
        }

        await using var transaction =
            await _orderRepository.BeginTransactionAsync(
                cancellationToken);

        var order = await _orderRepository.GetAdminByIdAsync(
            orderId,
            cancellationToken);

        // Έλεγχος ύπαρξης παραγγελίας
        if (order is null)
        {
            await transaction.RollbackAsync(cancellationToken);

            return (
                OrderStatusUpdateResult.NotFound,
                null,
                "Η παραγγελία δεν βρέθηκε.");
        }

        // Έλεγχος επιτρεπόμενης μετάβασης
        if (!IsValidTransition(order.Status, newStatus))
        {
            await transaction.RollbackAsync(cancellationToken);

            return (
                OrderStatusUpdateResult.Rejected,
                null,
                $"Δεν επιτρέπεται η μετάβαση από {order.Status} σε {newStatus}.");
        }

        // Ατομική ενημέρωση της κατάστασης
        var updated = await _orderRepository.TryUpdateStatusAsync(
            orderId,
            order.Status,
            newStatus,
            cancellationToken);

        if (!updated)
        {
            await transaction.RollbackAsync(cancellationToken);

            return (
                OrderStatusUpdateResult.Rejected,
                null,
                "Η κατάσταση της παραγγελίας άλλαξε. Ανανεώστε και δοκιμάστε ξανά.");
        }

        // Επαναφορά αποθέματος σε περίπτωση ακύρωσης
        if (newStatus == OrderStatus.Cancelled)
        {
            foreach (var item in order.Items.OrderBy(i => i.ProductId))
            {
                var restored =
                    await _orderRepository.TryRestoreStockAsync(
                        item.ProductId,
                        item.Quantity,
                        cancellationToken);

                if (!restored)
                {
                    await transaction.RollbackAsync(cancellationToken);

                    return (
                        OrderStatusUpdateResult.Rejected,
                        null,
                        "Δεν ήταν δυνατή η επαναφορά του αποθέματος.");
                }
            }
        }

        order.Status = newStatus;

        var response = ToAdminOrderDto(order);

        await transaction.CommitAsync(cancellationToken);

        return (
            OrderStatusUpdateResult.Updated,
            response,
            null);
    }
}