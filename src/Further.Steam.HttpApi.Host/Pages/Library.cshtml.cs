using System.Collections.Generic;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.ShoppingCarts;
using Further.Steam.Application.Contracts.UserGames;
using Volo.Abp.AspNetCore.Mvc.UI.RazorPages;
using Volo.Abp.Users;

namespace Further.Steam.Pages;

public class LibraryModel : AbpPageModel
{
    public List<UserGameDto> OwnedGames { get; set; } = new List<UserGameDto>();
    public bool IsAuthenticated { get; set; }
    public string UserName { get; set; }
    public int CartItemCount { get; set; }

    protected IUserGameAppService UserGameAppService { get; }
    protected IShoppingCartAppService ShoppingCartAppService { get; }

    public LibraryModel(
        IUserGameAppService userGameAppService,
        IShoppingCartAppService shoppingCartAppService)
    {
        UserGameAppService = userGameAppService;
        ShoppingCartAppService = shoppingCartAppService;
    }

    public async Task OnGetAsync()
    {
        IsAuthenticated = CurrentUser.IsAuthenticated;
        UserName = CurrentUser.UserName ?? "";

        // Library 頁面未登入時仍可進入，顯示登入提示
        try
        {
            if (IsAuthenticated)
            {
                OwnedGames = await UserGameAppService.GetOwnedGamesAsync();
            }
        }
        catch
        {
            OwnedGames = new List<UserGameDto>();
        }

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
