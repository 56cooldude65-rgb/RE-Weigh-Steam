using System.Threading.Tasks;

namespace Further.Steam.Data;

public interface ISteamDbSchemaMigrator
{
    Task MigrateAsync();
}
