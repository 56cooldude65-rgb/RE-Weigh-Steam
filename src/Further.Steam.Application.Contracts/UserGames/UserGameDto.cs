using System;

namespace Further.Steam.Application.Contracts.UserGames
{
    public class UserGameDto
    {
        public Guid Id { get; set; }
        public Guid GameId { get; set; }
        public string GameName { get; set; }
        public string GameCoverImageUrl { get; set; }
        public decimal PurchasePrice { get; set; }
        public DateTime PurchaseTime { get; set; }
        public bool Installed { get; set; }
    }
}