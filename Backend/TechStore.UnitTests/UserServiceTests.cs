using Microsoft.EntityFrameworkCore.Storage;
using Moq;
using TechStore.Api.Entities;
using TechStore.Api.Repositories;
using TechStore.Api.Services;
using Xunit;

namespace TechStore.UnitTests;

public class UserServiceTests
{
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Mock<IOrderService> _orderService = new();
    private readonly Mock<IOrderRepository> _orderRepository = new();
    private readonly Mock<IPiiEncryptionService> _encryption = new();
    private readonly Mock<IDbContextTransaction> _transaction = new();
    private readonly UserService _service;

    public UserServiceTests()
    {
        _service = new UserService(
            _userRepository.Object,
            _orderService.Object,
            _orderRepository.Object,
            _encryption.Object);

        _orderRepository
            .Setup(r => r.BeginTransactionAsync(
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(_transaction.Object);
    }

    [Fact]
    public async Task AnonymizeAsync_AdminUser_ReturnsAdminNotAllowed()
    {
        var userId = Guid.NewGuid();

        var admin = new User
        {
            Id = userId,
            Username = "test_admin",
            Email = "admin@example.com",
            PasswordHash = "test-password-hash",
            Role = UserRole.Admin,
            CreatedAt = DateTime.UtcNow
        };

        _userRepository
            .Setup(r => r.GetByIdAsync(
                userId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(admin);

        var result = await _service.AnonymizeAsync(
            userId,
            CancellationToken.None);

        Assert.Equal(
            UserAnonymizationResult.AdminNotAllowed,
            result);

        _userRepository.Verify(
            r => r.TryAnonymizeAsync(
                It.IsAny<Guid>(),
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        _orderRepository.Verify(
            r => r.GetForAnonymizationAsync(
                It.IsAny<Guid>(),
                It.IsAny<CancellationToken>()),
            Times.Never);

        _orderRepository.Verify(
            r => r.SaveOrderChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);

        _encryption.Verify(
            e => e.Encrypt(It.IsAny<string>()),
            Times.Never);

        _transaction.Verify(
            t => t.CommitAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }
}