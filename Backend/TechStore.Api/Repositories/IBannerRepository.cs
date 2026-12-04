using TechStore.Api.DTOs;

namespace TechStore.Api.Repositories;

public interface IBannerRepository
{
    Task<List<AdBannerDto>> GetActiveAsync(CancellationToken cancellationToken);
}