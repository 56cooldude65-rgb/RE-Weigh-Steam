using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.Wishlists;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Further.Steam.Controllers;

/// <summary>
/// Custom API controller for Wishlist operations.
/// </summary>
[Route("api/app/wishlist")]
[IgnoreAntiforgeryToken]
public class WishlistController : SteamController
{
    private readonly IWishlistAppService _wishlistAppService;

    public WishlistController(IWishlistAppService wishlistAppService)
    {
        _wishlistAppService = wishlistAppService;
    }

    [HttpGet("items")]
    public async Task<List<WishlistDto>> GetWishlistAsync()
    {
        return await _wishlistAppService.GetWishlistAsync();
    }

    [HttpPost("toggle")]
    public async Task ToggleAsync([FromQuery] Guid gameId)
    {
        await _wishlistAppService.ToggleAsync(gameId);
    }

    [HttpGet("is-wishlisted")]
    public async Task<bool> IsWishlistedAsync([FromQuery] Guid gameId)
    {
        return await _wishlistAppService.IsWishlistedAsync(gameId);
    }

    [HttpDelete("remove")]
    public async Task RemoveAsync([FromQuery] Guid gameId)
    {
        await _wishlistAppService.RemoveAsync(gameId);
    }
}
