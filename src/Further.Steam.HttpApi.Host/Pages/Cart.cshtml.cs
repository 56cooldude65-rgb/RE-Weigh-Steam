using Further.Steam.Application.Contracts.ShoppingCarts;
using Microsoft.AspNetCore.Mvc;
using System.Collections.Generic;
using System.Net;
using System.Threading.Tasks;
using Volo.Abp.AspNetCore.Mvc.UI.RazorPages;
using Volo.Abp.Users;

namespace Further.Steam.Pages;

public class CartModel : AbpPageModel
{
    public List<ShoppingCartItemDto> CartItems { get; set; } = new List<ShoppingCartItemDto>();
    public bool IsAuthenticated { get; set; }
    public string UserName { get; set; }
    public int CartItemCount { get; set; }

    protected IShoppingCartAppService ShoppingCartAppService { get; }

    public CartModel(IShoppingCartAppService shoppingCartAppService)
    {
        ShoppingCartAppService = shoppingCartAppService;
    }

    public async Task<IActionResult> OnGetAsync()
    {
        IsAuthenticated = CurrentUser.IsAuthenticated;
        UserName = CurrentUser.UserName ?? "";

        // 未登入時直接導向登入頁面
        if (!IsAuthenticated)
        {
            return Redirect($"/Account/Login?ReturnUrl={WebUtility.UrlEncode(Request.Path + Request.QueryString)}");

        }

        try
        {
            CartItems = await ShoppingCartAppService.GetCartItemsAsync();
            CartItemCount = CartItems.Count;
        }
        catch
        {
            CartItems = new List<ShoppingCartItemDto>();
            CartItemCount = 0;
        }

        return Page();
    }
}
