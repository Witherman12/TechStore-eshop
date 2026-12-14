using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TechStore.Api.DTOs;
using TechStore.Api.Services;

namespace TechStore.Api.Controllers;

[ApiController]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly IProductService _productService;

    public ProductsController(IProductService productService)
    {
        _productService = productService;
    }

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(PaginatedResponse<ProductDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PaginatedResponse<ProductDto>>> GetProducts(
        [FromQuery] ProductQueryDto query,
        CancellationToken cancellationToken)
    {
        var result = await _productService.GetPageAsync(query, cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ProductDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProductDto>> GetProductById(
    Guid id,
    CancellationToken cancellationToken)
    {
        var product = await _productService.GetByIdAsync(id, cancellationToken);

        if (product is null)
        {
            return NotFound(new ErrorResponseDto("Το προϊόν δεν βρέθηκε."));
        }

        return Ok(product);
    }

    [HttpGet("~/api/admin/products")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(List<AdminProductDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<List<AdminProductDto>>> GetAdminProducts(
    [FromQuery] string? search,
    [FromQuery] bool includeDeleted = false,
    CancellationToken cancellationToken = default)
    {
        var products = await _productService.GetAdminProductsAsync(
            search, includeDeleted, cancellationToken);

        return Ok(products);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(AdminProductDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<AdminProductDto>> CreateProduct(
    [FromBody] CreateProductRequestDto request,
    CancellationToken cancellationToken)
    {
        var created = await _productService.CreateAsync(request, cancellationToken);

        if (created is null)
        {
            ModelState.AddModelError(
                nameof(request.CategoryId),
                "Η επιλεγμένη κατηγορία δεν υπάρχει.");

            return ValidationProblem(ModelState);
        }

        return CreatedAtAction(
            nameof(GetProductById),
            new { id = created.Id },
            created);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(AdminProductDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AdminProductDto>> UpdateProduct(
    Guid id,
    [FromBody] UpdateProductRequestDto request,
    CancellationToken cancellationToken)
    {
        (ProductUpdateStatus Status, AdminProductDto? Product) result;

        try
        {
            result = await _productService.UpdateAsync(id, request, cancellationToken);
        }
        catch (KeyNotFoundException)
        {
            result = (ProductUpdateStatus.ProductNotFound, null);
        }

        switch (result.Status)
        {
            case ProductUpdateStatus.Updated:
                return Ok(result.Product);

            case ProductUpdateStatus.ProductNotFound:
                return NotFound(new ErrorResponseDto("Το προϊόν δεν βρέθηκε."));

            case ProductUpdateStatus.CategoryNotFound:
                ModelState.AddModelError(
                    nameof(request.CategoryId),
                    "Η επιλεγμένη κατηγορία δεν υπάρχει.");

                return ValidationProblem(ModelState);

            default:
                throw new InvalidOperationException("Μη αναμενόμενο αποτέλεσμα ενημέρωσης.");
        }
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SoftDeleteProduct(
    Guid id,
    CancellationToken cancellationToken)
    {
        try
        {
            await _productService.SoftDeleteAsync(id, cancellationToken);

            return NoContent();
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new ErrorResponseDto("Το προϊόν δεν βρέθηκε."));
        }
    }

    [HttpPatch("{id:guid}/restore")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(AdminProductDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ErrorResponseDto), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AdminProductDto>> RestoreProduct(
        Guid id,
        CancellationToken cancellationToken)
    {
        try
        {
            var restored = await _productService.RestoreAsync(
                id, cancellationToken);

            return Ok(restored);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new ErrorResponseDto("Το προϊόν δεν βρέθηκε."));
        }
    }
}