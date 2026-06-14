using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.UserGames;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Further.Steam.Controllers;

/// <summary>
/// Custom API controller for User Game operations.
/// Replaces ABP's auto-generated conventional controller for consistency.
/// </summary>
[Route("api/app/user-game")]
[IgnoreAntiforgeryToken] // API 端點不需要 Anti-forgery Token
public class UserGameController : SteamController
{
    private readonly IUserGameAppService _userGameAppService;

    public UserGameController(IUserGameAppService userGameAppService)
    {
        _userGameAppService = userGameAppService;
    }

    [HttpGet("owned-games")]
    public async Task<List<UserGameDto>> GetOwnedGamesAsync()
    {
        return await _userGameAppService.GetOwnedGamesAsync();
    }

    [HttpPost("install")]
    public async Task InstallAsync([FromQuery] Guid gameId)
    {
        await _userGameAppService.InstallAsync(gameId);
    }

    [HttpPost("uninstall")]
    public async Task UninstallAsync([FromQuery] Guid gameId)
    {
        await _userGameAppService.UninstallAsync(gameId);
    }
}
