using System;

namespace Further.Steam.Application.Contracts.ShoppingCarts
{
    public class ShoppingCartItemDto
    {
        public Guid Id { get; set; }
        public Guid GameId { get; set; }
        public string GameName { get; set; }
        public string GameCoverImageUrl { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal TotalPrice => UnitPrice;
    }
}
