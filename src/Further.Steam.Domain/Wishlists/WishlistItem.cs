using System;
using Further.Steam.Domain.Games;
using Volo.Abp.Domain.Entities.Auditing;

namespace Further.Steam.Domain.Wishlists
{
    public class WishlistItem : FullAuditedAggregateRoot<Guid>
    {
        public Guid UserId { get; set; }
        public Guid GameId { get; set; }
        public Game Game { get; set; }

        protected WishlistItem() { }

        public WishlistItem(Guid id, Guid userId, Guid gameId)
            : base(id)
        {
            UserId = userId;
            GameId = gameId;
        }
    }
}
