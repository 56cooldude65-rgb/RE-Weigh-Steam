using Riok.Mapperly.Abstractions;
using Further.Steam.Domain.Games;           // ← 補上 Game 的命名空間
using Further.Steam.Application.Contracts.Games;

namespace Further.Steam;

[Mapper]
public partial class SteamApplicationMappers   // ← 不要繼承任何東西
{
    // 部分方法：無主體、無存取修飾詞、無屬性
    public partial GameDto Map(Game source);
}