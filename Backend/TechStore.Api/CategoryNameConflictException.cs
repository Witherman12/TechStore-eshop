namespace TechStore.Api;

public sealed class CategoryNameConflictException : Exception
{
    public CategoryNameConflictException(Exception innerException)
        : base("Υπάρχει ήδη κατηγορία με αυτό το όνομα.", innerException)
    {
    }
}