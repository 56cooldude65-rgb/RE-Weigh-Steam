using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.Games;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Further.Steam.Controllers;

/// <summary>
/// Custom API controller for Game operations.
/// Replaces ABP's auto-generated conventional controller to ensure consistent routing.
/// </summary>
[Route("api/app/game")]
[IgnoreAntiforgeryToken] // API 端點不需要 Anti-forgery Token
public class GameController : SteamController
{
    private readonly IGameAppService _gameAppService;

    public GameController(IGameAppService gameAppService)
    {
        _gameAppService = gameAppService;
    }

    [HttpGet]
    public async Task<List<GameDto>> GetListAsync()
    {
        return await _gameAppService.GetListAsync();
    }

    [HttpGet("{id}")]
    public async Task<GameDto> GetAsync(Guid id)
    {
        return await _gameAppService.GetAsync(id);
    }

    [HttpPost]
    public async Task<GameDto> CreateAsync([FromBody] CreateUpdateGameDto input)
    {
        return await _gameAppService.CreateAsync(input);
    }
}
