using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Services;

namespace Further.Steam.Application.Contracts.Games;

public interface IGameAppService : IApplicationService
{
    Task<List<GameDto>> GetListAsync();
    Task<GameDto> GetAsync(Guid id);
    Task<GameDto> CreateAsync(CreateUpdateGameDto input);  // 新增
}