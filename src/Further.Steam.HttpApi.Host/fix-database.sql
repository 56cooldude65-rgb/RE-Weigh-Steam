-- ============================================================================
-- fix-database.sql
-- ============================================================================
-- Comprehensive SQL script to fix the Steam Store database.
-- Run this against the SQL Server database if auto-migration fails or for
-- manual setup.
--
-- What this script does:
--   1. Adds the [Installed] column to UserGames if it doesn't exist
--   2. Adds missing columns to Games table (Developer, Publisher, DiscountPercentage)
--   3. Seeds all required games into the Games table
--   4. Syncs EF Core migration history so auto-migration won't re-apply
-- ============================================================================

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Add [Installed] column to UserGames table
-- ═══════════════════════════════════════════════════════════════════════════
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'UserGames' AND COLUMN_NAME = 'Installed'
)
BEGIN
    ALTER TABLE UserGames ADD Installed BIT NOT NULL DEFAULT 0;
    PRINT 'Added [Installed] column to UserGames table.';
END
ELSE
BEGIN
    PRINT '[Installed] column already exists in UserGames table.';
END
GO

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. Add missing columns to Games table
-- ═══════════════════════════════════════════════════════════════════════════
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'Developer'
)
BEGIN
    ALTER TABLE Games ADD Developer NVARCHAR(256) NULL;
    PRINT 'Added [Developer] column to Games table.';
END
GO

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'Publisher'
)
BEGIN
    ALTER TABLE Games ADD Publisher NVARCHAR(256) NULL;
    PRINT 'Added [Publisher] column to Games table.';
END
GO

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'DiscountPercentage'
)
BEGIN
    ALTER TABLE Games ADD DiscountPercentage DECIMAL(5,2) NOT NULL DEFAULT 0;
    PRINT 'Added [DiscountPercentage] column to Games table.';
END
GO

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. Seed games
-- ═══════════════════════════════════════════════════════════════════════════
-- Only insert games that don't already exist (by Name).

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N'Undertale')
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N'Undertale', N'一名人類小孩跌入地下怪物世界。在這個充滿奇異角色的世界中，你可以選擇戰鬥，也可以選擇與怪物交朋友。每一個選擇都將影響故事的走向——沒有人必須死去。', 9.99, 'https://cdn.cloudflare.steamstatic.com/steam/apps/391540/header.jpg', 1, N'tobyfox', N'tobyfox', 20, '{}', NEWID(), GETDATE());
    PRINT 'Added game: Undertale';
END
GO

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N'黑神話：悟空')
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N'黑神話：悟空', N'踏上一段史詩般的旅程，化身為天命人，重走西遊之路。以中國神話為背景的動作冒險遊戲，挑戰傳說中的妖魔鬼怪，揭開隱藏的真相。精緻的戰鬥系統與令人驚嘆的視覺效果，帶來前所未有的遊戲體驗。', 59.99, 'https://cdn.cloudflare.steamstatic.com/steam/apps/2358720/header.jpg', 1, N'遊戲科學', N'遊戲科學', 0, '{}', NEWID(), GETDATE());
    PRINT 'Added game: 黑神話：悟空';
END
GO

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N'Fortnite')
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N'Fortnite', N'全球最受歡迎的大逃殺遊戲！與100名玩家一起空降，搜刮資源，建造防禦，成為最後存活的人。還有創造模式和各種限時活動等你來體驗。免費遊玩，隨時加入！', 0, 'https://cdn.cloudflare.steamstatic.com/steam/apps/227300/header.jpg', 2, N'Epic Games', N'Epic Games', 0, '{}', NEWID(), GETDATE());
    PRINT 'Added game: Fortnite';
END
GO

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N"Baldi's Basics Plus")
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N"Baldi's Basics Plus", N'在這個看似教育實則恐怖的學校中逃脫！收集所有筆記本，同時躲避Baldi和他古怪的朋友們。隨機生成的關卡、新的角色和道具，讓每次遊玩都充滿驚喜與恐懼。', 9.99, 'https://cdn.cloudflare.steamstatic.com/steam/apps/1372610/header.jpg', 1, N'Basically Games', N'Basically Games', 15, '{}', NEWID(), GETDATE());
    PRINT 'Added game: Baldi''s Basics Plus';
