using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography.X509Certificates;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.AspNetCore.Extensions.DependencyInjection;
using OpenIddict.Validation.AspNetCore;
using OpenIddict.Server.AspNetCore;
using Further.Steam.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Further.Steam.MultiTenancy;
using Further.Steam.HealthChecks;
using Microsoft.OpenApi;
using Volo.Abp;
using Volo.Abp.Studio;
using Volo.Abp.Account;
using Volo.Abp.Account.Web;
using Volo.Abp.AspNetCore.MultiTenancy;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Autofac;
using Volo.Abp.Localization;
using Volo.Abp.Modularity;
using Volo.Abp.UI.Navigation.Urls;
using Volo.Abp.VirtualFileSystem;
using Volo.Abp.AspNetCore.Mvc.UI.Bundling;
using Volo.Abp.AspNetCore.Mvc.UI.Theme.Shared;
using Volo.Abp.AspNetCore.Mvc.UI.Theme.LeptonXLite;
using Volo.Abp.AspNetCore.Mvc.UI.Theme.LeptonXLite.Bundling;
using Microsoft.AspNetCore.Hosting;
using Volo.Abp.AspNetCore.Serilog;
using Volo.Abp.Identity;
using Volo.Abp.OpenIddict;
using Volo.Abp.Swashbuckle;
using Volo.Abp.Studio.Client.AspNetCore;
using Volo.Abp.Security.Claims;
using Volo.Abp.AspNetCore.Mvc.AntiForgery;
using Microsoft.Extensions.Logging;
using Volo.Abp.Domain.Repositories;
using Further.Steam.Domain.Games;
using Further.Steam.Domain.Shared.Enums;

namespace Further.Steam;

[DependsOn(
    typeof(SteamHttpApiModule),
    typeof(AbpStudioClientAspNetCoreModule),
    typeof(AbpAspNetCoreMvcUiLeptonXLiteThemeModule),
    typeof(AbpAutofacModule),
    typeof(AbpAspNetCoreMultiTenancyModule),
    typeof(SteamApplicationModule),
    typeof(SteamEntityFrameworkCoreModule),
    typeof(AbpAccountWebOpenIddictModule),
    typeof(AbpSwashbuckleModule),
    typeof(AbpAspNetCoreSerilogModule)
    )]
public class SteamHttpApiHostModule : AbpModule
{
    public override void PreConfigureServices(ServiceConfigurationContext context)
    {
        var hostingEnvironment = context.Services.GetHostingEnvironment();
        var configuration = context.Services.GetConfiguration();

        PreConfigure<OpenIddictBuilder>(builder =>
        {
            builder.AddValidation(options =>
            {
                options.AddAudiences("Steam");
                options.UseLocalServer();
                options.UseAspNetCore();
            });
        });

        if (!hostingEnvironment.IsDevelopment())
        {
            PreConfigure<AbpOpenIddictAspNetCoreOptions>(options =>
            {
                options.AddDevelopmentEncryptionAndSigningCertificate = false;
            });

            PreConfigure<OpenIddictServerBuilder>(serverBuilder =>
            {
                serverBuilder.AddProductionEncryptionAndSigningCertificate("openiddict.pfx", configuration["AuthServer:CertificatePassPhrase"]!);
                serverBuilder.SetIssuer(new Uri(configuration["AuthServer:Authority"]!));
            });
        }
    }

    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();
        var hostingEnvironment = context.Services.GetHostingEnvironment();

        // ============================================
        // 全域停用 ABP 防偽 Token 自動驗證
        // ============================================
        // 我們的 API 端點由前端 AJAX 呼叫，不需要防偽 Token。
        // ABP 的 AbpAutoValidateAntiforgeryTokenAuthorizationFilter 會攔截
        // POST/PUT/DELETE 請求並要求 RequestVerificationToken header，
        // 但 AJAX 呼叫不會帶此 header，導致 400 Bad Request。
        // 設 AutoValidate = false 可停用此自動驗證。
        // ============================================
        Configure<AbpAntiForgeryOptions>(options =>
        {
            options.AutoValidate = false;
        });

