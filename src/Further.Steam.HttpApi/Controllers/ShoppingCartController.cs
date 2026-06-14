using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.ShoppingCarts;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Further.Steam.Controllers;

/// <summary>
/// Custom API controller for Shopping Cart operations.
/// Replaces ABP's auto-generated conventional controller to fix HTTP 405 errors.
/// ABP does NOT recognize "Add" as a POST prefix, causing AddToCartAsync to get
/// the wrong HTTP method. This controller explicitly declares all HTTP methods.
/// </summary>
[Route("api/app/shopping-cart")]
[IgnoreAntiforgeryToken] // API 端點不需要 Anti-forgery Token（AJAX 呼叫）
public class ShoppingCartController : SteamController
{
    private readonly IShoppingCartAppService _shoppingCartAppService;

    public ShoppingCartController(IShoppingCartAppService shoppingCartAppService)
    {
        _shoppingCartAppService = shoppingCartAppService;
    }

    [HttpGet("cart-items")]
    public async Task<List<ShoppingCartItemDto>> GetCartItemsAsync()
    {
        return await _shoppingCartAppService.GetCartItemsAsync();
    }

    [HttpPost("add-to-cart")]
    public async Task AddToCartAsync([FromQuery] Guid gameId)
    {
        await _shoppingCartAppService.AddToCartAsync(gameId);
    }

    [HttpDelete("remove-from-cart")]
    public async Task RemoveFromCartAsync([FromQuery] Guid cartItemId)
    {
        await _shoppingCartAppService.RemoveFromCartAsync(cartItemId);
    }

    [HttpPost("checkout")]
    public async Task CheckoutAsync()
    {
        await _shoppingCartAppService.CheckoutAsync();
    }
}
