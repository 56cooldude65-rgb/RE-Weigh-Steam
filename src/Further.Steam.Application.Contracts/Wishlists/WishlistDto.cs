using System;

namespace Further.Steam.Application.Contracts.Wishlists
{
    public class WishlistDto
    {
        public Guid Id { get; set; }
        public Guid GameId { get; set; }
        public string GameName { get; set; }
        public string GameCoverImageUrl { get; set; }
        public decimal Price { get; set; }
        public decimal DiscountPercentage { get; set; }
        public string GameType { get; set; }
    }
}
