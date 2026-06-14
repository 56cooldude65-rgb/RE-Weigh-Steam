using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Services;

namespace Further.Steam.Application.Contracts.UserGames
{
    public interface IUserGameAppService : IApplicationService
    {
        Task<List<UserGameDto>> GetOwnedGamesAsync();
        Task InstallAsync(Guid gameId);
        Task UninstallAsync(Guid gameId);
    }
}
