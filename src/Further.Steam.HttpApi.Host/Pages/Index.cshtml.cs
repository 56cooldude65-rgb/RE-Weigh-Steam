using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.Games;
using Further.Steam.Application.Contracts.ShoppingCarts;
using Further.Steam.Application.Contracts.UserGames;
using Volo.Abp.AspNetCore.Mvc.UI.RazorPages;
using Volo.Abp.Users;

namespace Further.Steam.Pages;

public class IndexModel : AbpPageModel
{
    public List<GameDto> Games { get; set; } = new List<GameDto>();
    public int CartItemCount { get; set; }
    public bool IsAuthenticated { get; set; }
    public string UserName { get; set; }
    public HashSet<Guid> OwnedGameIds { get; set; } = new HashSet<Guid>();
    public HashSet<Guid> CartGameIds { get; set; } = new HashSet<Guid>();

    protected IGameAppService GameAppService { get; }
    protected IShoppingCartAppService ShoppingCartAppService { get; }
    protected IUserGameAppService UserGameAppService { get; }

    public IndexModel(
        IGameAppService gameAppService,
        IShoppingCartAppService shoppingCartAppService,
        IUserGameAppService userGameAppService)
    {
        GameAppService = gameAppService;
        ShoppingCartAppService = shoppingCartAppService;
        UserGameAppService = userGameAppService;
    }

    public async Task OnGetAsync()
    {
        IsAuthenticated = CurrentUser.IsAuthenticated;
        UserName = CurrentUser.UserName ?? "";

        try
        {
            Games = await GameAppService.GetListAsync();
        }
        catch
        {
            Games = new List<GameDto>();
        }

        try
        {
            if (IsAuthenticated)
            {
                var cartItems = await ShoppingCartAppService.GetCartItemsAsync();
                CartItemCount = cartItems.Count;
                CartGameIds = new HashSet<Guid>(cartItems.Select(c => c.GameId));
            }
        }
        catch
        {
            CartItemCount = 0;
            CartGameIds = new HashSet<Guid>();
        }

        try
        {
            if (IsAuthenticated)
            {
                var ownedGames = await UserGameAppService.GetOwnedGamesAsync();
                OwnedGameIds = new HashSet<Guid>(ownedGames.Select(g => g.GameId));
            }
        }
        catch
        {
            OwnedGameIds = new HashSet<Guid>();
        }
    }
}
