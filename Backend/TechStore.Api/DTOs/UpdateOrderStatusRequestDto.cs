using System.ComponentModel.DataAnnotations;

namespace TechStore.Api.DTOs;

public class UpdateOrderStatusRequestDto
{
    [Required(ErrorMessage = "Η κατάσταση της παραγγελίας είναι υποχρεωτική.")]
    public string Status { get; set; } = string.Empty;
}