        if (!configuration.GetValue<bool>("App:DisablePII"))
        {
            Microsoft.IdentityModel.Logging.IdentityModelEventSource.ShowPII = true;
            Microsoft.IdentityModel.Logging.IdentityModelEventSource.LogCompleteSecurityArtifact = true;
        }

        if (!configuration.GetValue<bool>("AuthServer:RequireHttpsMetadata"))
        {
            Configure<OpenIddictServerAspNetCoreOptions>(options =>
            {
                options.DisableTransportSecurityRequirement = true;
            });
            
            Configure<ForwardedHeadersOptions>(options =>
            {
                options.ForwardedHeaders = ForwardedHeaders.XForwardedProto;
                options.KnownIPNetworks.Clear();
                options.KnownProxies.Clear();
            });
        }

        if (hostingEnvironment.IsDevelopment())
        {
            context.Services.AddRazorPages()
                .AddRazorRuntimeCompilation();
        }

        ConfigureStudio(hostingEnvironment);
        ConfigureAuthentication(context);
        ConfigureUrls(configuration);
        ConfigureBundles(hostingEnvironment);
        ConfigureConventionalControllers();
        ConfigureHealthChecks(context);
        ConfigureSwagger(context, configuration);
        ConfigureVirtualFileSystem(context);
        ConfigureCors(context, configuration);
    }

    private void ConfigureStudio(IHostEnvironment hostingEnvironment)
    {
        if (hostingEnvironment.IsProduction())
        {
            Configure<AbpStudioClientOptions>(options =>
            {
                options.IsLinkEnabled = false;
            });
        }
    }

    private void ConfigureAuthentication(ServiceConfigurationContext context)
    {
        context.Services.ForwardIdentityAuthenticationForBearer(OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme);
        context.Services.Configure<AbpClaimsPrincipalFactoryOptions>(options =>
        {
            options.IsDynamicClaimsEnabled = true;
        });
    }

    private void ConfigureUrls(IConfiguration configuration)
    {
        Configure<AppUrlOptions>(options =>
        {
            options.Applications["MVC"].RootUrl = configuration["App:SelfUrl"];
            options.Applications["Angular"].RootUrl = configuration["App:AngularUrl"];
            options.Applications["Angular"].Urls[AccountUrlNames.PasswordReset] = "account/reset-password";
            options.RedirectAllowedUrls.AddRange(configuration["App:RedirectAllowedUrls"]?.Split(',') ?? Array.Empty<string>());
        });
    }

    private void ConfigureBundles(IHostEnvironment hostingEnvironment)
    {
        Configure<AbpBundlingOptions>(options =>
        {
            options.StyleBundles.Configure(
                LeptonXLiteThemeBundles.Styles.Global,
                bundle =>
                {
                    bundle.AddFiles("/global-styles.css");
                    bundle.AddFiles("/steam-store.css");
                }
            );

            options.ScriptBundles.Configure(
                LeptonXLiteThemeBundles.Scripts.Global,
                bundle =>
                {
                    bundle.AddFiles("/global-scripts.js");
                    bundle.AddFiles("/steam-store.js");
                    if (hostingEnvironment.IsDevelopment())
                    {
                        bundle.AddFiles("/dev-login-helper.js");
                    }
                }
            );
        });
    }


    private void ConfigureVirtualFileSystem(ServiceConfigurationContext context)
    {
        var hostingEnvironment = context.Services.GetHostingEnvironment();

        if (hostingEnvironment.IsDevelopment())
        {
            Configure<AbpVirtualFileSystemOptions>(options =>
            {
                options.FileSets.ReplaceEmbeddedByPhysical<SteamDomainSharedModule>(Path.Combine(hostingEnvironment.ContentRootPath, $"..{Path.DirectorySeparatorChar}Further.Steam.Domain.Shared"));
                options.FileSets.ReplaceEmbeddedByPhysical<SteamDomainModule>(Path.Combine(hostingEnvironment.ContentRootPath, $"..{Path.DirectorySeparatorChar}Further.Steam.Domain"));
                options.FileSets.ReplaceEmbeddedByPhysical<SteamApplicationContractsModule>(Path.Combine(hostingEnvironment.ContentRootPath, $"..{Path.DirectorySeparatorChar}Further.Steam.Application.Contracts"));
                options.FileSets.ReplaceEmbeddedByPhysical<SteamApplicationModule>(Path.Combine(hostingEnvironment.ContentRootPath, $"..{Path.DirectorySeparatorChar}Further.Steam.Application"));
            });
        }
    }

    private void ConfigureConventionalControllers()
    {
        // ============================================
        // 重要：不再使用 ABP Conventional Controller 自動產生 API！
        // ============================================
        // ABP 的 Conventional Controller 系統透過方法名稱前綴判斷 HTTP Method：
        //   Get* → GET, Create*/Post*/Insert* → POST, Update*/Put* → PUT, Delete*/Remove* → DELETE
        // 但是 "Add" 和 "Checkout" 不在 ABP 的辨識清單中，導致 405 Method Not Allowed。
        //
        // 解決方案：我們在 Further.Steam.HttpApi/Controllers/ 中建立了自訂 Controller，
        // 使用明確的 [HttpGet]、[HttpPost]、[HttpDelete]、[HttpPut] 屬性。
        // 因此不需要 ABP 自動產生 Conventional Controller。
        //
        // 如果未來需要使用 ABP Conventional Controller，請確保方法名稱使用
        // ABP 辨識的前綴（例如：PostAddToCartAsync 而非 AddToCartAsync）。
        // ============================================
        
        // 故意不註冊 SteamApplicationModule 的 Conventional Controller
        // options.ConventionalControllers.Create(typeof(SteamApplicationModule).Assembly);
    }

    private static void ConfigureSwagger(ServiceConfigurationContext context, IConfiguration configuration)
    {
        context.Services.AddAbpSwaggerGenWithOidc(
            configuration["AuthServer:Authority"]!,
            ["Steam"],
            [AbpSwaggerOidcFlows.AuthorizationCode],
            null,
            options =>
            {
                options.SwaggerDoc("v1", new OpenApiInfo { Title = "Steam API", Version = "v1" });
                options.DocInclusionPredicate((docName, description) => true);
                options.CustomSchemaIds(type => type.FullName);
            });
    }

    private void ConfigureCors(ServiceConfigurationContext context, IConfiguration configuration)
    {
        context.Services.AddCors(options =>
        {
            options.AddDefaultPolicy(builder =>
            {
                builder
                    .WithOrigins(
                        configuration["App:CorsOrigins"]?
                            .Split(",", StringSplitOptions.RemoveEmptyEntries)
                            .Select(o => o.Trim().RemovePostFix("/"))
                            .ToArray() ?? Array.Empty<string>()
                    )
                    .WithAbpExposedHeaders()
                    .SetIsOriginAllowedToAllowWildcardSubdomains()
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .AllowCredentials();
            });
        });
    }

    private void ConfigureHealthChecks(ServiceConfigurationContext context)
    {
        context.Services.AddSteamHealthChecks();
    }


    public override void OnApplicationInitialization(ApplicationInitializationContext context)
    {
        var app = context.GetApplicationBuilder();
        var env = context.GetEnvironment();

        app.UseForwardedHeaders();

        if (env.IsDevelopment())
        {
            app.UseDeveloperExceptionPage();
        }

        app.UseAbpRequestLocalization();

        if (!env.IsDevelopment())
        {
            app.UseErrorPage();
        }

        app.UseRouting();
        app.MapAbpStaticAssets();
        app.UseAbpStudioLink();
        app.UseAbpSecurityHeaders();
        app.UseCors();
        app.UseAuthentication();
        app.UseAbpOpenIddictValidation();

        if (MultiTenancyConsts.IsEnabled)
        {
            app.UseMultiTenancy();
        }

        app.UseUnitOfWork();
        app.UseDynamicClaims();
        app.UseAuthorization();

        app.UseSwagger();
        app.UseAbpSwaggerUI(options =>
        {
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "Steam API");

            var configuration = context.ServiceProvider.GetRequiredService<IConfiguration>();
            options.OAuthClientId(configuration["AuthServer:SwaggerClientId"]);
        });
        app.UseAuditing();
        app.UseAbpSerilogEnrichers();
        app.UseConfiguredEndpoints();

        // ─── Ensure database schema is up-to-date on startup ───────
        // 不使用 Database.Migrate()，因為 ABP 的 DI 容器可能導致它無法正確套用遷移。
        // 改用直接執行 SQL 陳述式，確保資料庫欄位一定會被新增。
        try
        {
            using (var scope = context.ServiceProvider.CreateScope())
            {
                var dbContext = scope.ServiceProvider
                    .GetRequiredService<Further.Steam.EntityFrameworkCore.SteamDbContext>();

                // 1. UserGames.Installed
                dbContext.Database.ExecuteSqlRaw(
                    @"IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'UserGames' AND COLUMN_NAME = 'Installed')
                      BEGIN ALTER TABLE UserGames ADD Installed BIT NOT NULL DEFAULT 0 END");

                // 2. Games.Developer
                dbContext.Database.ExecuteSqlRaw(
                    @"IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'Developer')
                      BEGIN ALTER TABLE Games ADD Developer NVARCHAR(256) NULL END");

                // 3. Games.Publisher
                dbContext.Database.ExecuteSqlRaw(
                    @"IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'Publisher')
                      BEGIN ALTER TABLE Games ADD Publisher NVARCHAR(256) NULL END");

                // 4. Games.DiscountPercentage
                dbContext.Database.ExecuteSqlRaw(
                    @"IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'DiscountPercentage')
                      BEGIN ALTER TABLE Games ADD DiscountPercentage DECIMAL(5,2) NOT NULL DEFAULT 0 END");

                // 5. WishlistItems table
                dbContext.Database.ExecuteSqlRaw(
                    @"IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'WishlistItems')
                      BEGIN CREATE TABLE WishlistItems (
                        Id UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
                        UserId UNIQUEIDENTIFIER NOT NULL,
                        GameId UNIQUEIDENTIFIER NOT NULL,
                        ExtraProperties NVARCHAR(MAX) NULL,
                        ConcurrencyStamp NVARCHAR(256) NULL,
                        CreationTime DATETIME2 NOT NULL,
                        CreatorId UNIQUEIDENTIFIER NULL,
                        LastModificationTime DATETIME2 NULL,
                        LastModifierId UNIQUEIDENTIFIER NULL,
                        IsDeleted BIT NOT NULL DEFAULT 0,
                        DeleterId UNIQUEIDENTIFIER NULL,
                        DeletionTime DATETIME2 NULL,
                        CONSTRAINT UQ_WishlistItems_User_Game UNIQUE(UserId, GameId)
                      ) END");

                // 5b. Add unique index if table exists but constraint doesn't
                try
                {
                    dbContext.Database.ExecuteSqlRaw(
                        @"IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_WishlistItems_User_Game' AND object_id = OBJECT_ID('WishlistItems'))
                          BEGIN ALTER TABLE WishlistItems ADD CONSTRAINT UQ_WishlistItems_User_Game UNIQUE(UserId, GameId) END");
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[SchemaUpdate] WishlistItems unique constraint warning: {ex.Message}");
                }

                // 6. 種子遊戲資料
                var gameRepository = scope.ServiceProvider.GetRequiredService<IRepository<Game, Guid>>();
                SeedGamesAsync(dbContext, gameRepository).GetAwaiter().GetResult();

                // 6. 更新遷移歷史紀錄，避免 Database.Migrate() 重複套用
                dbContext.Database.ExecuteSqlRaw(
                    @"IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE MigrationId = '20260612180000_AddGameStoreFields')
                      BEGIN INSERT INTO [__EFMigrationsHistory] (MigrationId, ProductVersion) VALUES ('20260612180000_AddGameStoreFields', '8.0.0') END");
                dbContext.Database.ExecuteSqlRaw(
                    @"IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE MigrationId = '20260613000000_AddInstalledFieldToUserGame')
                      BEGIN INSERT INTO [__EFMigrationsHistory] (MigrationId, ProductVersion) VALUES ('20260613000000_AddInstalledFieldToUserGame', '8.0.0') END");

                var logger = scope.ServiceProvider.GetRequiredService<Microsoft.Extensions.Logging.ILogger<SteamHttpApiHostModule>>();
                logger.LogInformation("Database schema update completed successfully on startup.");
            }
        }
        catch (Exception ex)
        {
            var logger = context.ServiceProvider.GetRequiredService<Microsoft.Extensions.Logging.ILogger<SteamHttpApiHostModule>>();
            logger.LogError(ex, "Database schema update failed on startup");
        }
    }

    /// <summary>
    /// 新增種子遊戲資料。先清除舊的無引用遊戲，再使用 ABP Repository 插入。
    /// </summary>
    private async Task SeedGamesAsync(Further.Steam.EntityFrameworkCore.SteamDbContext dbContext, IRepository<Game, Guid> gameRepository)
    {
        Console.WriteLine("[SeedGames] Starting game seeding...");

        // Step 1: 清除沒有用戶購買記錄的舊遊戲（及相關購物車項目）
        try
        {
            dbContext.Database.ExecuteSqlRaw(
                @"DELETE FROM ShoppingCartItems WHERE GameId IN (
                    SELECT Id FROM Games
                    WHERE IsDeleted = 0
                    AND Id NOT IN (SELECT GameId FROM UserGames WHERE IsDeleted = 0)
                )");
            Console.WriteLine("[SeedGames] Cleaned up orphaned cart items.");

            dbContext.Database.ExecuteSqlRaw(
                @"DELETE FROM Games
                  WHERE IsDeleted = 0
                  AND Id NOT IN (SELECT GameId FROM UserGames WHERE IsDeleted = 0)");
            Console.WriteLine("[SeedGames] Cleaned up unreferenced games.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[SeedGames] Cleanup warning: {ex.Message}");
        }

        // Step 2: 查詢現有遊戲名稱（避免重複插入）
        var existingGames = await gameRepository.GetListAsync();
        var existingNames = existingGames.Select(g => g.Name).ToHashSet();
        Console.WriteLine($"[SeedGames] Found {existingNames.Count} existing games in database.");

        // Step 3: 定義 16 款種子遊戲
        var games = new (string Name, string Description, decimal Price, string CoverImageUrl, GameType Type, string ReleaseDate, string Developer, string Publisher, decimal Discount)[]
        {
            ("魔法少女的魔女審判", "在這個魔法與審判交織的世界中，化身為魔法少女接受魔女審判的考驗。探索神秘的魔法學院，收集強大的法術，與敵對勢力展開激烈對決。每一個選擇都將決定你的命運與這個世界的未來。", 29.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/3101040/header.jpg", GameType.SinglePlayer, "2023-03-15", "Flavor Moe", "Flavor Moe", 25m),
            ("Team Fortress 2", "九種獨特的職業角色，無限的戰術組合！這款經典的團隊射擊遊戲以其獨特的美術風格和幽默感聞名。選擇你的職業，與隊友合作完成目標，體驗最純粹的多人射擊樂趣。免費遊玩！", 0m, "https://cdn.cloudflare.steamstatic.com/steam/apps/440/header.jpg", GameType.Multiplayer, "2007-10-10", "Valve", "Valve", 0m),
            ("PUBG: Battlegrounds", "大逃殺遊戲的先驅！100名玩家空降廣闘的戰場，搜刮武器與裝備，在不斷縮小的安全區中生存到最後。駕駛載具、策略性地形利用、精準射擊——成為最後的生存者！", 0m, "https://cdn.cloudflare.steamstatic.com/steam/apps/578080/header.jpg", GameType.Multiplayer, "2017-12-21", "PUBG Studios", "Krafton", 0m),
            ("Among Us", "在太空船中與船員們一起完成任務，但要小心——其中有冒名頂替者！冒名頂替者會暗中破壞和消滅船員。透過討論和投票找出冒名頂替者，或者作為冒名頂替者成功欺騙所有人！", 4.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/945360/header.jpg", GameType.Multiplayer, "2018-11-16", "Innersloth", "Innersloth", 0m),
            ("Undertale", "一名人類小孩跌入地下怪物世界。在這個充滿奇異角色的世界中，你可以選擇戰鬥，也可以選擇與怪物交朋友。每一個選擇都將影響故事的走向——沒有人必須死去。", 9.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/391540/header.jpg", GameType.SinglePlayer, "2015-09-15", "tobyfox", "tobyfox", 20m),
            ("黑神話：悟空", "踏上一段史詩般的旅程，化身為天命人，重走西遊之路。以中國神話為背景的動作冒險遊戲，挑戰傳說中的妖魔鬼怪，揭開隱藏的真相。精緻的戰鬥系統與令人驚嘆的視覺效果，帶來前所未有的遊戲體驗。", 59.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/2358720/header.jpg", GameType.SinglePlayer, "2024-08-20", "遊戲科學", "遊戲科學", 0m),
            ("Fortnite", "全球最受歡迎的大逃殺遊戲！與100名玩家一起空降，搜刮資源，建造防禦，成為最後存活的人。還有創造模式和各種限時活動等你來體驗。免費遊玩，隨時加入！", 0m, "https://cdn.cloudflare.steamstatic.com/steam/apps/227300/header.jpg", GameType.Multiplayer, "2017-07-25", "Epic Games", "Epic Games", 0m),
            ("Baldi's Basics Plus", "在這個看似教育實則恐怖的學校中逃脫！收集所有筆記本，同時躲避Baldi和他古怪的朋友們。隨機生成的關卡、新的角色和道具，讓每次遊玩都充滿驚喜與恐懼。", 9.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/1275890/header.jpg", GameType.SinglePlayer, "2020-10-21", "Basically Games", "Basically Games", 15m),
            ("Stardew Valley", "繼承了祖父的老舊農場，開始全新的鄉村生活。種植作物、飼養動物、與鎮上居民建立關係、探索神秘的洞穴。這款令人上癮的農場模擬RPG將讓你忘記時間。", 14.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/413150/header.jpg", GameType.Coop, "2016-02-26", "ConcernedApe", "ConcernedApe", 0m),
            ("Hollow Knight", "深入哈洛奈斯特這個古老而衰敗的王國，探索蜿蜒的洞穴、古老的城市和危險的廢墟。與扭曲的昆蟲和野獸戰鬥，結識奇特友善的蟲族，揭開這個王國深處的秘密。", 14.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/367520/header.jpg", GameType.SinglePlayer, "2017-02-24", "Team Cherry", "Team Cherry", 40m),
            ("Hades", "在這款屢獲殊榮的地下城冒險遊戲中，化身為冥界王子扎格列歐斯。挑戰希臘神話中的眾神與怪物，每一次逃脫都會變得更加強大。奧林帕斯眾神將賜予你祝福，助你突破冥界的重圍。", 24.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/1145360/header.jpg", GameType.SinglePlayer, "2020-09-17", "Supergiant Games", "Supergiant Games", 30m),
            ("Celeste", "幫助瑪德琳攀登塞萊斯特山，克服內心的恐懼與挑戰。一款關於攀登高山與戰勝自我的平台冒險遊戲，精準的操作手感與動人的故事將深深打動你。", 19.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/504230/header.jpg", GameType.SinglePlayer, "2018-01-25", "Maddy Makes Games", "Maddy Makes Games", 50m),
            ("Portal 2", "在光圈科學實驗室中利用傳送門槍解決越來越複雜的謎題。續作帶來全新的故事、角色和合作模式，與夥伴一起挑戰協力謎題。這是一款永恆的解謎經典。", 9.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg", GameType.Coop, "2011-04-19", "Valve", "Valve", 75m),
            ("Elden Ring", "由宮崎英高與喬治·R·R·馬丁聯手打造的大型動作RPG。在廣闊的交界地中探索，挑戰強大的半神Boss，收集各種武器與法術，書寫屬於你的黃金樹之路。開放世界的自由度與魂系挑戰的完美結合。", 59.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/header.jpg", GameType.SinglePlayer, "2022-02-25", "FromSoftware", "Bandai Namco", 20m),
            ("Minecraft", "在無限的方塊世界中自由探索、建造和生存！挖掘資源、合成工具、建造建築、抵禦怪物。無論是創造模式還是生存模式，這款全球最暢銷的遊戲都能帶來無限可能。與朋友一起探索這個充滿驚喜的世界！", 26.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/1672980/header.jpg", GameType.Multiplayer, "2011-11-18", "Mojang Studios", "Mojang Studios", 0m),
            ("電馭叛客2077", "在夜城這個充滿危險與機會的開放世界中，化身為都市傭兵V，追逐一個獨一無二的植入物，那是永生的關鍵。自訂角色外觀與技能，做出影響劇情走向的選擇，在這座城市的黑暗深處找到屬於自己的道路。", 59.99m, "https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/header.jpg", GameType.SinglePlayer, "2020-12-10", "CD Projekt RED", "CD Projekt", 0m),
        };

        int inserted = 0, skipped = 0, updated = 0;

        // Build a lookup for existing games by name
        var existingByName = existingGames.ToDictionary(g => g.Name);

        foreach (var g in games)
        {
            try
            {
                if (existingByName.ContainsKey(g.Name))
                {
                    // Update CoverImageUrl if it's wrong
                    var existing = existingByName[g.Name];
                    if (existing.CoverImageUrl != g.CoverImageUrl)
                    {
                        existing.CoverImageUrl = g.CoverImageUrl;
                        await gameRepository.UpdateAsync(existing);
                        updated++;
                        Console.WriteLine($"[SeedGames] Updated cover image for: {g.Name}");
                    }
                    else
                    {
                        skipped++;
                        Console.WriteLine($"[SeedGames] Skipped (exists): {g.Name}");
                    }
                    continue;
                }

                var game = new Game
                {
                    Name = g.Name,
                    Description = g.Description,
                    Price = g.Price,
                    CoverImageUrl = g.CoverImageUrl,
                    Type = g.Type,
                    ReleaseDate = DateTime.Parse(g.ReleaseDate),
                    Developer = g.Developer,
                    Publisher = g.Publisher,
                    DiscountPercentage = g.Discount
                };

                await gameRepository.InsertAsync(game, autoSave: true);
                inserted++;
                Console.WriteLine($"[SeedGames] Inserted: {g.Name}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[SeedGames] ERROR seeding '{g.Name}': {ex.Message}");
                skipped++;
            }
        }

        Console.WriteLine(
            $"[SeedGames] Completed: {inserted} inserted, {updated} updated, {skipped} skipped out of {games.Length} games.");
    }
}
