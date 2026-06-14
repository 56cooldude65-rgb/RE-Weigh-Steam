using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Further.Steam.Domain.Games;
using Further.Steam.Domain.UserGames;
using Further.Steam.Application.Contracts.UserGames;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;
using Volo.Abp.Authorization;

namespace Further.Steam.UserGames
{
    // 注意：此 AppService 已在 SteamHttpApiHostModule 的 ConfigureConventionalControllers 中
    // 透過 TypePredicate 排除，不會自動產生 Conventional Controller。
    // 我們在 Further.Steam.HttpApi/Controllers/UserGameController.cs 中
    // 建立了自訂 Controller。
    // （不可使用 [RemoteService(false)] 因為此專案未引用 Volo.Abp.AspNetCore.Mvc）
    public class UserGameAppService : SteamAppService, IUserGameAppService
    {
        private readonly IRepository<UserGame, Guid> _userGameRepository;
        private readonly IRepository<Game, Guid> _gameRepository;
        private readonly ICurrentUser _currentUser;

        public UserGameAppService(
            IRepository<UserGame, Guid> userGameRepository,
            IRepository<Game, Guid> gameRepository,
            ICurrentUser currentUser)
        {
            _userGameRepository = userGameRepository;
            _gameRepository = gameRepository;
            _currentUser = currentUser;
        }

        public async Task<List<UserGameDto>> GetOwnedGamesAsync()
        {
            // 未登入時回傳空清單，不拋出例外
            if (_currentUser?.Id == null)
            {
                return new List<UserGameDto>();
            }

            var userId = _currentUser.Id.Value;
            var userGames = await _userGameRepository.GetListAsync(x => x.UserId == userId);
            if (!userGames.Any()) return new List<UserGameDto>();

            var gameIds = userGames.Select(x => x.GameId).Distinct();
            var games = await _gameRepository.GetListAsync(x => gameIds.Contains(x.Id));
            var gameDict = games.ToDictionary(g => g.Id);

            return userGames.Select(ug => new UserGameDto
            {
                Id = ug.Id,
                GameId = ug.GameId,
                GameName = gameDict.ContainsKey(ug.GameId) ? gameDict[ug.GameId].Name : "Unknown",
                GameCoverImageUrl = gameDict.ContainsKey(ug.GameId) ? gameDict[ug.GameId].CoverImageUrl : "",
                PurchasePrice = ug.PurchasePrice,
                PurchaseTime = ug.PurchaseTime,
                Installed = ug.Installed
            }).ToList();
        }

        public async Task InstallAsync(Guid gameId)
        {
            if (_currentUser?.Id == null)
            {
                throw new AbpAuthorizationException("請先登入");
            }

            var userId = _currentUser.Id.Value;
            var userGame = await _userGameRepository.FirstOrDefaultAsync(x => x.UserId == userId && x.GameId == gameId);
            if (userGame == null)
            {
                throw new Exception("您未擁有此遊戲");
            }

            if (!userGame.Installed)
            {
                userGame.Installed = true;
                await _userGameRepository.UpdateAsync(userGame);
            }
        }

        public async Task UninstallAsync(Guid gameId)
        {
            if (_currentUser?.Id == null)
            {
                throw new AbpAuthorizationException("請先登入");
            }

            var userId = _currentUser.Id.Value;
            var userGame = await _userGameRepository.FirstOrDefaultAsync(x => x.UserId == userId && x.GameId == gameId);
            if (userGame == null)
            {
                throw new Exception("您未擁有此遊戲");
            }

            if (userGame.Installed)
            {
                userGame.Installed = false;
                await _userGameRepository.UpdateAsync(userGame);
            }
        }
    }
}
