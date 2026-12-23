using TechStore.Api.DTOs;
using TechStore.Api.Entities;
using TechStore.Api.Repositories;

namespace TechStore.Api.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly IOrderService _orderService;
    private readonly IOrderRepository _orderRepository;
    private readonly IPiiEncryptionService _piiEncryptionService;

    public UserService(
        IUserRepository userRepository,
        IOrderService orderService,
        IOrderRepository orderRepository,
        IPiiEncryptionService piiEncryptionService)
    {
        _userRepository = userRepository;
        _orderService = orderService;
        _orderRepository = orderRepository;
        _piiEncryptionService = piiEncryptionService;
    }

    public async Task<UserDataExportDto?> ExportAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(
            userId,
            cancellationToken);

        if (user is null ||
            user.PasswordHash == User.AnonymizedPasswordHash)
        {
            return null;
        }

        var orders = await _orderService.GetMyOrdersAsync(
            userId,
            cancellationToken);

        return new UserDataExportDto
        {
            Profile = new UserExportProfileDto
            {
                UserId = user.Id,
                Username = user.Username,
                Email = user.Email,
                Role = user.Role.ToString(),
                CreatedAt = DateTime.SpecifyKind(
                    user.CreatedAt, DateTimeKind.Utc)
            },
            Orders = orders,
            ExportedAt = DateTime.UtcNow
        };
    }

    public async Task<UserAnonymizationResult> AnonymizeAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        await using var transaction =
            await _orderRepository.BeginTransactionAsync(
                cancellationToken);

        var user = await _userRepository.GetByIdAsync(
            userId,
            cancellationToken);

        if (user is null ||
            user.PasswordHash == User.AnonymizedPasswordHash)
        {
            return UserAnonymizationResult.Inactive;
        }

        if (user.Role == UserRole.Admin)
        {
            return UserAnonymizationResult.AdminNotAllowed;
        }

        var shortId = Guid.NewGuid().ToString("N")[..16];

        var anonymousUsername = $"deleted_{shortId}";
        var anonymousEmail = $"deleted_{shortId}@anonymized.local";

        var anonymized = await _userRepository.TryAnonymizeAsync(
            userId,
            anonymousUsername,
            anonymousEmail,
            cancellationToken);

        if (!anonymized)
        {
            await transaction.RollbackAsync(cancellationToken);

            return UserAnonymizationResult.Inactive;
        }

        var orders = await _orderRepository.GetForAnonymizationAsync(
            userId,
            cancellationToken);

        foreach (var order in orders)
        {
            order.ShippingAddress =
                _piiEncryptionService.Encrypt("[ANONYMIZED]");

            order.Phone =
                _piiEncryptionService.Encrypt("[ANONYMIZED]");
        }

        await _orderRepository.SaveOrderChangesAsync(
            cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return UserAnonymizationResult.Anonymized;
    }
}