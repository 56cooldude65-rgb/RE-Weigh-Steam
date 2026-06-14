using Further.Steam.Samples;
using Xunit;

namespace Further.Steam.EntityFrameworkCore.Domains;

[Collection(SteamTestConsts.CollectionDefinitionName)]
public class EfCoreSampleDomainTests : SampleDomainTests<SteamEntityFrameworkCoreTestModule>
{

}
