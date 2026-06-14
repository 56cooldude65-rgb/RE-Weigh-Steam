using Further.Steam.Localization;
using Volo.Abp.Application.Services;

namespace Further.Steam;

/* Inherit your application services from this class.
 */
public abstract class SteamAppService : ApplicationService
{
    protected SteamAppService()
    {
        LocalizationResource = typeof(SteamResource);
    }
}
