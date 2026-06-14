using Microsoft.Extensions.Localization;
using Further.Steam.Localization;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Ui.Branding;

namespace Further.Steam;

[Dependency(ReplaceServices = true)]
public class SteamBrandingProvider : DefaultBrandingProvider
{
    private IStringLocalizer<SteamResource> _localizer;

    public SteamBrandingProvider(IStringLocalizer<SteamResource> localizer)
    {
        _localizer = localizer;
    }

    public override string AppName => _localizer["AppName"];
}
