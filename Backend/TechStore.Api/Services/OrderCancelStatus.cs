namespace TechStore.Api.Services;

public enum OrderCancelStatus
{
    Cancelled,
    NotFound,
    Forbidden,
    NotPending,
    StockRestoreFailed
}