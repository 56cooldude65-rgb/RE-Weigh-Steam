using Further.Steam.EntityFrameworkCore;
using Volo.Abp.Autofac;
using Volo.Abp.Modularity;

namespace Further.Steam.DbMigrator;

[DependsOn(
    typeof(AbpAutofacModule),
    typeof(SteamEntityFrameworkCoreModule),
    typeof(SteamApplicationContractsModule)
)]
public class SteamDbMigratorModule : AbpModule
{
}
