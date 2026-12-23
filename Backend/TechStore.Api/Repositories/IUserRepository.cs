using TechStore.Api.Entities;

namespace TechStore.Api.Repositories;

public interface IUserRepository
{
    Task<User?> GetByUsernameAsync(string username);
    Task<bool> ExistsByUsernameAsync(string username);
    Task<bool> ExistsByEmailAsync(string email);
    Task<User> CreateAsync(User user);
    Task<User?> GetByIdAsync(
      Guid userId,
      CancellationToken cancellationToken);
    Task<bool> IsActiveAsync(
      Guid userId,
      CancellationToken cancellationToken);
    Task<bool> TryAnonymizeAsync(
      Guid userId,
      string anonymousUsername,
      string anonymousEmail,
      CancellationToken cancellationToken);
}