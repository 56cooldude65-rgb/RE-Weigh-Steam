using Volo.Abp.Modularity;

namespace Further.Steam;

[DependsOn(
    typeof(SteamApplicationModule),
    typeof(SteamDomainTestModule)
)]
public class SteamApplicationTestModule : AbpModule
{

}
