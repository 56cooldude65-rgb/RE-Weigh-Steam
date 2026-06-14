-- ============================================================
-- Further Steam - Add Game Store Fields
-- 在 Games 表中新增 Developer, DiscountPercentage, Publisher 欄位
-- 請在 SQL Server Management Studio 中執行此腳本
-- ============================================================

USE [FurtherSteam];
GO

-- 檢查欄位是否已存在，不存在才新增
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'Developer')
BEGIN
    ALTER TABLE [Games] ADD [Developer] NVARCHAR(256) NULL;
    PRINT '已新增 Developer 欄位';
END
ELSE
BEGIN
    PRINT 'Developer 欄位已存在，跳過';
END
GO

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'DiscountPercentage')
BEGIN
    ALTER TABLE [Games] ADD [DiscountPercentage] DECIMAL(5,2) NOT NULL DEFAULT 0;
    PRINT '已新增 DiscountPercentage 欄位';
END
ELSE
BEGIN
    PRINT 'DiscountPercentage 欄位已存在，跳過';
END
GO

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Games' AND COLUMN_NAME = 'Publisher')
BEGIN
    ALTER TABLE [Games] ADD [Publisher] NVARCHAR(256) NULL;
    PRINT '已新增 Publisher 欄位';
END
ELSE
BEGIN
    PRINT 'Publisher 欄位已存在，跳過';
END
GO

PRINT '遷移完成！';
GO
