using Further.Steam.Localization;
using Volo.Abp.AspNetCore.Mvc;

namespace Further.Steam.Controllers;

/* Inherit your controllers from this class.
 */
public abstract class SteamController : AbpControllerBase
{
    protected SteamController()
    {
        LocalizationResource = typeof(SteamResource);
    }
}
