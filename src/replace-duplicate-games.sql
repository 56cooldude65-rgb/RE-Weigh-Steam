-- ============================================
-- 替換重複遊戲的 SQL 腳本
-- ============================================
-- 將以下遊戲替換為新的獨特遊戲：
--   1. 魔法少女的魔女審判 → 星際探險家：銀河邊境
--   2. Team Fortress 2   → 幻想三國誌：群雄割據
--   3. PUBG              → 深海迷航：亞特蘭提斯
--   4. AMONGUS / Among Us → 機甲戰士：鋼鐵風暴
-- ============================================

-- 注意：執行前請先備份資料庫！
-- 請根據實際的 Game Id 調整 WHERE 條件

UPDATE Games
SET Name = N'星際探險家：銀河邊境',
    Description = N'探索無垠的銀河系，在未知的星球上建立殖民地，與外星文明進行外交或戰爭。每一個決定都將影響整個銀河的命運。'
WHERE Name = N'魔法少女的魔女審判';

UPDATE Games
SET Name = N'幻想三國誌：群雄割據',
    Description = N'重回三國亂世，招募名將，建設城池，在群雄割據的時代中謀求天下統一。策略與運籌的極致考驗。'
WHERE Name LIKE N'%Team Fortress%';

UPDATE Games
SET Name = N'深海迷航：亞特蘭提斯',
    Description = N'潛入深海探索失落的亞特蘭提斯文明，在充滿危險的海底世界中生存，解開古老文明的神秘謎團。'
WHERE Name LIKE N'%PUBG%';

UPDATE Games
SET Name = N'機甲戰士：鋼鐵風暴',
    Description = N'駕駛巨型機甲在未來戰場上征戰，自訂你的機甲裝備與武器系統，與其他玩家展開激烈的機甲對決。'
WHERE Name LIKE N'%AMONG%' OR Name LIKE N'%Among Us%';
