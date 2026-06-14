USE FurtherSteam;
GO

INSERT INTO [dbo].[Games]
(
    [Id], [Name], [Description], [Price], [CoverImageUrl], [Type], [ReleaseDate],
    [CreationTime], [CreatorId], [LastModificationTime], [LastModifierId],
    [IsDeleted], [DeleterId], [DeletionTime],
    [ExtraProperties], [ConcurrencyStamp]
)
VALUES
(
    NEWID(), N'艾尔登法环', N'宫崎英高作品，开放世界黑暗幻想ARPG', 1299,
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg',
    1, '2022-02-25', GETDATE(), NULL, NULL, NULL,
    0, NULL, NULL,
    '{}', ''   -- ConcurrencyStamp 使用空字符串
),
(
    NEWID(), N'电驭叛客 2077', N'开放世界科幻冒险游戏', 1299,
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg',
    1, '2020-12-10', GETDATE(), NULL, NULL, NULL,
    0, NULL, NULL,
    '{}', ''
),
(
    NEWID(), N'Counter-Strike 2', N'世界级的多人射击游戏', 0,
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/730/header.jpg',
    2, '2023-09-27', GETDATE(), NULL, NULL, NULL,
    0, NULL, NULL,
    '{}', ''
),
(
    NEWID(), N'博德之门 3', N'基于D&D规则的回合制角色扮演游戏', 1499,
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1086940/header.jpg',
    1, '2023-08-03', GETDATE(), NULL, NULL, NULL,
    0, NULL, NULL,
    '{}', ''
);
GO

SELECT [Id], [Name], [Price] FROM [dbo].[Games];
GO