using System.ComponentModel.DataAnnotations;

namespace TechStore.Api.DTOs;

public class OrderItemRequestDto
{
    [Required(ErrorMessage = "Το προϊόν είναι υποχρεωτικό.")]
    public Guid? ProductId { get; set; }

    [Range(1, int.MaxValue,
        ErrorMessage = "Η ποσότητα πρέπει να είναι τουλάχιστον 1.")]
    public int Quantity { get; set; }
}