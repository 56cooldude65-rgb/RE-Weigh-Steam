using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Further.Steam.Domain.Games;
using Further.Steam.Domain.ShoppingCarts;
using Further.Steam.Application.Contracts.ShoppingCarts;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;
using Volo.Abp.Authorization;
using Further.Steam.Domain.UserGames;
using Volo.Abp;

namespace Further.Steam.ShoppingCarts
{
    // 注意：此 AppService 已在 SteamHttpApiHostModule 的 ConfigureConventionalControllers 中
    // 透過 TypePredicate 排除，不會自動產生 Conventional Controller。
    // 我們在 Further.Steam.HttpApi/Controllers/ShoppingCartController.cs 中
    // 建立了自訂 Controller，使用明確的 [HttpPost] 等屬性。
    // （不可使用 [RemoteService(false)] 因為此專案未引用 Volo.Abp.AspNetCore.Mvc）
    public class ShoppingCartAppService : SteamAppService, IShoppingCartAppService
    {
        private readonly IRepository<ShoppingCartItem, Guid> _cartItemRepository;
        private readonly IRepository<Game, Guid> _gameRepository;
        private readonly IRepository<UserGame, Guid> _userGameRepository;
        private readonly ICurrentUser _currentUser;

        public ShoppingCartAppService(
            IRepository<ShoppingCartItem, Guid> cartItemRepository,
            IRepository<Game, Guid> gameRepository,
            IRepository<UserGame, Guid> userGameRepository,
            ICurrentUser currentUser)
        {
            _cartItemRepository = cartItemRepository;
            _gameRepository = gameRepository;
            _userGameRepository = userGameRepository;
            _currentUser = currentUser;
        }

        /// <summary>
        /// 取得目前登入使用者 ID。未登入時回傳 null（不拋出例外）。
        /// </summary>
        private Guid? TryGetCurrentUserId()
        {
            return _currentUser?.Id;
        }

        /// <summary>
        /// 取得目前登入使用者 ID。未登入時拋出 AbpAuthorizationException。
        /// 僅用於必須登入的寫入操作（加入購物車、結帳等）。
        /// </summary>
        private Guid GetRequiredUserId()
        {
            if (_currentUser?.Id == null)
            {
                throw new AbpAuthorizationException("請先登入");
            }
            return _currentUser.Id.Value;
        }

        public async Task<List<ShoppingCartItemDto>> GetCartItemsAsync()
        {
            // 未登入時回傳空清單，不拋出例外
            var userId = TryGetCurrentUserId();
            if (userId == null)
            {
                return new List<ShoppingCartItemDto>();
            }

            var items = await _cartItemRepository.GetListAsync(x => x.UserId == userId.Value);
            if (!items.Any())
            {
                return new List<ShoppingCartItemDto>();
            }

            var gameIds = items.Select(x => x.GameId).Distinct();
            var games = await _gameRepository.GetListAsync(x => gameIds.Contains(x.Id));
            var gameDict = games.ToDictionary(g => g.Id);

            return items.Select(item => new ShoppingCartItemDto
            {
                Id = item.Id,
                GameId = item.GameId,
                GameName = gameDict.ContainsKey(item.GameId) ? gameDict[item.GameId].Name : "Unknown",
                GameCoverImageUrl = gameDict.ContainsKey(item.GameId) ? gameDict[item.GameId].CoverImageUrl : "",
                UnitPrice = item.UnitPrice
            }).ToList();
        }

        public async Task AddToCartAsync(Guid gameId)
        {
            var userId = GetRequiredUserId();
            var game = await _gameRepository.GetAsync(gameId);

            // Check if already owned
            var alreadyOwned = await _userGameRepository.FirstOrDefaultAsync(x => x.UserId == userId && x.GameId == gameId);
            if (alreadyOwned != null)
            {
                throw new UserFriendlyException("您已擁有此遊戲");
            }

            // Check if already in cart — each game can only be added once
            var existing = await _cartItemRepository.FirstOrDefaultAsync(x => x.UserId == userId && x.GameId == gameId);
            if (existing != null)
            {
                throw new UserFriendlyException("此遊戲已經在購物車裡");
            }

            // Calculate discounted price
            var unitPrice = game.DiscountPercentage > 0
                ? game.Price * (1 - game.DiscountPercentage / 100)
                : game.Price;

            var newItem = new ShoppingCartItem(GuidGenerator.Create(), userId, game, 1, unitPrice);
            await _cartItemRepository.InsertAsync(newItem);
        }

        public async Task RemoveFromCartAsync(Guid cartItemId)
        {
            var userId = GetRequiredUserId();
            var item = await _cartItemRepository.GetAsync(cartItemId);
            if (item.UserId != userId) throw new UserFriendlyException("無權刪除");
            await _cartItemRepository.DeleteAsync(item);
        }

        public async Task CheckoutAsync()
        {
            var userId = GetRequiredUserId();
            var items = await _cartItemRepository.GetListAsync(x => x.UserId == userId);
            if (!items.Any()) throw new UserFriendlyException("購物車為空");

            foreach (var item in items)
            {
                var alreadyOwned = await _userGameRepository.FirstOrDefaultAsync(x => x.UserId == userId && x.GameId == item.GameId);
                if (alreadyOwned == null)
                {
                    var userGame = new UserGame(GuidGenerator.Create(), userId, item.GameId, item.UnitPrice);
                    await _userGameRepository.InsertAsync(userGame);
                }
            }

            await _cartItemRepository.DeleteManyAsync(items);
        }
    }
}
