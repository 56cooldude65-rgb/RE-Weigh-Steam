using Volo.Abp.Modularity;

namespace Further.Steam;

[DependsOn(
    typeof(SteamDomainModule),
    typeof(SteamTestBaseModule)
)]
public class SteamDomainTestModule : AbpModule
{

}
