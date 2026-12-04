namespace TechStore.IntegrationTests;

[CollectionDefinition(nameof(TechStoreApiCollection))]
public class TechStoreApiCollection
    : ICollectionFixture<TechStoreWebApplicationFactory>
{
}