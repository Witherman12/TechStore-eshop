using TechStore.Api.DTOs;
using TechStore.Api.Repositories;

namespace TechStore.Api.Services;

public class BannerService : IBannerService
{
    private readonly IBannerRepository _bannerRepository;

    public BannerService(IBannerRepository bannerRepository)
    {
        _bannerRepository = bannerRepository;
    }

    public Task<List<AdBannerDto>> GetActiveAsync(
        CancellationToken cancellationToken)
    {
        return _bannerRepository.GetActiveAsync(cancellationToken);
    }
}