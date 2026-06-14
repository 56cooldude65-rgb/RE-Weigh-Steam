using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Services;

namespace Further.Steam.Application.Contracts.Wishlists
{
    public interface IWishlistAppService : IApplicationService
    {
        Task<List<WishlistDto>> GetWishlistAsync();
        Task ToggleAsync(Guid gameId);
        Task<bool> IsWishlistedAsync(Guid gameId);
        Task RemoveAsync(Guid gameId);
    }
}
