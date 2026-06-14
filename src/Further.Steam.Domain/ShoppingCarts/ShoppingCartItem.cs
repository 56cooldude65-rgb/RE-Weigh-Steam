using System;
using Volo.Abp.Domain.Entities.Auditing;
using Further.Steam.Domain.Games;

namespace Further.Steam.Domain.ShoppingCarts
{
    public class ShoppingCartItem : FullAuditedAggregateRoot<Guid>
    {
        public Guid UserId { get; set; }      // 當前登入使用者 ID
        public Guid GameId { get; set; }      // 遊戲 ID
        public Game Game { get; set; }        // 導航屬性
        public int Quantity { get; set; }     // 數量（通常為1，預留）
        public decimal UnitPrice { get; set; } // 加入時的價格（防止促銷後價格變動）

        protected ShoppingCartItem() { }

        public ShoppingCartItem(Guid id, Guid userId, Game game, int quantity, decimal unitPrice)
            : base(id)
        {
            UserId = userId;
            GameId = game.Id;
            Game = game;
            Quantity = quantity;
            UnitPrice = unitPrice;
        }
    }
}