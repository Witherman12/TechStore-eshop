using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TechStore.Api.DTOs;
using TechStore.Api.Services;

namespace TechStore.Api.Controllers;

[ApiController]
[Route("api/banners")]
public class BannersController : ControllerBase
{
    private readonly IBannerService _bannerService;

    public BannersController(IBannerService bannerService)
    {
        _bannerService = bannerService;
    }

    [HttpGet("active")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(List<AdBannerDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<AdBannerDto>>> GetActive(
        CancellationToken cancellationToken)
    {
        var banners = await _bannerService.GetActiveAsync(cancellationToken);
        return Ok(banners);
    }
}