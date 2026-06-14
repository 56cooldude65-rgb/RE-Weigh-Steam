using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Services;

namespace Further.Steam.Application.Contracts.ShoppingCarts
{
    public interface IShoppingCartAppService : IApplicationService
    {
        Task<List<ShoppingCartItemDto>> GetCartItemsAsync();
        Task AddToCartAsync(Guid gameId);
        Task RemoveFromCartAsync(Guid cartItemId);
        Task CheckoutAsync(); // 結帳：清空購物車並建立使用者遊戲庫記錄
    }
}
