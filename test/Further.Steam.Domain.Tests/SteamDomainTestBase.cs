using Volo.Abp.Modularity;

namespace Further.Steam;

/* Inherit from this class for your domain layer tests. */
public abstract class SteamDomainTestBase<TStartupModule> : SteamTestBase<TStartupModule>
    where TStartupModule : IAbpModule
{

}
