using System;
using Volo.Abp.Domain.Entities.Auditing;
using Further.Steam.Domain.Games;

namespace Further.Steam.Domain.UserGames
{
    public class UserGame : FullAuditedAggregateRoot<Guid>
    {
        public Guid UserId { get; set; }
        public Guid GameId { get; set; }
        public Game Game { get; set; }
        public decimal PurchasePrice { get; set; }
        public DateTime PurchaseTime { get; set; }
        public bool Installed { get; set; }

        protected UserGame() { }

        public UserGame(Guid id, Guid userId, Guid gameId, decimal purchasePrice)
            : base(id)
        {
            UserId = userId;
            GameId = gameId;
            PurchasePrice = purchasePrice;
            PurchaseTime = DateTime.UtcNow;
        }
    }
}