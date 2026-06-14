using Further.Steam.Domain.Shared.Enums;
using System;
using System.Collections.Generic;
using Volo.Abp.Domain.Entities.Auditing;

namespace Further.Steam.Domain.Games
{
    public class Game : FullAuditedAggregateRoot<Guid>
    {
        public string Name { get; set; }
        public string Description { get; set; }
        public decimal Price { get; set; }
        public string CoverImageUrl { get; set; }
        public GameType Type { get; set; }
        public DateTime ReleaseDate { get; set; }
        public string? Developer { get; set; }
        public string? Publisher { get; set; }
        public decimal DiscountPercentage { get; set; }
        public List<string>? Tags { get; set; }
        public List<string>? ScreenshotUrls { get; set; }
    }
}
