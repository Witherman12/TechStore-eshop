using TechStore.Api.DTOs;

namespace TechStore.Api.Services;

public interface IBannerService
{
    Task<List<AdBannerDto>> GetActiveAsync(CancellationToken cancellationToken);
}