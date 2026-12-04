using Microsoft.EntityFrameworkCore;
using TechStore.Api.Data;
using TechStore.Api.DTOs;

namespace TechStore.Api.Repositories;

public class BannerRepository : IBannerRepository
{
    private readonly AppDbContext _context;

    public BannerRepository(AppDbContext context)
    {
        _context = context;
    }

    public Task<List<AdBannerDto>> GetActiveAsync(
        CancellationToken cancellationToken)
    {
        return _context.AdBanners
            .AsNoTracking()
            .Where(banner => banner.IsActive)
            .Select(banner => new AdBannerDto
            {
                Id = banner.Id,
                Title = banner.Title,
                ImageUrl = banner.ImageUrl,
                TargetUrl = banner.TargetUrl,
                SlotPosition = banner.SlotPosition
            })
            .ToListAsync(cancellationToken);
    }
}