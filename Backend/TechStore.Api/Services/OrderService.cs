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

        var response = new OrderResponseDto
        {
            Id = order.Id,
            Status = order.Status.ToString(),
            TotalAmount = order.TotalAmount,
            ShippingAddress = _piiEncryptionService.Decrypt(
                order.ShippingAddress),
            Phone = _piiEncryptionService.Decrypt(order.Phone),
            CreatedAt = order.CreatedAt,
            Items = order.Items.Select(item => new OrderItemResponseDto
            {
                ProductId = item.ProductId,
                ProductName = item.ProductName,
                UnitPrice = item.UnitPrice,
                Quantity = item.Quantity
            }).ToList()
        };

        await transaction.CommitAsync(cancellationToken);

        return (response, null);
    }
}