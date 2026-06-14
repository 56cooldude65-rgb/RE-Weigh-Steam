using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Further.Steam.Application.Contracts.Wishlists;
using Further.Steam.Domain.Games;
using Further.Steam.Domain.Wishlists;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace Further.Steam.Wishlists
{
    public class WishlistAppService : SteamAppService, IWishlistAppService
    {
        private readonly IRepository<WishlistItem, Guid> _wishlistRepository;
        private readonly IRepository<Game, Guid> _gameRepository;
        private readonly ICurrentUser _currentUser;

        public WishlistAppService(
            IRepository<WishlistItem, Guid> wishlistRepository,
            IRepository<Game, Guid> gameRepository,
            ICurrentUser currentUser)
        {
            _wishlistRepository = wishlistRepository;
            _gameRepository = gameRepository;
            _currentUser = currentUser;
        }

        public async Task<List<WishlistDto>> GetWishlistAsync()
        {
            if (_currentUser?.Id == null)
            {
                throw new AbpAuthorizationException("請先登入");
            }

            var userId = _currentUser.Id.Value;
            var wishlists = await _wishlistRepository.GetListAsync(x => x.UserId == userId);
            if (!wishlists.Any()) return new List<WishlistDto>();

            var gameIds = wishlists.Select(x => x.GameId).Distinct();
            var games = await _gameRepository.GetListAsync(x => gameIds.Contains(x.Id));
            var gameDict = games.ToDictionary(g => g.Id);

            return wishlists.Select(w => new WishlistDto
            {
                Id = w.Id,
                GameId = w.GameId,
                GameName = gameDict.ContainsKey(w.GameId) ? gameDict[w.GameId].Name : "Unknown",
                GameCoverImageUrl = gameDict.ContainsKey(w.GameId) ? gameDict[w.GameId].CoverImageUrl : "",
                Price = gameDict.ContainsKey(w.GameId) ? gameDict[w.GameId].Price : 0,
                DiscountPercentage = gameDict.ContainsKey(w.GameId) ? gameDict[w.GameId].DiscountPercentage : 0,
                GameType = gameDict.ContainsKey(w.GameId) ? gameDict[w.GameId].Type.ToString() : "",
            }).ToList();
        }

        public async Task ToggleAsync(Guid gameId)
        {
            if (_currentUser?.Id == null)
            {
                throw new AbpAuthorizationException("請先登入");
            }

            var userId = _currentUser.Id.Value;
            var existing = await _wishlistRepository.FirstOrDefaultAsync(x => x.UserId == userId && x.GameId == gameId);

            if (existing != null)
            {
                await _wishlistRepository.DeleteAsync(existing);
            }
            else
            {
                var item = new WishlistItem(GuidGenerator.Create(), userId, gameId);
                await _wishlistRepository.InsertAsync(item);
            }
        }

        public async Task<bool> IsWishlistedAsync(Guid gameId)
        {
            if (_currentUser?.Id == null) return false;

            var userId = _currentUser.Id.Value;
            return await _wishlistRepository.AnyAsync(x => x.UserId == userId && x.GameId == gameId);
        }

        public async Task RemoveAsync(Guid gameId)
        {
            if (_currentUser?.Id == null)
            {
                throw new AbpAuthorizationException("請先登入");
            }

            var userId = _currentUser.Id.Value;
            var existing = await _wishlistRepository.FirstOrDefaultAsync(x => x.UserId == userId && x.GameId == gameId);
            if (existing != null)
            {
                await _wishlistRepository.DeleteAsync(existing);
            }
        }
    }
}
