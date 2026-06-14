using Xunit;

namespace Further.Steam.EntityFrameworkCore;

[CollectionDefinition(SteamTestConsts.CollectionDefinitionName)]
public class SteamEntityFrameworkCoreCollection : ICollectionFixture<SteamEntityFrameworkCoreFixture>
{

}