END
GO

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N'Stardew Valley')
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N'Stardew Valley', N'繼承了祖父的老舊農場，開始全新的鄉村生活。種植作物、飼養動物、與鎮上居民建立關係、探索神秘的洞穴。這款令人上癮的農場模擬RPG將讓你忘記時間。', 14.99, 'https://cdn.cloudflare.steamstatic.com/steam/apps/413150/header.jpg', 3, N'ConcernedApe', N'ConcernedApe', 0, '{}', NEWID(), GETDATE());
    PRINT 'Added game: Stardew Valley';
END
GO

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N'Hollow Knight')
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N'Hollow Knight', N'深入哈洛奈斯特這個古老而衰敗的王國，探索蜿蜒的洞穴、古老的城市和危險的廢墟。與扭曲的昆蟲和野獸戰鬥，結識奇特友善的蟲族，揭開這個王國深處的秘密。', 14.99, 'https://cdn.cloudflare.steamstatic.com/steam/apps/367520/header.jpg', 1, N'Team Cherry', N'Team Cherry', 40, '{}', NEWID(), GETDATE());
    PRINT 'Added game: Hollow Knight';
END
GO

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N'Hades')
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N'Hades', N'在這款屢獲殊榮的地下城冒險遊戲中，化身為冥界王子扎格列歐斯。挑戰希臘神話中的眾神與怪物，每一次逃脫都會變得更加強大。奧林帕斯眾神將賜予你祝福，助你突破冥界的重圍。', 24.99, 'https://cdn.cloudflare.steamstatic.com/steam/apps/1145360/header.jpg', 1, N'Supergiant Games', N'Supergiant Games', 30, '{}', NEWID(), GETDATE());
    PRINT 'Added game: Hades';
END
GO

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N'Celeste')
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N'Celeste', N'幫助瑪德琳攀登塞萊斯特山，克服內心的恐懼與挑戰。一款關於攀登高山與戰勝自我的平台冒險遊戲，精準的操作手感與動人的故事將深深打動你。', 19.99, 'https://cdn.cloudflare.steamstatic.com/steam/apps/504230/header.jpg', 1, N'Maddy Makes Games', N'Maddy Makes Games', 50, '{}', NEWID(), GETDATE());
    PRINT 'Added game: Celeste';
END
GO

IF NOT EXISTS (SELECT 1 FROM Games WHERE Name = N'Portal 2')
BEGIN
    INSERT INTO Games (Id, Name, Description, Price, CoverImageUrl, Type, Developer, Publisher, DiscountPercentage, ExtraProperties, ConcurrencyStamp, CreationTime)
    VALUES (NEWID(), N'Portal 2', N'在光圈科學實驗室中利用傳送門槍解決越來越複雜的謎題。續作帶來全新的故事、角色和合作模式，與夥伴一起挑戰協力謎題。這是一款永恆的解謎經典。', 9.99, 'https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg', 3, N'Valve', N'Valve', 75, '{}', NEWID(), GETDATE());
    PRINT 'Added game: Portal 2';
END
GO

-- ═══════════════════════════════════════════════════════════════════════════
-- 4. Sync EF Core migration history
-- ═══════════════════════════════════════════════════════════════════════════
-- This prevents auto-migration from trying to re-apply the Installed column
-- migration if it was already applied by this script.

IF NOT EXISTS (
    SELECT 1 FROM [__EFMigrationsHistory]
    WHERE MigrationId = '20260613000000_AddInstalledFieldToUserGame'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] (MigrationId, ProductVersion)
    VALUES ('20260613000000_AddInstalledFieldToUserGame', '8.0.0');
    PRINT 'Added migration history entry for AddInstalledFieldToUserGame.';
END
GO

PRINT 'fix-database.sql completed successfully.';
