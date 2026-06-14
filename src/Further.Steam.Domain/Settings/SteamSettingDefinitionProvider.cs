using Volo.Abp.Settings;

namespace Further.Steam.Settings;

public class SteamSettingDefinitionProvider : SettingDefinitionProvider
{
    public override void Define(ISettingDefinitionContext context)
    {
        //Define your own settings here. Example:
        //context.Add(new SettingDefinition(SteamSettings.MySetting1));
    }
}
