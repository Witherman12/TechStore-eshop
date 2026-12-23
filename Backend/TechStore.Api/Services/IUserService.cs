using TechStore.Api.DTOs;

namespace TechStore.Api.Services;

public interface IUserService
{
    Task<UserDataExportDto?> ExportAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<UserAnonymizationResult> AnonymizeAsync(
        Guid userId,
        CancellationToken cancellationToken);
}