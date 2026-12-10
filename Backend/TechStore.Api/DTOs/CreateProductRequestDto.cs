using System.ComponentModel.DataAnnotations;

namespace TechStore.Api.DTOs;

public class CreateProductRequestDto : IValidatableObject
{
    [Required(ErrorMessage = "Το όνομα του προϊόντος είναι υποχρεωτικό.")]
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Description { get; set; }

    [Required(ErrorMessage = "Η τιμή είναι υποχρεωτική.")]
    [Range(typeof(decimal), "0.01", "99999999.99",
        ParseLimitsInInvariantCulture = true,
        ErrorMessage = "Η τιμή πρέπει να είναι από 0,01 έως 99.999.999,99.")]
    public decimal? Price { get; set; }

    [Required(ErrorMessage = "Το απόθεμα είναι υποχρεωτικό.")]
    [Range(0, int.MaxValue, ErrorMessage = "Το απόθεμα δεν μπορεί να είναι αρνητικό.")]
    public int? Stock { get; set; }

    [MaxLength(500)]
    public string? ImageUrl { get; set; }

    [Required(ErrorMessage = "Η κατηγορία είναι υποχρεωτική.")]
    public Guid? CategoryId { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (CategoryId == Guid.Empty)
        {
            yield return new ValidationResult(
                "Το αναγνωριστικό κατηγορίας δεν είναι έγκυρο.",
                new[] { nameof(CategoryId) });
        }

        if (!string.IsNullOrEmpty(ImageUrl) &&
            (!Uri.TryCreate(ImageUrl, UriKind.Absolute, out var uri) ||
             (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) ||
             string.IsNullOrEmpty(uri.Host)))
        {
            yield return new ValidationResult(
                "Το URL εικόνας πρέπει να είναι έγκυρη διεύθυνση HTTP ή HTTPS.",
                new[] { nameof(ImageUrl) });
        }
    }
}