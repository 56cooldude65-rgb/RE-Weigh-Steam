using Further.Steam.Application.Contracts.Games;
using Further.Steam.Domain.Games;
using Further.Steam.Domain.Shared.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Volo.Abp.Domain.Repositories;

namespace Further.Steam.Games;

public class GameAppService : SteamAppService, IGameAppService
{
    private readonly IRepository<Game, Guid> _gameRepository;

    public GameAppService(IRepository<Game, Guid> gameRepository)
    {
        _gameRepository = gameRepository;
    }

    public async Task<List<GameDto>> GetListAsync()
    {
        var games = await _gameRepository.GetListAsync();
        return games.Select(game => MapToDto(game)).ToList();
    }

    public async Task<GameDto> GetAsync(Guid id)
    {
        var game = await _gameRepository.GetAsync(id);
        return MapToDto(game);
    }

    public async Task<GameDto> CreateAsync(CreateUpdateGameDto input)
    {
        var game = new Game
        {
            Name = input.Name,
            Description = input.Description,
            Price = input.Price,
            CoverImageUrl = input.CoverImageUrl,
            Type = Enum.Parse<GameType>(input.Type),
            ReleaseDate = input.ReleaseDate,
            Developer = input.Developer,
            Publisher = input.Publisher,
            DiscountPercentage = input.DiscountPercentage,
            Tags = input.Tags,
            ScreenshotUrls = input.ScreenshotUrls,
            CreationTime = DateTime.UtcNow
        };

        await _gameRepository.InsertAsync(game);
        return MapToDto(game);
    }

    private GameDto MapToDto(Game game)
    {
        return new GameDto
        {
            Id = game.Id,
            Name = game.Name,
            Description = game.Description,
            Price = game.Price,
            CoverImageUrl = game.CoverImageUrl,
            Type = game.Type.ToString(),
            ReleaseDate = game.ReleaseDate,
            Developer = game.Developer,
            Publisher = game.Publisher,
            DiscountPercentage = game.DiscountPercentage,
            Tags = game.Tags,
            ScreenshotUrls = game.ScreenshotUrls
        };
    }
}
