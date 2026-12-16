using System.ComponentModel.DataAnnotations;

namespace TechStore.Api.DTOs;

public class CreateOrderRequestDto
{
    [Required(ErrorMessage = "Η διεύθυνση αποστολής είναι υποχρεωτική.")]
    [MaxLength(500)]
    public string ShippingAddress { get; set; } = string.Empty;

    [Required(ErrorMessage = "Το τηλέφωνο είναι υποχρεωτικό.")]
    [Phone(ErrorMessage = "Μη έγκυρος αριθμός τηλεφώνου.")]
    [MaxLength(30)]
    public string Phone { get; set; } = string.Empty;

    public List<OrderItemRequestDto>? Items { get; set; }
}