using System;
using System.Linq;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.Games;
using Further.Steam.Application.Contracts.ShoppingCarts;
using Further.Steam.Application.Contracts.UserGames;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc.UI.RazorPages;
using Volo.Abp.Users;

namespace Further.Steam.Pages;

public class GameDetailModel : AbpPageModel
{
    [BindProperty(SupportsGet = true)]
    public Guid Id { get; set; }

    public GameDto Game { get; set; }
    public bool IsAuthenticated { get; set; }
    public string UserName { get; set; }
    public int CartItemCount { get; set; }
    public bool IsOwned { get; set; }
    public bool IsInCart { get; set; }

    protected IGameAppService GameAppService { get; }
    protected IShoppingCartAppService ShoppingCartAppService { get; }
    protected IUserGameAppService UserGameAppService { get; }

    public GameDetailModel(
        IGameAppService gameAppService,
        IShoppingCartAppService shoppingCartAppService,
        IUserGameAppService userGameAppService)
    {
        GameAppService = gameAppService;
        ShoppingCartAppService = shoppingCartAppService;
        UserGameAppService = userGameAppService;
    }

    public async Task<IActionResult> OnGetAsync()
    {
        IsAuthenticated = CurrentUser.IsAuthenticated;
        UserName = CurrentUser.UserName ?? "";

        try
        {
            Game = await GameAppService.GetAsync(Id);
        }
        catch
        {
            return RedirectToPage("/Index");
        }

        try
        {
            if (IsAuthenticated)
            {
                var cartItems = await ShoppingCartAppService.GetCartItemsAsync();
                CartItemCount = cartItems.Count;
                IsInCart = cartItems.Any(c => c.GameId == Id);
            }
        }
        catch
        {
            CartItemCount = 0;
            IsInCart = false;
        }

        try
        {
            if (IsAuthenticated)
            {
                var ownedGames = await UserGameAppService.GetOwnedGamesAsync();
                IsOwned = ownedGames.Any(g => g.GameId == Id);
            }
        }
        catch
        {
            IsOwned = false;
        }

        return Page();
    }
}
