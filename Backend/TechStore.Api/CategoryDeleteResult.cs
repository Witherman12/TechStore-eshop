namespace TechStore.Api;

public enum CategoryDeleteResult
{
    Deleted,
    NotFound,
    HasLinkedProducts
}