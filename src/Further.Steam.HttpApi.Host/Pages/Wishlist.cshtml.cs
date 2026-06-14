using System.Collections.Generic;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.ShoppingCarts;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc.UI.RazorPages;
using Volo.Abp.Users;

namespace Further.Steam.Pages;

public class WishlistModel : AbpPageModel
{
    public int CartItemCount { get; set; }
    public bool IsAuthenticated { get; set; }
    public string UserName { get; set; }

    protected IShoppingCartAppService ShoppingCartAppService { get; }

    public WishlistModel(IShoppingCartAppService shoppingCartAppService)
    {
        ShoppingCartAppService = shoppingCartAppService;
    }

    public async Task OnGetAsync()
    {
        IsAuthenticated = CurrentUser.IsAuthenticated;
        UserName = CurrentUser.UserName ?? "";

        try
        {
            if (IsAuthenticated)
            {
                var cartItems = await ShoppingCartAppService.GetCartItemsAsync();
                CartItemCount = cartItems.Count;
            }
        }
        catch
        {
            CartItemCount = 0;
        }
    }
}
