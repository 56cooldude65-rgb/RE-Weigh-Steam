using System;
using System.IO;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;

namespace Further.Steam.EntityFrameworkCore;

/* This class is needed for EF Core console commands
 * (like Add-Migration and Update-Database commands) */
public class SteamDbContextFactory : IDesignTimeDbContextFactory<SteamDbContext>
{
    public SteamDbContext CreateDbContext(string[] args)
    {
        var configuration = BuildConfiguration();
        
        SteamEfCoreEntityExtensionMappings.Configure();

        var builder = new DbContextOptionsBuilder<SteamDbContext>()
            .UseSqlServer(configuration.GetConnectionString("Default"));
        
        return new SteamDbContext(builder.Options);
    }

    private static IConfigurationRoot BuildConfiguration()
    {
        var builder = new ConfigurationBuilder()
            .SetBasePath(Path.Combine(Directory.GetCurrentDirectory(), "../Further.Steam.DbMigrator/"))
            .AddJsonFile("appsettings.json", optional: false)
            .AddEnvironmentVariables();

        return builder.Build();
    }
}
