using Further.Steam.Samples;
using Xunit;

namespace Further.Steam.EntityFrameworkCore.Applications;

[Collection(SteamTestConsts.CollectionDefinitionName)]
public class EfCoreSampleAppServiceTests : SampleAppServiceTests<SteamEntityFrameworkCoreTestModule>
{

}
