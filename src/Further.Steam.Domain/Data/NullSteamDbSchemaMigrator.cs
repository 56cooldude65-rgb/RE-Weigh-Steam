using System.Threading.Tasks;
using Volo.Abp.DependencyInjection;

namespace Further.Steam.Data;

/* This is used if database provider does't define
 * ISteamDbSchemaMigrator implementation.
 */
public class NullSteamDbSchemaMigrator : ISteamDbSchemaMigrator, ITransientDependency
{
    public Task MigrateAsync()
    {
        return Task.CompletedTask;
    }
}
