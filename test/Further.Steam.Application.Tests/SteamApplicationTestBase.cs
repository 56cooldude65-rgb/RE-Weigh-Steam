using Volo.Abp.Modularity;

namespace Further.Steam;

public abstract class SteamApplicationTestBase<TStartupModule> : SteamTestBase<TStartupModule>
    where TStartupModule : IAbpModule
{

}
