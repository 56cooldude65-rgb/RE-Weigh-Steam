using System;
using System.Collections.Generic;

namespace Further.Steam.Application.Contracts.Games;

public class GameDto
{
    public Guid Id { get; set; }
    public string Name { get; set; }
    public string Description { get; set; }
    public decimal Price { get; set; }
    public string CoverImageUrl { get; set; }
    public string Type { get; set; }
    public DateTime ReleaseDate { get; set; }
    public string? Developer { get; set; }
    public string? Publisher { get; set; }
    public decimal DiscountPercentage { get; set; }
    public List<string>? Tags { get; set; }
    public List<string>? ScreenshotUrls { get; set; }
    public decimal DiscountedPrice => Price * (1 - DiscountPercentage / 100);
}
