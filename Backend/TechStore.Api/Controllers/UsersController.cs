using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TechStore.Api.DTOs;
using TechStore.Api.Services;

namespace TechStore.Api.Controllers;

[ApiController]
[Route("api/users")]
[Authorize]
public class UsersController : ControllerBase
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    [HttpGet("me/export")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(typeof(UserDataExportDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ExportMyData(
        CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(userIdClaim, out var userId) ||
            userId == Guid.Empty)
        {
            return Unauthorized(
                new ErrorResponseDto("Μη έγκυρο αναγνωριστικό χρήστη."));
        }

        var export = await _userService.ExportAsync(
            userId,
            cancellationToken);

        if (export is null)
        {
            return Unauthorized(
                new ErrorResponseDto("Ο χρήστης δεν βρέθηκε."));
        }

        return Ok(export);
    }

    [HttpDelete("me")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> DeleteMyAccount(
    CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(userIdClaim, out var userId) ||
            userId == Guid.Empty)
        {
            return Unauthorized(
                new ErrorResponseDto("Μη έγκυρο αναγνωριστικό χρήστη."));
        }

        var result = await _userService.AnonymizeAsync(
            userId,
            cancellationToken);

        return result switch
        {
            UserAnonymizationResult.Anonymized =>
                NoContent(),

            UserAnonymizationResult.AdminNotAllowed =>
                BadRequest(new ErrorResponseDto(
                    "Δεν επιτρέπεται η διαγραφή λογαριασμού Admin.")),

            UserAnonymizationResult.Inactive =>
                Unauthorized(new ErrorResponseDto(
                    "Ο λογαριασμός δεν είναι ενεργός.")),

            _ => Problem("Παρουσιάστηκε απρόβλεπτο σφάλμα.")
        };
    }
}