--[[
    ====================================================================
    AA DROP TRACKER - LUA CLIENT v2.2.0 (Next.js + Supabase Dashboard)
    - Heartbeat every 45s (detects farming / lobby / frozen bots)
    - Tracks currency deltas + ResultsUI rewards + Dungeon Chests
    - UPD 21.6.0: Heaven's Stadium, Stadium Candies, Arena Charms, dynamic BP
    - Serialized HTTP queue with retry/backoff & singleton session guard
    ====================================================================
]]

if not game:IsLoaded() then
    game.Loaded:Wait()
end

local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")
local Workspace = game:GetService("Workspace")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

while not Players.LocalPlayer do
    task.wait(0.2)
end
local LocalPlayer = Players.LocalPlayer

local env = (type(getgenv) == "function" and getgenv()) or _G
local cfg = (type(env.AA_TRACKER_CONFIG) == "table" and env.AA_TRACKER_CONFIG) or {
    API_URL  = "https://YOUR_VERCEL_DOMAIN.vercel.app/api/ingest",
    API_KEY  = "PASTE_YOUR_API_KEY_HERE",
    BOT_NAME = "Bot 1"
}

local apiUrl = tostring(cfg.API_URL or "")
local apiKey = tostring(cfg.API_KEY or "")
if apiUrl == "" or apiUrl:find("YOUR_VERCEL_DOMAIN", 1, true) or apiKey == "" or apiKey:find("PASTE_YOUR_API_KEY_HERE", 1, true) then
    warn("[AA Tracker] Invalid or placeholder API_URL / API_KEY in AA_TRACKER_CONFIG. Aborting startup.")
    return
end

local httpRequest = (syn and syn.request) or (http and http.request) or http_request or (fluxus and fluxus.request) or request
if not httpRequest then
    warn("[AA Tracker] Executor does not support HTTP requests!")
    return
end

local CLIENT_VERSION = "2.2.3"
local mySessionId = tostring(os.time()) .. "-" .. tostring(math.floor(os.clock() * 1000)) .. "-" .. tostring(math.random(100000, 999999))
env.AA_TRACKER_SESSION_ID = mySessionId

local function isSessionActive()
    return env.AA_TRACKER_SESSION_ID == mySessionId
end

local function generateRunId()
    local ok, guid = pcall(HttpService.GenerateGUID, HttpService, false)
    if ok and type(guid) == "string" and #guid > 0 then
        return guid
    end
    return string.format("run-%d-%d-%d", LocalPlayer and LocalPlayer.UserId or 0, os.time(), math.random(100000, 999999))
end

-- Register queue_on_teleport so manual execution survives lobby <-> match teleports
if cfg.AUTO_REEXEC ~= false then
    local qot = queue_on_teleport or (syn and syn.queue_on_teleport) or (fluxus and fluxus.queue_on_teleport)
    if type(qot) == "function" and not env._AA_TRACKER_QOT_REGISTERED then
        env._AA_TRACKER_QOT_REGISTERED = true
        pcall(function()
            local scriptUrl = cfg.SCRIPT_URL
            if type(scriptUrl) ~= "string" or scriptUrl == "" then
                local base = apiUrl:gsub("/api/ingest/?$", ""):gsub("/+$", "")
                scriptUrl = base .. "/api/script"
            end
            local reexecCode = string.format(
                "local e=(type(getgenv)=='function' and getgenv()) or _G; e.AA_TRACKER_CONFIG={API_URL=%q,API_KEY=%q,BOT_NAME=%q,AUTO_REEXEC=true}; loadstring(game:HttpGet(%q..'?v='..tostring(os.time())))()",
                apiUrl,
                apiKey,
                tostring(cfg.BOT_NAME or "Bot 1"),
                scriptUrl
            )
            qot(reexecCode)
        end)
    end
end

-- Bounded serial HTTP queue (max 20 items; prioritizes run_complete, drops oldest heartbeat on overflow)
local MAX_QUEUE_SIZE = 20
local ingestQueue = {}
local hasLoggedConnected = false
local hasWarnedUnauthorized = false

local function enqueueIngest(payload, onSuccess)
    if not isSessionActive() or type(payload) ~= "table" then return end

    -- Shallow copy to avoid mutating caller table
    local bodyTbl = {}
    for k, v in pairs(payload) do
        bodyTbl[k] = v
    end
    bodyTbl.client_version = CLIENT_VERSION
    bodyTbl.bot_name = tostring(cfg.BOT_NAME or "Bot 1")
    bodyTbl.roblox_username = LocalPlayer and LocalPlayer.Name or "Unknown"
    bodyTbl.roblox_user_id = LocalPlayer and LocalPlayer.UserId or 0

    local isRunComplete = (bodyTbl.event_type == "run_complete")
    local job = {
        payload = bodyTbl,
        isRunComplete = isRunComplete,
        onSuccess = onSuccess,
        attempts = 0,
        maxRetries = isRunComplete and 4 or 0,
    }

    if #ingestQueue >= MAX_QUEUE_SIZE then
        local dropIdx = nil
        for i = 1, #ingestQueue do
            if not ingestQueue[i].isRunComplete then
                dropIdx = i
                break
            end
        end
        if dropIdx then
            table.remove(ingestQueue, dropIdx)
        elseif isRunComplete then
            table.remove(ingestQueue, 1)
        else
            return -- Queue is full of run_complete events; drop incoming heartbeat
        end
    end

    if isRunComplete then
        local insertPos = #ingestQueue + 1
        for i = 1, #ingestQueue do
            if not ingestQueue[i].isRunComplete then
                insertPos = i
                break
            end
        end
        table.insert(ingestQueue, insertPos, job)
    else
        table.insert(ingestQueue, job)
    end
end

local function postIngest(payload, onSuccess)
    enqueueIngest(payload, onSuccess)
end

-- Single background HTTP worker with status inspection & jittered exponential backoff
task.spawn(function()
    while isSessionActive() do
        local job = table.remove(ingestQueue, 1)
        if not job then
            task.wait(0.25)
        else
            local encOk, encoded = pcall(HttpService.JSONEncode, HttpService, job.payload)
            if not encOk or type(encoded) ~= "string" then
                warn("[AA Tracker] Failed to JSON-encode payload: " .. tostring(encoded))
            else
                local delivered = false
                while isSessionActive() and not delivered do
                    job.attempts = job.attempts + 1
                    local reqOk, res = pcall(httpRequest, {
                        Url = apiUrl,
                        Method = "POST",
                        Headers = {
                            ["Content-Type"] = "application/json",
                            ["x-api-key"] = apiKey
                        },
                        Body = encoded
                    })

                    local statusCode = (reqOk and type(res) == "table" and tonumber(res.StatusCode)) or 0
                    local isSuccess = reqOk and type(res) == "table" and (
                        (statusCode >= 200 and statusCode < 300) or (statusCode == 0 and res.Success == true)
                    )

                    if isSuccess then
                        delivered = true
                        if not hasLoggedConnected then
                            hasLoggedConnected = true
                            print("[AA Tracker] Connected as " .. tostring(cfg.BOT_NAME or "Bot 1") .. " (v" .. CLIENT_VERSION .. ")")
                        end
                        if type(job.onSuccess) == "function" then
                            pcall(job.onSuccess)
                        end
                    elseif statusCode == 401 then
                        if not hasWarnedUnauthorized then
                            hasWarnedUnauthorized = true
                            warn("[AA Tracker] HTTP 401 Unauthorized — check API_KEY in AA_TRACKER_CONFIG.")
                        end
                        break
                    else
                        local retryable = (not reqOk) or statusCode == 0 or statusCode == 429 or statusCode >= 500
                        if retryable and job.attempts <= job.maxRetries then
                            local baseDelay = math.pow(2, job.attempts) -- 2s, 4s, 8s, 16s
                            local jitter = math.random() * 0.6
                            task.wait(baseDelay + jitter)
                        else
                            if job.isRunComplete then
                                warn(string.format("[AA Tracker] Dropping run_complete after %d attempt(s) (HTTP %d)", job.attempts, statusCode))
                            end
                            break
                        end
                    end
                end
            end
        end
    end
end)

-- Scan ONLY useful player currencies: Gems, Gold, Summer Pearls, Dawn Coins (+ Level/XP metadata)
-- Returns (currenciesTable, isReadyBool)
local function readCurrencies()
    local currencies = {
        ["Gems"] = 0,
        ["Gold"] = 0,
        ["Summer Pearls"] = 0,
    }
    local ready = false
    pcall(function()
        local stats = LocalPlayer:FindFirstChild("_stats")
        if stats then
            local gemObj = stats:FindFirstChild("gem_amount")
            local goldObj = stats:FindFirstChild("gold_amount")
            local pearlObj = stats:FindFirstChild("_resourceSummerPearls")
            local candyObj = stats:FindFirstChild("_resourceHalloweenCandies")
            if gemObj and gemObj:IsA("ValueBase") then
                currencies["Gems"] = tonumber(gemObj.Value) or 0
                ready = true
            end
            if goldObj and goldObj:IsA("ValueBase") then
                currencies["Gold"] = tonumber(goldObj.Value) or 0
                ready = true
            end
            if pearlObj and pearlObj:IsA("ValueBase") then
                currencies["Summer Pearls"] = tonumber(pearlObj.Value) or 0
                ready = true
            end
            if candyObj and candyObj:IsA("ValueBase") then
                currencies["Stadium Candies"] = tonumber(candyObj.Value) or 0
                ready = true
            end
            for _, child in ipairs(stats:GetChildren()) do
                if child:IsA("ValueBase") then
                    local lname = child.Name:lower()
                    if lname:find("dawn") or lname:find("april") then
                        currencies["Dawn Coins"] = tonumber(child.Value) or 0
                        ready = true
                        break
                    end
                end
            end
        end

        local pg = LocalPlayer:FindFirstChild("PlayerGui")
        if pg then
            -- Dawn Coins: only read SummonGUI ResourceFrame if its icon is Dawn/April Coins (not SummerPearls/Gems)
            if currencies["Dawn Coins"] == nil then
                pcall(function()
                    local sg = pg:FindFirstChild("SummonGUI")
                    local main = sg and sg:FindFirstChild("Main")
                    local top = main and main:FindFirstChild("TopBar")
                    local cur = top and top:FindFirstChild("Currency")
                    local rf = cur and cur:FindFirstChild("ResourceFrame")
                    local lbl = rf and rf:FindFirstChild("Level")
                    local img = rf and (rf:FindFirstChildOfClass("ImageLabel") or rf:FindFirstChild("Icon"))
                    local imgStr = (img and img:IsA("ImageLabel") and img.Image) or ""
                    local isDawnIcon = imgStr:find("116671867490432") ~= nil
                    if lbl and lbl:IsA("TextLabel") and isDawnIcon then
                        local cleaned = lbl.Text:gsub(",", "")
                        local num = tonumber(cleaned)
                        if num then
                            currencies["Dawn Coins"] = num
                        end
                    end
                end)
            end

            -- Level & XP from exact paths: ProfileGUI.Main.ProfileBanner.XP.Desc.Level or spawn_units.Lives.Main.Desc.Level
            pcall(function()
                local candidates = {}
                local pGui = pg:FindFirstChild("ProfileGUI")
                if pGui then
                    local m = pGui:FindFirstChild("Main")
                    local pb = m and m:FindFirstChild("ProfileBanner")
                    local xpF = pb and pb:FindFirstChild("XP")
                    local desc = xpF and xpF:FindFirstChild("Desc")
                    local lbl = desc and desc:FindFirstChild("Level")
                    if lbl and lbl:IsA("TextLabel") then table.insert(candidates, lbl.Text) end
                end
                local su = pg:FindFirstChild("spawn_units")
                if su then
                    local lives = su:FindFirstChild("Lives")
                    local main = lives and lives:FindFirstChild("Main")
                    local desc = main and main:FindFirstChild("Desc")
                    local lbl = desc and desc:FindFirstChild("Level")
                    if lbl and lbl:IsA("TextLabel") then table.insert(candidates, lbl.Text) end
                end

                for _, txt in ipairs(candidates) do
                    local lv, curXp, maxXp = txt:match("Level%s+(%d+)%s*%[(%d+)/(%d+)%]")
                    local lvNum = tonumber(lv)
                    local maxNum = tonumber(maxXp)
                    if lvNum and lvNum > 0 and lvNum < 999 and maxNum ~= 999999 then
                        currencies["_level"] = lvNum
                        currencies["_xp"] = tonumber(curXp) or 0
                        currencies["_max_xp"] = maxNum or 100
                        break
                    end
                end
            end)
        end
    end)
    return currencies, ready
end

-- Master metadata loaders & complete RAM inventory + units collection scanner (bypasses virtual scroll limits)
local cachedGcPortals = {}
local cachedGcItems = {}
local cachedGcUnits = {}
local cachedTraitRerolls = nil
local cachedTotalTraitRerolls = nil
local cachedStarRemnants = nil
local cachedBattlePass = nil
local cachedTowerData = nil
local cachedActiveTowerRoom = nil
local cachedActiveEventFloor = nil
local cachedActiveArenaFloor = nil
local cachedProfileCur = {}

local function readTowerGuiInfo()
    local info = {}
    pcall(function()
        local pg = LocalPlayer and LocalPlayer:FindFirstChild("PlayerGui")
        if not pg then return end
        local itUi = pg:FindFirstChild("InfiniteTowerUI")
        local ls = itUi and itUi:FindFirstChild("LevelSelect")
        local top = ls and ls:FindFirstChild("Top")
        local topTitle = top and top:FindFirstChild("Title")
        if topTitle and topTitle:IsA("TextLabel") then
            local txt = tostring(topTitle.Text or ""):gsub("<[^>]+>", "")
            local sMatch = txt:match("%((Season%s*%d+)%)") or txt:match("(Season%s*%d+)")
            if sMatch then info.season = sMatch end
        end

        local rkUi = pg:FindFirstChild("InfinityCastleRankingUI")
        local m1 = rkUi and rkUi:FindFirstChild("Main")
        local m2 = m1 and m1:FindFirstChild("Main")
        local sc = m2 and m2:FindFirstChild("Scroll")
        local yr = sc and sc:FindFirstChild("YourRanking")
        if yr then
            local frVal = yr:FindFirstChild("FurthestRoom") and yr.FurthestRoom:FindFirstChild("V") and yr.FurthestRoom.V:FindFirstChild("V")
            if frVal and frVal:IsA("TextLabel") then
                local rNum = tonumber(tostring(frVal.Text):match("%d+"))
                if rNum and rNum > 0 then info.gui_room = rNum end
            end
            local rtVal = yr:FindFirstChild("RankTitle") and yr.RankTitle:FindFirstChild("V") and yr.RankTitle.V:FindFirstChild("V")
            if rtVal and rtVal:IsA("TextLabel") then
                local t = tostring(rtVal.Text or ""):gsub("<[^>]+>", ""):match("^%s*(.-)%s*$")
                if t ~= "" and t ~= "???" then info.rank_title = t end
            end
            local rkVal = yr:FindFirstChild("Ranking") and yr.Ranking:FindFirstChild("V") and yr.Ranking.V:FindFirstChild("V")
            if rkVal and rkVal:IsA("TextLabel") then
                local p = tostring(rkVal.Text or ""):gsub("<[^>]+>", ""):match("^%s*(.-)%s*$")
                if p ~= "" and p ~= "???" then info.rank_pct = p end
            end
        end

        local evUi = pg:FindFirstChild("EventTowerUI")
        if evUi then
            local evLs = evUi:FindFirstChild("LevelSelect")
            local evTop = evLs and evLs:FindFirstChild("Top")
            local evTitle = evTop and evTop:FindFirstChild("Title")
            if evTitle and evTitle:IsA("TextLabel") then
                local en = tostring(evTitle.Text or ""):gsub("<[^>]+>", ""):gsub("%s+", " "):match("^%s*(.-)%s*$")
                if en ~= "" and en ~= "???" then info.event_name = en end
            end

            local evInfo = evLs and evLs:FindFirstChild("InfoFrame")
            local evStats = evInfo and evInfo:FindFirstChild("Stats")
            local evWorld = evStats and evStats:FindFirstChild("World")
            if evWorld and evWorld:IsA("TextLabel") then
                local ew = tostring(evWorld.Text or ""):gsub("<[^>]+>", ""):match("^%s*(.-)%s*$")
                local ewl = ew:lower()
                if ew ~= "" and ew ~= "???" and ewl ~= "placeholder" and not ewl:find("^loading") then
                    info.event_world = ew
                end
            end

            local evLb = evUi:FindFirstChild("InfiniteLeaderboard")
            local evRk = evLb and evLb:FindFirstChild("Ranking")
            local evWrap = evRk and evRk:FindFirstChild("Wrapper")
            local evFrame = evWrap and evWrap:FindFirstChild("Frame")
            if evFrame then
                local efr = evFrame:FindFirstChild("FurthestRoom") and evFrame.FurthestRoom:FindFirstChild("V")
                if efr and efr:IsA("TextLabel") then
                    local ecNum = tonumber(tostring(efr.Text):match("%d+"))
                    if ecNum and ecNum >= 0 then info.event_cleared = ecNum end
                end
                local erp = evFrame:FindFirstChild("Ranking") and evFrame.Ranking:FindFirstChild("V")
                if erp and erp:IsA("TextLabel") then
                    local p = tostring(erp.Text or ""):gsub("<[^>]+>", ""):match("^%s*(.-)%s*$")
                    local pl = p:lower()
                    if p ~= "" and p ~= "???" and pl ~= "placeholder" and not pl:find("^loading") then
                        info.event_rank_pct = p
                    end
                end
                local ert = evFrame:FindFirstChild("RankTitle") and evFrame.RankTitle:FindFirstChild("V")
                if ert and ert:IsA("TextLabel") then
                    local r = tostring(ert.Text or ""):gsub("<[^>]+>", ""):match("^%s*(.-)%s*$")
                    local rl = r:lower()
                    if r ~= "" and r ~= "???" and rl ~= "placeholder" and not rl:find("^loading") then
                        info.event_rank = r
                    end
                end
            end
        end

        -- Heaven's Stadium Daily Boost & Host Keys (UPD 21.6.0)
        -- Only read Lobby GUIs; Dungeon contains uninitialized template mockups ("Today:", "2 / 2 Host Keys")
        if game.PlaceId == 8304191830 then
            local survUi = pg:FindFirstChild("ArenaSurvivalLobbies")
            local survToday = survUi and survUi:FindFirstChild("Holder") and survUi.Holder:FindFirstChild("Today")
            local survTitle = survToday and survToday:FindFirstChild("Title")
            local survInitialized = survTitle and survTitle:IsA("TextLabel")
                and tostring(survTitle.Text or ""):lower():find("daily boost") ~= nil
            if survToday and survInitialized then
                local keysFrame = survToday:FindFirstChild("Keys")
                local keysTitle = keysFrame and keysFrame:FindFirstChild("Title")
                if keysTitle and keysTitle:IsA("TextLabel") then
                    local kt = tostring(keysTitle.Text or ""):gsub("<[^>]+>", "")
                    local kCur, kMax = kt:match("(%d+)%s*/%s*(%d+)")
                    local kMaxNum = tonumber(kMax)
                    if kCur and kMaxNum and kMaxNum >= 14 then
                        info.arena_keys = tonumber(kCur)
                        info.arena_keys_max = kMaxNum
                    end
                end
                local keysSub = keysFrame and keysFrame:FindFirstChild("Sub")
                if keysSub and keysSub:IsA("TextLabel") then
                    local ks = tostring(keysSub.Text or ""):gsub("<[^>]+>", "")
                    local rate = ks:match("%+(%d+)%s*/%s*day")
                    if rate then info.arena_keys_rate = tonumber(rate) end
                    if ks:lower():find("max rate") then info.arena_keys_max_rate = true end
                end
                local bonusFrame = survToday:FindFirstChild("Bonus")
                local bCount = bonusFrame and bonusFrame:FindFirstChild("Count")
                if bCount and bCount:IsA("TextLabel") then
                    local bc = tostring(bCount.Text or ""):gsub("<[^>]+>", ""):match("^%s*(.-)%s*$")
                    if bc ~= "" and bc:lower() ~= "placeholder" then
                        info.arena_boost_label = bc
                    end
                end
                local bCap = bonusFrame and bonusFrame:FindFirstChild("Caption")
                if bCap and bCap:IsA("TextLabel") then
                    local capLow = tostring(bCap.Text or ""):gsub("<[^>]+>", ""):lower()
                    if capLow:find("used up") then
                        info.arena_boost_used = true
                    elseif capLow:find("available") or capLow:find("ready") then
                        info.arena_boost_used = false
                    end
                end
            end

            if info.arena_boost_used == nil then
                local mainArena = pg:FindFirstChild("ArenaMain")
                local mainToday = mainArena and mainArena:FindFirstChild("Holder") and mainArena.Holder:FindFirstChild("Today")
                local mainTitle = mainToday and mainToday:FindFirstChild("Title")
                local mainInit = mainTitle and mainTitle:IsA("TextLabel")
                    and tostring(mainTitle.Text or ""):lower():find("daily boost") ~= nil
                local bCap = mainInit and mainToday:FindFirstChild("Bonus") and mainToday.Bonus:FindFirstChild("Caption")
                if bCap and bCap:IsA("TextLabel") then
                    local capLow = tostring(bCap.Text or ""):gsub("<[^>]+>", ""):lower()
                    if capLow:find("used up") then
                        info.arena_boost_used = true
                    end
                end
            end
        end
    end)
    return info
end
local lastGcScanAt = 0
local lastGcComplete = false
local cachedUnitDefs = nil
local lastUnitDefsTry = 0
local cachedItemDefs = nil
local lastItemDefsTry = 0
local cachedTraitDefs = nil
local lastTraitDefsTry = 0
local cachedBattlePassDefs = nil
local lastBattlePassDefsTry = 0
local cachedGameplaySettings = nil
local lastGameplaySettingsTry = 0
local cachedKnownUnitNames = nil
local cachedTraitByImage = nil
local lastTraitByImageTry = 0
local cachedGcRefs = nil
local lastSentItemsSig = ""
local lastSentUnitsSig = ""
local lastFullItemsAt = 0
local lastFullUnitsAt = 0

local function prettifyItemId(idStr)
    local clean = tostring(idStr or ""):gsub("^portal_item__", ""):gsub("^portal_", ""):gsub("_", " ")
    clean = clean:gsub("(%a)([%w']*)", function(a, b) return a:upper() .. b end)
    if clean:lower():find("skypiea") then return "Sky Portal" end
    if clean:lower():find("summer2 secret") then return "Explosion Mage's Portal" end
    if not clean:lower():find("portal") then clean = clean .. " Portal" end
    return clean
end

local function prettifyId(idStr)
    local clean = tostring(idStr or ""):gsub("_", " ")
    clean = clean:gsub("(%a)([%w']*)", function(a, b) return a:upper() .. b end)
    return clean
end

local function getUnitDefs()
    if cachedUnitDefs ~= nil then return cachedUnitDefs end
    local now = os.time()
    if (now - lastUnitDefsTry) < 5 then return {} end
    lastUnitDefsTry = now
    local loaded = {}
    pcall(function()
        local data = ReplicatedStorage:FindFirstChild("src") and ReplicatedStorage.src:FindFirstChild("Data")
        local uMod = data and data:FindFirstChild("Units")
        if uMod then
            local ok, res = pcall(require, uMod)
            if ok and type(res) == "table" and next(res) ~= nil then
                loaded = res
            end
        end
    end)
    if next(loaded) ~= nil then
        cachedUnitDefs = loaded
        cachedKnownUnitNames = nil
        return cachedUnitDefs
    end
    return {}
end

local function getKnownUnitNames()
    if cachedKnownUnitNames ~= nil then return cachedKnownUnitNames end
    local defs = getUnitDefs()
    if next(defs) == nil then return {} end
    local names = {}
    for _, def in pairs(defs) do
        if type(def) == "table" and type(def.name) == "string" then
            names[def.name:lower()] = true
        end
    end
    if next(names) ~= nil then
        cachedKnownUnitNames = names
    end
    return names
end

local function getItemDefs()
    if cachedItemDefs ~= nil then return cachedItemDefs end
    local now = os.time()
    if (now - lastItemDefsTry) < 5 then return {} end
    lastItemDefsTry = now
    local loaded = {}
    pcall(function()
        local data = ReplicatedStorage:FindFirstChild("src") and ReplicatedStorage.src:FindFirstChild("Data")
        local iMod = data and data:FindFirstChild("Items")
        if iMod then
            local ok, res = pcall(require, iMod)
            if ok and type(res) == "table" and next(res) ~= nil then
                loaded = res
            end
        end
    end)
    if next(loaded) ~= nil then
        cachedItemDefs = loaded
        return cachedItemDefs
    end
    return {}
end

local function getTraitDefs()
    if cachedTraitDefs ~= nil then return cachedTraitDefs end
    local now = os.time()
    if (now - lastTraitDefsTry) < 5 then return {} end
    lastTraitDefsTry = now
    local loaded = {}
    pcall(function()
        local data = ReplicatedStorage:FindFirstChild("src") and ReplicatedStorage.src:FindFirstChild("Data")
        local trMod = data and data:FindFirstChild("Traits")
        if trMod then
            local ok, res = pcall(require, trMod)
            if ok and type(res) == "table" and type(res.info) == "table" and next(res.info) ~= nil then
                loaded = res.info
            end
        end
    end)
    if next(loaded) ~= nil then
        cachedTraitDefs = loaded
        return cachedTraitDefs
    end
    return {}
end

local function getBattlePassDefs()
    if cachedBattlePassDefs ~= nil then return cachedBattlePassDefs end
    local now = os.time()
    if (now - lastBattlePassDefsTry) < 5 then return {} end
    lastBattlePassDefsTry = now
    local loaded = {}
    pcall(function()
        local data = ReplicatedStorage:FindFirstChild("src") and ReplicatedStorage.src:FindFirstChild("Data")
        local bpMod = data and data:FindFirstChild("BattlePass")
        if bpMod then
            local ok, res = pcall(require, bpMod)
            if ok and type(res) == "table" and next(res) ~= nil then
                loaded = res
            end
        end
    end)
    if next(loaded) ~= nil then
        cachedBattlePassDefs = loaded
        return cachedBattlePassDefs
    end
    return {}
end

local function getGameplaySettings()
    if cachedGameplaySettings ~= nil then return cachedGameplaySettings end
    local now = os.time()
    if (now - lastGameplaySettingsTry) < 5 then return {} end
    lastGameplaySettingsTry = now
    local loaded = {}
    pcall(function()
        local data = ReplicatedStorage:FindFirstChild("src") and ReplicatedStorage.src:FindFirstChild("Data")
        local gsMod = data and data:FindFirstChild("GameplaySettings")
        if gsMod then
            local ok, res = pcall(require, gsMod)
            if ok and type(res) == "table" and next(res) ~= nil then
                loaded = res
            end
        end
    end)
    if next(loaded) ~= nil then
        cachedGameplaySettings = loaded
        return cachedGameplaySettings
    end
    return {}
end

local function normalizeTraitKey(rawTrait)
    local low = tostring(rawTrait or ""):lower()
    if low == "ethereal" then return "celestial"
    elseif low == "neuroplasticity" then return "adept"
    elseif low == "superior" then return "vigorous"
    elseif low == "nimble" then return "swift"
    elseif low == "marksman" then return "range"
    end
    return low
end

local function classifyItemCategory(itemId, dispName, itemDef, rawEntry)
    local idLow = tostring(itemId or ""):lower()
    local nameLow = tostring(dispName or ""):lower()
    local grp = type(itemDef) == "table" and tostring(itemDef.item_group or ""):lower() or ""

    if grp == "portals" or idLow:find("portal") or nameLow:find("portal") then
        return "portal"
    end
    if type(rawEntry) == "table" then
        local udata = rawget(rawEntry, "_unique_item_data")
        if type(udata) == "table" and rawget(udata, "_unique_relic_data") then
            return "relic"
        end
    end
    if grp == "relics" or idLow:find("^artifact_") or idLow:find("relic") or nameLow:find("relic") then
        return "relic"
    end
    if grp == "skins" or idLow:find("_skin$") then
        return "skin"
    end
    if grp == "keys" or idLow:find("^key_") or idLow:find("^lucy_key") or idLow == "dungeon_key" or idLow:find("^raid_ticket") or nameLow:find("key ") then
        return "key"
    end
    if grp == "xp food" or idLow:find("_xp") or idLow == "senzu_bean" or idLow == "hxh_fish" or idLow == "aot_fluid" or idLow == "soul_candy" or idLow == "dressrosa_grapes" or idLow == "cupcake" then
        return "xp_food"
    end
    if grp == "stars" or idLow:find("^starfruit") or idLow:find("^capsule_") or idLow:find("^star_remnant") or nameLow:find("star fruit") or nameLow:find("star remnant") then
        return "star"
    end
    if grp == "boosts" or idLow == "luckpotion" or idLow == "shinypotion" or nameLow:find("potion") then
        return "boost"
    end
    if grp == "gifts" or idLow:find("^gift__") or idLow == "christmas_present" or idLow:find("^easter_egg") then
        return "gift"
    end
    if grp == "materials" or idLow:find("^reroll_") or idLow == "summon_ticket" or idLow == "swordsmith_dawn_coin" then
        return "material"
    end
    if grp == "arena charms" then
        return "charm"
    end
    if grp == "arena" then
        return "arena"
    end
    if grp == "defenses" or grp == "charms" or grp == "emotes" or grp == "maps" then
        return "other"
    end
    return "material"
end

local function inferRarityFallback(rawName, idName)
    local low = (tostring(rawName or "") .. " " .. tostring(idName or "")):lower()
    if low:find("secret") or low:find("explosion") or low:find("demon") or low:find("perfect") or low:find("conqueror") or low:find("compass") or low:find("divine") then
        return "Secret"
    elseif low:find("portal") or low:find("cube") or low:find("remnant") or low:find("reroll") or low:find("key") or low:find("orb") or low:find("ball") or low:find("staff") or low:find("wings") or low:find("dawn") or low:find("charm") then
        return "Mythic"
    else
        return "common"
    end
end

local function scanGcFullInventoryIfDue(force)
    if type(getgc) ~= "function" then return nil end
    local now = os.time()
    local hasCached = (next(cachedGcPortals) ~= nil or next(cachedGcItems) ~= nil or #cachedGcUnits > 0 or lastGcComplete)
    local minCooldown = force and 2 or 35
    if (now - lastGcScanAt) < minCooldown and hasCached then
        return {
            portals = cachedGcPortals,
            items = cachedGcItems,
            units = cachedGcUnits,
            traitRerolls = cachedTraitRerolls,
            totalTraitRerolls = cachedTotalTraitRerolls,
            starRemnants = cachedStarRemnants,
            battlePass = cachedBattlePass,
            towerData = cachedTowerData,
            profileCur = cachedProfileCur,
            complete = lastGcComplete,
        }
    end
    lastGcScanAt = now

    local unitDefs = getUnitDefs()
    local itemDefs = getItemDefs()
    local traitDefs = getTraitDefs()

    local ok, result = pcall(function()
        local refsValid = type(cachedGcRefs) == "table"
            and type(cachedGcRefs.profileTable) == "table"
            and type(rawget(cachedGcRefs.profileTable, "inventory")) == "table"
            and (os.time() - (cachedGcRefs.scannedAt or 0)) < 600

        local nameById
        local profileTable
        local bestUniqueContainer
        local bestNormalContainer
        local bestUnitContainer
        local bpTierArrays
        local bpNamedContainers

        if refsValid then
            nameById = cachedGcRefs.nameById or {}
            profileTable = cachedGcRefs.profileTable
            bestUniqueContainer = cachedGcRefs.bestUniqueContainer
            bestNormalContainer = cachedGcRefs.bestNormalContainer
            bestUnitContainer = cachedGcRefs.bestUnitContainer
            bpTierArrays = cachedGcRefs.bpTierArrays or {}
            bpNamedContainers = cachedGcRefs.bpNamedContainers or {}
        else
            nameById = {}
            profileTable = nil
            bestUniqueContainer = nil
            local bestUniqueCount = 0
            bestNormalContainer = nil
            bestUnitContainer = nil
            local bestUnitCount = 0
            bpTierArrays = {}
            bpNamedContainers = {}

            for gcIdx, t in ipairs(getgc(true)) do
                if gcIdx % 10000 == 0 then
                    task.wait()
                end
                if type(t) == "table" then
                    if rawget(t, "Eclipse Portal") or rawget(t, "Sky Portal") or rawget(t, "Lotus Scepter") then
                        for dispName, itemId in pairs(t) do
                            if type(dispName) == "string" and type(itemId) == "string" then
                                nameById[itemId] = dispName
                            end
                        end
                    elseif type(rawget(t, "inventory")) == "table" and type(rawget(t, "collection")) == "table" and (rawget(t, "gold_amount") ~= nil or rawget(t, "gem_amount") ~= nil) then
                        profileTable = t
                    elseif rawget(t, "fairy_tail_shard") and rawget(t, "arrancar_mask") and type(rawget(t, "fairy_tail_shard")) == "number" then
                        bestNormalContainer = t
                    elseif type(rawget(t, "sniper_december")) == "table" or type(rawget(t, "silver_christmas")) == "table" or type(rawget(t, "mana_october")) == "table" or type(rawget(t, "trion_november")) == "table" or type(rawget(t, "flower_june")) == "table" then
                        table.insert(bpNamedContainers, t)
                    else
                        local v1 = rawget(t, 1)
                        if type(v1) == "table" and rawget(v1, "xp_required") ~= nil and rawget(v1, "normal_reward") ~= nil then
                            table.insert(bpTierArrays, t)
                        end
                        local k, firstVal = next(t)
                        if k ~= nil and type(firstVal) == "table" then
                            if rawget(firstVal, "item_id") and (rawget(firstVal, "uuid") or rawget(firstVal, "_unique_item_data")) then
                                local cnt = 0
                                for _ in pairs(t) do cnt = cnt + 1 end
                                if cnt > bestUniqueCount then
                                    bestUniqueCount = cnt
                                    bestUniqueContainer = t
                                end
                            elseif rawget(firstVal, "unit_id") and rawget(firstVal, "uuid") then
                                local cnt = 0
                                for _ in pairs(t) do cnt = cnt + 1 end
                                if cnt > bestUnitCount then
                                    bestUnitCount = cnt
                                    bestUnitContainer = t
                                end
                            end
                        end
                    end
                end
            end

            if type(profileTable) == "table" then
                cachedGcRefs = {
                    profileTable = profileTable,
                    nameById = nameById,
                    bestUniqueContainer = bestUniqueContainer,
                    bestNormalContainer = bestNormalContainer,
                    bestUnitContainer = bestUnitContainer,
                    bpTierArrays = bpTierArrays,
                    bpNamedContainers = bpNamedContainers,
                    scannedAt = os.time(),
                }
            end
        end

        local invTable = profileTable and rawget(profileTable, "inventory") or nil
        local uniqueContainer = (type(invTable) == "table" and type(rawget(invTable, "unique_items")) == "table") and rawget(invTable, "unique_items") or bestUniqueContainer
        local normalContainer = (type(invTable) == "table" and type(rawget(invTable, "normal_items")) == "table") and rawget(invTable, "normal_items") or bestNormalContainer

        local portalsMap = {}
        local itemsMap = {}
        local seenUuid = {}

        if type(uniqueContainer) == "table" then
            for key, entry in pairs(uniqueContainer) do
                if type(entry) == "table" then
                    local itemId = rawget(entry, "item_id")
                    local uid = tostring(rawget(entry, "uuid") or key)
                    if type(itemId) == "string" and not seenUuid[uid] then
                        seenUuid[uid] = true
                        local def = itemDefs[itemId]
                        local dispName = (type(def) == "table" and def.name) or nameById[itemId] or prettifyId(itemId)
                        local udata = rawget(entry, "_unique_item_data")
                        if type(udata) == "string" then
                            local decOk, dec = pcall(HttpService.JSONDecode, HttpService, udata)
                            udata = decOk and dec or nil
                        end
                        local cat = classifyItemCategory(itemId, dispName, def, entry)

                        if cat == "portal" then
                            if dispName == prettifyId(itemId) then
                                dispName = prettifyItemId(itemId)
                            end
                            local pdata = type(udata) == "table" and rawget(udata, "_unique_portal_data") or nil
                            local depth = type(pdata) == "table" and tonumber(rawget(pdata, "portal_depth")) or nil
                            local tierStr = depth and ("T" .. tostring(depth)) or "T0"
                            local hearts = type(pdata) == "table" and tonumber(rawget(pdata, "_host_star_remnants")) or nil
                            local multVal = type(pdata) == "table" and (tonumber(rawget(pdata, "_portal_reward_scale")) or tonumber(rawget(pdata, "difficulty_scale"))) or nil
                            local multStr = (multVal and multVal > 1) and ("x" .. string.format("%.1f", multVal)) or nil
                            local ctl = type(pdata) == "table" and rawget(pdata, "_ctl") or nil
                            local lvMods = type(ctl) == "table" and rawget(ctl, "_levelmodifiers") or nil
                            local modCount = type(lvMods) == "table" and #lvMods or 0

                            local low = (dispName .. " " .. itemId):lower()
                            local rarity = (type(def) == "table" and def.rarity) or ((low:find("secret") or low:find("explosion") or low:find("demon")) and "Secret" or "Mythic")

                            local gkey = dispName .. "_" .. tierStr
                            if not portalsMap[gkey] then
                                portalsMap[gkey] = {
                                    name = dispName,
                                    amount = 0,
                                    rarity = rarity,
                                    category = "portal",
                                    tier = tierStr,
                                    hearts = hearts,
                                    multiplier = multStr,
                                    mod_count = modCount > 0 and modCount or nil,
                                }
                            end
                            portalsMap[gkey].amount = portalsMap[gkey].amount + 1
                        else
                            local rarity = (type(def) == "table" and def.rarity) or inferRarityFallback(dispName, itemId)
                            local gkey = cat .. "::" .. dispName .. "::" .. rarity
                            if not itemsMap[gkey] then
                                itemsMap[gkey] = {
                                    name = dispName,
                                    amount = 0,
                                    rarity = rarity,
                                    category = cat,
                                }
                            end
                            itemsMap[gkey].amount = itemsMap[gkey].amount + 1
                        end
                    end
                end
            end
        end

        if type(normalContainer) == "table" then
            for itemId, rawQty in pairs(normalContainer) do
                local qty = tonumber(rawQty)
                if type(itemId) == "string" and qty and qty > 0 and not itemId:find("__MOCK") then
                    local def = itemDefs[itemId]
                    local dispName = (type(def) == "table" and def.name) or nameById[itemId] or prettifyId(itemId)
                    local rarity = (type(def) == "table" and def.rarity) or inferRarityFallback(dispName, itemId)
                    local cat = classifyItemCategory(itemId, dispName, def, nil)
                    if cat ~= "portal" then
                        local gkey = cat .. "::" .. dispName .. "::" .. rarity
                        if not itemsMap[gkey] then
                            itemsMap[gkey] = {
                                name = dispName,
                                amount = 0,
                                rarity = rarity,
                                category = cat,
                            }
                        end
                        itemsMap[gkey].amount = itemsMap[gkey].amount + qty
                    end
                end
            end
        end

        local equippedSet = {}
        local col = profileTable and rawget(profileTable, "collection") or nil
        if type(col) == "table" then
            local eq = rawget(col, "equipped_units")
            if type(eq) == "table" then
                for ek, ev in pairs(eq) do
                    if type(ev) == "string" then
                        equippedSet[ev] = true
                    elseif type(ek) == "string" and ev then
                        equippedSet[ek] = true
                    end
                end
            end
        end

        local unitsGrouped = {}
        if type(bestUnitContainer) == "table" then
            local seenUnitUuid = {}
            for key, entry in pairs(bestUnitContainer) do
                if type(entry) == "table" then
                    local unitId = rawget(entry, "unit_id")
                    local uid = tostring(rawget(entry, "uuid") or key)
                    if type(unitId) == "string" and not seenUnitUuid[uid] then
                        seenUnitUuid[uid] = true
                        local def = unitDefs[unitId]
                        local uName = (type(def) == "table" and def.name) or prettifyId(unitId)
                        local uRarity = (type(def) == "table" and def.rarity) or "Mythic"
                        local isShiny = (rawget(entry, "shiny") == true)
                        local xpVal = tonumber(rawget(entry, "xp")) or 0
                        local lvlVal = tonumber(rawget(entry, "level"))
                        if not lvlVal and xpVal <= 0 then
                            lvlVal = 1
                        end
                        local isEq = equippedSet[uid] == true

                        local rawTrait = rawget(entry, "trait")
                        local traitTier = nil
                        local traitsTbl = rawget(entry, "traits")
                        if not rawTrait and type(traitsTbl) == "table" then
                            local t1 = rawget(traitsTbl, "1") or rawget(traitsTbl, 1)
                            if type(t1) ~= "table" then
                                local _, firstTr = next(traitsTbl)
                                t1 = firstTr
                            end
                            if type(t1) == "table" then
                                rawTrait = rawget(t1, "trait")
                                traitTier = tonumber(rawget(t1, "tier")) or rawget(t1, "tier")
                            end
                        end

                        local traitNorm = rawTrait and normalizeTraitKey(rawTrait) or nil
                        local tInfo = rawTrait and traitDefs[tostring(rawTrait)] or nil
                        local traitDisplay = (type(tInfo) == "table" and tInfo.name) or (traitNorm and prettifyId(traitNorm)) or nil

                        local gkey = table.concat({
                            uName,
                            isShiny and "S" or "N",
                            traitNorm or "",
                            tostring(traitTier or ""),
                            isEq and "E" or "U",
                        }, "|")
                        local grp = unitsGrouped[gkey]
                        if not grp then
                            grp = {
                                id = unitId,
                                name = uName,
                                rarity = uRarity,
                                shiny = isShiny,
                                trait = traitNorm,
                                trait_name = traitDisplay,
                                trait_tier = traitTier and tostring(traitTier) or nil,
                                equipped = isEq,
                                level = lvlVal,
                                max_xp = math.floor(xpVal),
                                amount = 0,
                            }
                            unitsGrouped[gkey] = grp
                        end
                        grp.amount = grp.amount + 1
                        if math.floor(xpVal) > (grp.max_xp or 0) then
                            grp.max_xp = math.floor(xpVal)
                        end
                        if lvlVal and (not grp.level or lvlVal > grp.level) then
                            grp.level = lvlVal
                        end
                    end
                end
            end
        end

        local unitsList = {}
        for _, u in pairs(unitsGrouped) do
            table.insert(unitsList, u)
        end
        local rarityRank = { Secret = 1, Exclusive = 2, Mythic = 3, Legendary = 4, Epic = 5, Rare = 6, Common = 7 }
        table.sort(unitsList, function(a, b)
            if a.equipped ~= b.equipped then return a.equipped end
            local ra = rarityRank[a.rarity] or 9
            local rb = rarityRank[b.rarity] or 9
            if ra ~= rb then return ra < rb end
            if a.shiny ~= b.shiny then return a.shiny end
            if (a.max_xp or 0) ~= (b.max_xp or 0) then return (a.max_xp or 0) > (b.max_xp or 0) end
            return a.name < b.name
        end)

        local profileCur = {}
        local starRemSummary = nil
        local battlePassSummary = nil
        local totalTraitRerollsVal = nil

        if type(normalContainer) == "table" then
            local sLim = tonumber(rawget(normalContainer, "star_remnant_limited")) or 0
            local sReg = tonumber(rawget(normalContainer, "star_remnant")) or 0
            starRemSummary = { total = sLim + sReg, limited = sLim, regular = sReg }
        end

        local gsSettings = getGameplaySettings()
        local haCfg = type(gsSettings.HEAVENS_ARENA) == "table" and gsSettings.HEAVENS_ARENA or {}

        if type(profileTable) == "table" then
            local pg = tonumber(rawget(profileTable, "gem_amount"))
            local pgo = tonumber(rawget(profileTable, "gold_amount"))
            if pg then profileCur["Gems"] = pg end
            if pgo then profileCur["Gold"] = pgo end
            totalTraitRerollsVal = tonumber(rawget(profileTable, "total_trait_rerolls"))
            local resTbl = rawget(profileTable, "resources")
            local candiesKey = (type(haCfg.candies_resource) == "string" and haCfg.candies_resource) or "HalloweenCandies"
            if type(resTbl) == "table" then
                for rk, rv in pairs(resTbl) do
                    local num = tonumber(rv)
                    if type(rk) == "string" and string.sub(rk, 1, 1) ~= "_" and num then
                        if rk == "SummerPearls" then profileCur["Summer Pearls"] = num
                        elseif rk == "AprilCoins" then profileCur["Dawn Coins"] = num
                        elseif rk == candiesKey or rk == "HalloweenCandies" then profileCur["Stadium Candies"] = num
                        elseif rk == "HolidayStars" then profileCur["Holiday Stars"] = num
                        else profileCur[rk] = num end
                    end
                end
            end

            -- Parse Battle Pass progress & seasons
            local bpData = rawget(profileTable, "battlepass_data")
            if type(bpData) == "table" then
                local seasonsList = {}
                local bestSeason = nil

                local function countClaimed(tbl)
                    if type(tbl) ~= "table" then return 0, {} end
                    local c = 0
                    local map = {}
                    for ck, cv in pairs(tbl) do
                        if cv then
                            c = c + 1
                            map[tostring(ck)] = true
                        end
                    end
                    return c, map
                end

                for sid, sdata in pairs(bpData) do
                    if type(sid) == "string" and type(sdata) == "table" then
                        local xpNum = tonumber(rawget(sdata, "xp")) or 0
                        local hasPrem = rawget(sdata, "has_premium") == true
                        local ct = rawget(sdata, "claimed_tiers")
                        local normCnt, normMap = countClaimed(type(ct) == "table" and rawget(ct, "normal") or nil)
                        local premCnt, premMap = countClaimed(type(ct) == "table" and rawget(ct, "premium") or nil)
                        local entry = {
                            id = sid,
                            name = prettifyId(sid),
                            xp = math.floor(xpNum),
                            has_premium = hasPrem,
                            normal_claimed = normCnt,
                            premium_claimed = premCnt,
                            normMap = normMap,
                            premMap = premMap,
                        }
                        if xpNum > 0 or hasPrem or normCnt > 0 then
                            table.insert(seasonsList, {
                                id = entry.id,
                                name = entry.name,
                                xp = entry.xp,
                                has_premium = entry.has_premium,
                                normal_claimed = entry.normal_claimed,
                                premium_claimed = entry.premium_claimed,
                            })
                        end
                        if not bestSeason or entry.xp > bestSeason.xp or (entry.xp == bestSeason.xp and entry.normal_claimed > bestSeason.normal_claimed) then
                            bestSeason = entry
                        end
                    end
                end

                table.sort(seasonsList, function(a, b) return a.xp > b.xp end)

                -- Prefer GameplaySettings.CURRENT_BATTLEPASS (e.g. sniper_december) over older seasons with higher XP
                local curBpId = type(gsSettings.CURRENT_BATTLEPASS) == "string" and gsSettings.CURRENT_BATTLEPASS or nil
                if curBpId and type(bpData[curBpId]) == "table" then
                    local sd = bpData[curBpId]
                    local xpNum = tonumber(rawget(sd, "xp")) or 0
                    local hasPrem = rawget(sd, "has_premium") == true
                    local ct = rawget(sd, "claimed_tiers")
                    local normCnt, normMap = countClaimed(type(ct) == "table" and rawget(ct, "normal") or nil)
                    local premCnt, premMap = countClaimed(type(ct) == "table" and rawget(ct, "premium") or nil)
                    bestSeason = {
                        id = curBpId,
                        name = prettifyId(curBpId),
                        xp = math.floor(xpNum),
                        has_premium = hasPrem,
                        normal_claimed = normCnt,
                        premium_claimed = premCnt,
                        normMap = normMap,
                        premMap = premMap,
                    }
                end

                if bestSeason then
                    -- Prefer ReplicatedStorage.src.Data.BattlePass directly; fallback to GC containers
                    local bpDefs = getBattlePassDefs()
                    local tierMap = nil
                    local totalTiersDef = nil
                    local bpDefEntry = bpDefs[bestSeason.id]
                    if type(bpDefEntry) == "table" then
                        if type(bpDefEntry.tiers) == "table" then tierMap = bpDefEntry.tiers end
                        totalTiersDef = tonumber(bpDefEntry.total_tiers)
                    end
                    if not tierMap then
                        for _, nc in ipairs(bpNamedContainers) do
                            local sd = rawget(nc, bestSeason.id)
                            if type(sd) == "table" then
                                if type(rawget(sd, "tiers")) == "table" then tierMap = rawget(sd, "tiers")
                                elseif type(rawget(sd, 1)) == "table" and rawget(rawget(sd, 1), "xp_required") ~= nil then tierMap = sd end
                                if tierMap then break end
                            end
                        end
                    end
                    if not tierMap and #bpTierArrays == 1 then
                        tierMap = bpTierArrays[1]
                    end

                    local function describeReward(rw)
                        if type(rw) ~= "table" then return nil end
                        if tonumber(rw.gems) then return "Gems x" .. tostring(rw.gems) end
                        if tonumber(rw.gold) then return "Gold x" .. tostring(rw.gold) end
                        local rwType = rawget(rw, "type")
                        local params = rawget(rw, "params")
                        if type(rwType) == "string" and type(params) == "table" then
                            local pAmt = tonumber(rawget(params, "amount")) or 1
                            if rwType == "resource" then
                                local rName = tostring(rawget(params, "resource") or "Resource")
                                return pAmt > 1 and (rName .. " x" .. tostring(pAmt)) or rName
                            elseif rwType == "traits" then
                                return "Trait Reroll x" .. tostring(pAmt)
                            elseif rwType == "item" then
                                local iid = rawget(params, "item_id")
                                if type(iid) == "string" then
                                    local d = itemDefs[iid]
                                    local nm = (type(d) == "table" and d.name) or nameById[iid] or prettifyId(iid)
                                    return pAmt > 1 and (nm .. " x" .. tostring(pAmt)) or nm
                                end
                            elseif rwType == "unit" then
                                local uid = rawget(params, "unit_id")
                                if type(uid) == "string" then
                                    local d = unitDefs[uid]
                                    local nm = (type(d) == "table" and d.name) or prettifyId(uid)
                                    return pAmt > 1 and (nm .. " x" .. tostring(pAmt)) or nm
                                end
                            end
                        end
                        local iid = rawget(rw, "item_id")
                        local uid = rawget(rw, "unit_id")
                        local amt = tonumber(rawget(rw, "amount")) or 1
                        if type(iid) == "string" then
                            local d = itemDefs[iid]
                            local nm = (type(d) == "table" and d.name) or nameById[iid] or prettifyId(iid)
                            return amt > 1 and (nm .. " x" .. tostring(amt)) or nm
                        elseif type(uid) == "string" then
                            local d = unitDefs[uid]
                            local nm = (type(d) == "table" and d.name) or prettifyId(uid)
                            return amt > 1 and (nm .. " x" .. tostring(amt)) or nm
                        end
                        return nil
                    end

                    local maxLvl = totalTiersDef or 50
                    local unlockedLvl = math.max(bestSeason.normal_claimed, bestSeason.premium_claimed)
                    local parsedTiers = {}
                    if type(tierMap) == "table" then
                        local maxIdx = 0
                        for k, _ in pairs(tierMap) do
                            local kn = tonumber(k)
                            if kn and kn > maxIdx then maxIdx = kn end
                        end
                        if maxIdx > 0 then
                            maxLvl = math.max(totalTiersDef or 0, maxIdx)
                            local calcUnlocked = 0
                            for idx = 1, maxIdx do
                                local tObj = tierMap[idx] or tierMap[tostring(idx)]
                                if type(tObj) == "table" then
                                    local xReq = tonumber(rawget(tObj, "xp_required")) or 0
                                    if bestSeason.xp >= xReq then
                                        calcUnlocked = idx
                                    end
                                    table.insert(parsedTiers, {
                                        tier = idx,
                                        xp_req = xReq,
                                        normal = describeReward(rawget(tObj, "normal_reward")),
                                        premium = describeReward(rawget(tObj, "premium_reward")),
                                        n_claimed = bestSeason.normMap[tostring(idx)] == true,
                                        p_claimed = bestSeason.premMap[tostring(idx)] == true,
                                    })
                                end
                            end
                            if calcUnlocked > unlockedLvl then
                                unlockedLvl = calcUnlocked
                            end
                        end
                    end

                    battlePassSummary = {
                        season_id = bestSeason.id,
                        season_name = bestSeason.name,
                        xp = bestSeason.xp,
                        has_premium = bestSeason.has_premium,
                        level = unlockedLvl,
                        max_level = maxLvl,
                        normal_claimed = bestSeason.normal_claimed,
                        premium_claimed = bestSeason.premium_claimed,
                        tiers = parsedTiers,
                        seasons = seasonsList,
                    }
                end
            end
        end

        local towerSummary = nil
        local guiTower = readTowerGuiInfo()
        local infRoom = nil
        local eventFloors = nil
        local dungeonDepth = nil

        local arenaFloor, arenaBest, arenaHp, arenaMaxHp, arenaSr = nil, nil, nil, nil, nil
        local arenaKeys, arenaKeysMax, arenaKeysRate, arenaKeysMaxRate = nil, nil, nil, nil
        local arenaBoostUsed, arenaBoostLabel, arenaResetAt = nil, nil, nil
        local arenaSrCap = tonumber(haCfg and haCfg.star_remnant_daily_cap) or nil
        local arenaMaxFloor = tonumber(haCfg and haCfg.max_floor) or nil

        local osNow = os.time()
        local osDay = math.floor(osNow / 86400)

        if profileTable then
            local ha = rawget(profileTable, "_heavens_arena")
            if type(ha) == "table" then
                arenaFloor = tonumber(rawget(ha, "f"))
                arenaBest = tonumber(rawget(ha, "b"))
                arenaHp = tonumber(rawget(ha, "hp"))
                local rdVal = tonumber(rawget(ha, "rd"))
                arenaSr = tonumber(rawget(ha, "sr"))
                if rdVal and rdVal < osDay then
                    arenaSr = 0
                end
                local mLvl = tonumber(rawget(ha, "m")) or 0
                local baseHp = tonumber(haCfg and haCfg.base_hp) or 100
                local hpPerLvl = tonumber(haCfg and haCfg.max_health_per_level) or 10
                arenaMaxHp = baseHp + mLvl * hpPerLvl

                -- Daily reset is UTC midnight (matches ArenaSurvivalLobbies.Holder.Today.Resets)
                arenaResetAt = (osDay + 1) * 86400

                -- Daily Boost status (prefer live GUI caption, fallback to profile day stamp)
                if guiTower.arena_boost_used ~= nil then
                    arenaBoostUsed = guiTower.arena_boost_used
                else
                    local dVal = tonumber(rawget(ha, "d"))
                    if dVal then arenaBoostUsed = (dVal >= osDay) end
                end
                arenaBoostLabel = guiTower.arena_boost_label or "x3 Candies & Odds"

                -- Host Keys & daily rate (prefer live Survival Lobby GUI when present)
                arenaKeys = guiTower.arena_keys ~= nil and guiTower.arena_keys or tonumber(rawget(ha, "k"))
                arenaKeysMax = guiTower.arena_keys_max or tonumber(haCfg and haCfg.survival_key_bank) or 56
                arenaKeysRate = guiTower.arena_keys_rate
                arenaKeysMaxRate = guiTower.arena_keys_max_rate

                if (not arenaKeysRate) and type(haCfg) == "table" and type(haCfg.survival_key_tiers) == "table" and arenaBest then
                    local bestRate = nil
                    local maxTierRate = 0
                    for _, tier in pairs(haCfg.survival_key_tiers) do
                        if type(tier) == "table" then
                            local fromF = tonumber(rawget(tier, "from")) or 0
                            local tKeys = tonumber(rawget(tier, "keys")) or 0
                            if tKeys > maxTierRate then maxTierRate = tKeys end
                            if arenaBest >= fromF and (not bestRate or tKeys > bestRate) then
                                bestRate = tKeys
                            end
                        end
                    end
                    if bestRate then
                        arenaKeysRate = bestRate
                        if maxTierRate > 0 then
                            arenaKeysMaxRate = (bestRate >= maxTierRate)
                        end
                    end
                end
            end

            local ld = rawget(profileTable, "level_data")
            local it = type(ld) == "table" and rawget(ld, "infinite_tower") or nil
            if type(it) == "table" then
                local fr = tonumber(rawget(it, "floor_reached"))
                if fr and fr > 0 then infRoom = fr end
            end

            local etf = rawget(profileTable, "_event_tower_floors")
            if type(etf) == "table" then
                for k, v in pairs(etf) do
                    local fv = tonumber(v)
                    if type(k) == "string" and fv and fv > 0 then
                        eventFloors = eventFloors or {}
                        eventFloors[k] = fv
                    end
                end
            end

            local dd = rawget(profileTable, "dungeon_data")
            if type(dd) == "table" and rawget(dd, "_started") then
                local dn = tonumber(rawget(dd, "depth")) or tonumber(rawget(dd, "floor")) or tonumber(rawget(dd, "room"))
                if dn and dn > 0 then dungeonDepth = dn end
            end
        end

        local finalRoom = infRoom or guiTower.gui_room
        local evCleared = guiTower.event_cleared
        if not evCleared and type(eventFloors) == "table" then
            for _, fv in pairs(eventFloors) do
                if type(fv) == "number" and (not evCleared or fv > evCleared) then
                    evCleared = fv
                end
            end
        end
        if finalRoom or eventFloors or evCleared or guiTower.event_name or dungeonDepth or arenaFloor or arenaBest then
            towerSummary = {
                infinite_room = finalRoom,
                season = guiTower.season,
                rank_title = guiTower.rank_title,
                rank_pct = guiTower.rank_pct,
                event_floors = eventFloors,
                event_name = guiTower.event_name,
                event_world = guiTower.event_world,
                event_cleared = evCleared,
                event_rank_pct = guiTower.event_rank_pct,
                event_rank = guiTower.event_rank,
                dungeon_depth = dungeonDepth,
                arena_floor = arenaFloor,
                arena_best = arenaBest,
                arena_hp = arenaHp,
                arena_max_hp = arenaMaxHp,
                arena_sr = arenaSr,
                arena_sr_cap = arenaSrCap,
                arena_max_floor = arenaMaxFloor,
                arena_keys = arenaKeys,
                arena_keys_max = arenaKeysMax,
                arena_keys_rate = arenaKeysRate,
                arena_keys_max_rate = arenaKeysMaxRate,
                arena_boost_used = arenaBoostUsed,
                arena_boost_label = arenaBoostLabel,
                arena_reset_at = arenaResetAt,
            }
        end

        return {
            portals = portalsMap,
            items = itemsMap,
            units = unitsList,
            traitRerolls = profileTable and tonumber(rawget(profileTable, "trait_reroll_tokens")) or nil,
            totalTraitRerolls = totalTraitRerollsVal,
            starRemnants = starRemSummary,
            battlePass = battlePassSummary,
            towerData = towerSummary,
            profileCur = profileCur,
            hasUniqueContainer = (type(uniqueContainer) == "table"),
            complete = (type(normalContainer) == "table" and next(itemsMap) ~= nil),
        }
    end)

    if ok and result then
        if result.hasUniqueContainer or next(result.portals) ~= nil then cachedGcPortals = result.portals end
        if next(result.items) ~= nil then cachedGcItems = result.items end
        if #result.units > 0 then cachedGcUnits = result.units end
        if result.traitRerolls ~= nil then cachedTraitRerolls = result.traitRerolls end
        if result.totalTraitRerolls ~= nil then cachedTotalTraitRerolls = result.totalTraitRerolls end
        if result.starRemnants ~= nil then cachedStarRemnants = result.starRemnants end
        if result.battlePass ~= nil then cachedBattlePass = result.battlePass end
        if type(result.towerData) == "table" then
            local mergedTower = {}
            if type(cachedTowerData) == "table" then
                for k, v in pairs(cachedTowerData) do mergedTower[k] = v end
            end
            for k, v in pairs(result.towerData) do
                if v ~= nil then mergedTower[k] = v end
            end
            cachedTowerData = mergedTower
        end
        if type(result.profileCur) == "table" and next(result.profileCur) ~= nil then
            cachedProfileCur = result.profileCur
        end
        lastGcComplete = result.complete == true
        return {
            portals = cachedGcPortals,
            items = cachedGcItems,
            units = cachedGcUnits,
            traitRerolls = cachedTraitRerolls,
            totalTraitRerolls = cachedTotalTraitRerolls,
            starRemnants = cachedStarRemnants,
            battlePass = cachedBattlePass,
            towerData = cachedTowerData,
            profileCur = cachedProfileCur,
            complete = lastGcComplete,
        }
    end
    return nil
end

-- Scan inventory items from PlayerGui.items.grid.List.Outer.ItemFrames (preserves previously viewed tabs like Portals vs Items)
local cachedCategoryItems = { portal = {}, item = {} }

local function readUsefulItems(allowGcScan)
    local seenPortal = false
    local seenItem = false
    local counts = { portal = {}, item = {} }
    local itemDefs = getItemDefs()

    local function addItem(rawName, amt, idName, extra)
        if not rawName or type(rawName) ~= "string" then return end
        local trimmed = rawName:match("^%s*(.-)%s*$")
        if not trimmed or #trimmed == 0 then return end
        local low = trimmed:lower()
        if low == "portals" or low == "item" or low == "items" or low == "item name" then
            return
        end
        local def = idName and itemDefs[idName] or nil
        local cat = classifyItemCategory(idName, trimmed, def, nil)
        if cat == "portal" then seenPortal = true else seenItem = true end
        local key = trimmed .. (extra and extra.tier and ("_" .. extra.tier) or "")
        if not counts[cat == "portal" and "portal" or "item"][key] then
            counts[cat == "portal" and "portal" or "item"][key] = {
                name = trimmed,
                amount = 0,
                rarity = (type(def) == "table" and def.rarity) or inferRarityFallback(trimmed, idName),
                category = cat,
                tier = extra and extra.tier or nil,
                hearts = extra and extra.hearts or nil,
                multiplier = extra and extra.multiplier or nil,
                mods = extra and extra.mods or nil,
            }
        end
        local bucket = counts[cat == "portal" and "portal" or "item"][key]
        bucket.amount = bucket.amount + (tonumber(amt) or 1)
    end

    pcall(function()
        local pg = LocalPlayer:FindFirstChild("PlayerGui")
        local itemsGui = pg and pg:FindFirstChild("items")
        local grid = itemsGui and itemsGui:FindFirstChild("grid")
        local list = grid and grid:FindFirstChild("List")
        local outer = list and list:FindFirstChild("Outer")
        local itemFrames = outer and outer:FindFirstChild("ItemFrames")
        if itemFrames then
            for _, frame in ipairs(itemFrames:GetChildren()) do
                if frame:IsA("GuiObject") and frame.Visible then
                    local nameLbl = frame:FindFirstChild("name") or frame:FindFirstChild("Title")
                    local mainFrame = frame:FindFirstChild("Main")
                    local qtyLbl = (mainFrame and mainFrame:FindFirstChild("Quantity")) or frame:FindFirstChild("Quantity") or frame:FindFirstChild("Amount")
                    if nameLbl and nameLbl:IsA("TextLabel") and #nameLbl.Text > 0 then
                        local q = 1
                        if qtyLbl and qtyLbl:IsA("TextLabel") then
                            q = tonumber((qtyLbl.Text:gsub("[^%d]", ""))) or 1
                        end
                        local extra = {}
                        -- Extract portal tier (T1..T10) & optional metadata if present on frame
                        local tierMatch = nameLbl.Text:match("[Tt](%d+)") or frame.Name:match("[Tt](%d+)")
                        local enhLbl = mainFrame and mainFrame:FindFirstChild("EnhanceLevel")
                        if not tierMatch and enhLbl and enhLbl:IsA("TextLabel") then
                            tierMatch = enhLbl.Text:match("[Tt](%d+)")
                        end
                        local tierLbl = frame:FindFirstChild("Tier", true)
                        if not tierMatch and tierLbl and tierLbl:IsA("TextLabel") then
                            tierMatch = tierLbl.Text:match("(%d+)")
                        end
                        if tierMatch then
                            extra.tier = "T" .. tierMatch
                        end
                        local livesLbl = frame:FindFirstChild("Lives", true) or frame:FindFirstChild("Hearts", true)
                        if livesLbl and livesLbl:IsA("TextLabel") then
                            extra.hearts = tonumber((livesLbl.Text:gsub("[^%d]", "")))
                        end
                        local multLbl = frame:FindFirstChild("Multiplier", true) or frame:FindFirstChild("RewardMultiplier", true)
                        if multLbl and multLbl:IsA("TextLabel") and #multLbl.Text > 0 then
                            extra.multiplier = multLbl.Text
                        end
                        addItem(nameLbl.Text, q, frame.Name, extra)
                    end
                end
            end
        end
    end)

    local gcRes = nil
    if allowGcScan then
        gcRes = scanGcFullInventoryIfDue(false)
    elseif next(cachedGcItems) ~= nil or next(cachedGcPortals) ~= nil then
        gcRes = { portals = cachedGcPortals, items = cachedGcItems, units = cachedGcUnits, complete = lastGcComplete }
    end

    if gcRes and (next(gcRes.portals) ~= nil or gcRes.complete) then
        cachedCategoryItems.portal = gcRes.portals
        seenPortal = true
    elseif seenPortal and next(counts.portal) ~= nil then
        cachedCategoryItems.portal = counts.portal
    end

    local isComplete = false
    if gcRes and gcRes.complete and next(gcRes.items) ~= nil then
        cachedCategoryItems.item = gcRes.items
        seenItem = true
        isComplete = true
    elseif seenItem then
        cachedCategoryItems.item = counts.item
    end

    local list = {}
    for _, v in pairs(cachedCategoryItems.portal) do
        table.insert(list, v)
    end
    for _, v in pairs(cachedCategoryItems.item) do
        table.insert(list, v)
    end
    return list, (seenPortal or seenItem), (gcRes and gcRes.units or cachedGcUnits), isComplete
end

-- Read equipped 6-unit team from PlayerGui.spawn_units.Lives.Frame.Units (slots 1..6)
local function readEquippedTeam()
    local team = {}
    pcall(function()
        if not cachedTraitByImage then
            local now = os.time()
            if (now - lastTraitByImageTry) >= 5 then
                lastTraitByImageTry = now
                local loadedTraits = {}
                local pkg = ReplicatedStorage:FindFirstChild("packages")
                local assets = pkg and pkg:FindFirstChild("assets")
                local gui = assets and assets:FindFirstChild("gui")
                local traitIcons = gui and gui:FindFirstChild("TraitIcons")
                if traitIcons then
                    for _, child in ipairs(traitIcons:GetChildren()) do
                        if child:IsA("ImageLabel") and #child.Image > 0 then
                            loadedTraits[child.Image] = child.Name:lower()
                        end
                    end
                end
                if next(loadedTraits) ~= nil then
                    cachedTraitByImage = loadedTraits
                end
            end
        end
        local traitByImage = cachedTraitByImage or {}

        local pg = LocalPlayer:FindFirstChild("PlayerGui")
        local su = pg and pg:FindFirstChild("spawn_units")
        local lives = su and su:FindFirstChild("Lives")
        local frame = lives and lives:FindFirstChild("Frame")
        local units = frame and frame:FindFirstChild("Units")
        if not units then return end

        for slot = 1, 6 do
            local slotObj = units:FindFirstChild(tostring(slot))
            if slotObj and slotObj:IsA("GuiObject") and slotObj.Visible then
                local nameLbl = slotObj:FindFirstChild("name", true)
                local unitName = (nameLbl and nameLbl:IsA("TextLabel") and nameLbl.Text) or ""
                if #unitName > 0 and unitName ~= "Unit" and unitName ~= "Empty" then
                    local lvl = slotObj:GetAttribute("Level")
                    if not lvl then
                        local lvlLbl = slotObj:FindFirstChild("Level", true) or slotObj:FindFirstChild("Lvl", true)
                        if lvlLbl and lvlLbl:IsA("TextLabel") then
                            lvl = tonumber((lvlLbl.Text:gsub("[^%d]", "")))
                        end
                    end
                    local costLbl = slotObj:FindFirstChild("text", true) or slotObj:FindFirstChild("cost", true)
                    local costVal = (costLbl and costLbl:IsA("TextLabel") and costLbl.Text ~= "9999") and tonumber((costLbl.Text:gsub("[^%d]", ""))) or nil
                    local traitName = slotObj:GetAttribute("Trait")
                    if not traitName then
                        for _, desc in ipairs(slotObj:GetDescendants()) do
                            if desc:IsA("ImageLabel") and desc.Visible and traitByImage[desc.Image] then
                                traitName = traitByImage[desc.Image]
                                break
                            end
                        end
                    end
                    table.insert(team, {
                        slot = slot,
                        name = unitName,
                        level = lvl,
                        cost = costVal,
                        trait = traitName and tostring(traitName):lower() or nil,
                    })
                end
            end
        end
    end)
    return team
end

-- Detect current game state (Lobby vs Farming + Wave/Map + Dungeon Depth)
local function detectState()
    local isLobby = (game.PlaceId == 8304191830)
    local status = isLobby and "lobby" or "farming"
    local mode = isLobby and "Lobby" or "Match"
    local mapName = isLobby and "Main Lobby" or "In-Game"
    local waveStr = "-"

    pcall(function()
        local waveVal = Workspace:FindFirstChild("_wave_num", true) or Workspace:FindFirstChild("Wave", true)
        if waveVal and waveVal:IsA("ValueBase") and tonumber(waveVal.Value) and tonumber(waveVal.Value) > 0 then
            waveStr = "Wave " .. tostring(waveVal.Value)
        end
        local mapAttr = Workspace:GetAttribute("MapName") or Workspace:GetAttribute("LevelName")
        if mapAttr then mapName = tostring(mapAttr) end
        local modeAttr = Workspace:GetAttribute("GameMode") or Workspace:GetAttribute("Mode")
        if modeAttr then mode = tostring(modeAttr) end

        -- Read from PlayerGui.Waves.HealthBar when in-game
        local pg = LocalPlayer:FindFirstChild("PlayerGui")
        local waves = pg and pg:FindFirstChild("Waves")
        local hb = waves and waves:FindFirstChild("HealthBar")
        if hb then
            local wn = hb:FindFirstChild("WaveNumber")
            if waveStr == "-" and wn and wn:IsA("TextLabel") then
                local wNum = tonumber((wn.Text:gsub("[^%d]", "")))
                if wNum and wNum > 0 then
                    waveStr = "Wave " .. tostring(wNum)
                end
            end
        end
        local lt = hb and hb:FindFirstChild("LevelTitle")
        if lt then
            local mLbl = lt:FindFirstChild("Map")
            local lLbl = lt:FindFirstChild("Level")
            if lLbl and lLbl:IsA("TextLabel") and #lLbl.Text > 0 then
                local lvlTxt = lLbl.Text
                local lowLvl = lvlTxt:lower()
                local roomNum = tonumber(lowLvl:match("room%s*(%d+)"))
                local floorNum = tonumber(lowLvl:match("floor%s*(%d+)"))
                local mTxt = (mLbl and mLbl:IsA("TextLabel") and mLbl.Text or ""):lower()
                if lowLvl:find("dungeon") or lowLvl:find("depth") then
                    mode = "Dungeon"
                elseif lowLvl:find("stadium") or lowLvl:find("arena") or lowLvl:find("fight:%s*floor") or lowLvl:find("climb:%s*floor") or mTxt:find("stadium") or mTxt:find("arena") then
                    mode = "Heaven's Stadium"
                    if floorNum and floorNum > 0 then cachedActiveArenaFloor = floorNum end
                elseif lowLvl:find("infinity mansion") or lowLvl:find("infinite tower") or lowLvl:find("infinity castle") or (roomNum and not lowLvl:find("dungeon")) then
                    mode = "Infinity Tower"
                    if roomNum and roomNum > 0 then cachedActiveTowerRoom = roomNum end
                elseif lowLvl:find("misty") or lowLvl:find("event tower") or (floorNum and floorNum > 0) then
                    mode = "Event Tower"
                    if floorNum and floorNum > 0 then cachedActiveEventFloor = floorNum end
                elseif lowLvl:find("portal") then
                    mode = "Portal"
                end
                mapName = lvlTxt
            elseif mLbl and mLbl:IsA("TextLabel") and #mLbl.Text > 0 then
                mapName = mLbl.Text
            end
        end
    end)

    if status == "lobby" then
        cachedActiveTowerRoom = nil
        cachedActiveEventFloor = nil
        cachedActiveArenaFloor = nil
    end

    return status, mode, mapName, waveStr
end

-- Wait for _stats + RAM inventory to load before taking initial match baseline
local _, statsReady = readCurrencies()
local matchStartTime = os.time()
local sentForCurrentMatch = false
local matchBaseline = {
    currencies = {},
    itemsByName = {},
    unitsByName = {},
    traitRerolls = nil,
    hasItems = false,
    hasUnits = false,
}

-- Shared helper: build normalized inventory + currency + unit snapshot
local function takeInventorySnapshot(forceGc)
    local cur, ready = readCurrencies()
    local gcObj = scanGcFullInventoryIfDue(forceGc == true)
    if gcObj and type(gcObj.profileCur) == "table" then
        for k, v in pairs(gcObj.profileCur) do
            if cur[k] == nil or (cur[k] == 0 and v > 0) then
                cur[k] = v
                ready = true
            end
        end
    end

    local endItemsList = nil
    local imap = {}
    local anyItem = false
    if gcObj then
        endItemsList = {}
        for _, it in pairs(gcObj.portals or {}) do
            table.insert(endItemsList, it)
            if it.name and tonumber(it.amount) then
                anyItem = true
                local prev = imap[it.name]
                if not prev then
                    imap[it.name] = { amount = it.amount, category = it.category or "portal", rarity = it.rarity or "Mythic" }
                else
                    prev.amount = prev.amount + it.amount
                end
            end
        end
        for _, it in pairs(gcObj.items or {}) do
            if it.name and it.name:lower():find("dawn coin") then
                cur["Dawn Coins"] = it.amount
            end
            table.insert(endItemsList, it)
            if it.name and tonumber(it.amount) then
                anyItem = true
                local prev = imap[it.name]
                if not prev then
                    imap[it.name] = { amount = it.amount, category = it.category or "material", rarity = it.rarity or "Legendary" }
                else
                    prev.amount = prev.amount + it.amount
                end
            end
        end
    end

    local umap = {}
    local hasUnits = false
    if gcObj and type(gcObj.units) == "table" and #gcObj.units > 0 then
        hasUnits = true
        for _, u in ipairs(gcObj.units) do
            if u.name and tonumber(u.amount) then
                local prev = umap[u.name]
                if not prev then
                    umap[u.name] = { amount = u.amount, rarity = u.rarity or "Mythic" }
                else
                    prev.amount = prev.amount + u.amount
                end
            end
        end
    end

    return {
        currencies = cur,
        ready = ready,
        gcObj = gcObj,
        traitRerolls = gcObj and gcObj.traitRerolls or nil,
        itemsByName = imap,
        unitsByName = umap,
        hasItems = (gcObj and gcObj.complete and anyItem) == true,
        hasUnits = hasUnits,
        endItemsList = endItemsList,
    }
end

-- Shared helper: diff two snapshots into cleaned rewards array + seen names map
-- Includes baseline completeness guards so partial GC scans never dump inventory into run_logs
local function countMapKeys(tbl)
    if type(tbl) ~= "table" then return 0 end
    local n = 0
    for _ in pairs(tbl) do n = n + 1 end
    return n
end

local function computeSnapshotRewards(beforeSnap, afterSnap)
    local rewards = {}
    local seenRewardNames = {}
    if not beforeSnap or not afterSnap then
        return rewards, seenRewardNames
    end

    if beforeSnap.ready ~= false and afterSnap.ready then
        for k, endVal in pairs(afterSnap.currencies or {}) do
            if string.sub(k, 1, 1) ~= "_" then
                local baseVal = beforeSnap.currencies and beforeSnap.currencies[k]
                if baseVal ~= nil then
                    local diff = endVal - baseVal
                    local kLow = k:lower()
                    local isHugeInitialJump = (baseVal == 0 and endVal >= 50000)
                        or (baseVal == 0 and not kLow:find("ticket") and not kLow:find("cand") and endVal >= 10000)
                    if diff > 0 and not isHugeInitialJump then
                        seenRewardNames[kLow] = true
                        table.insert(rewards, {
                            name = k,
                            amount = diff,
                            category = "currency",
                            rarity = kLow:find("dawn") and "Mythic" or "common"
                        })
                    end
                end
            end
        end
    end

    if beforeSnap.traitRerolls ~= nil and afterSnap.traitRerolls ~= nil then
        local rrDiff = afterSnap.traitRerolls - beforeSnap.traitRerolls
        if rrDiff > 0 and rrDiff < 500 then
            seenRewardNames["trait reroll"] = true
            table.insert(rewards, {
                name = "Trait Reroll",
                amount = rrDiff,
                category = "material",
                rarity = "Mythic"
            })
        end
    end

    if beforeSnap.hasItems and afterSnap.hasItems then
        local beforeCount = countMapKeys(beforeSnap.itemsByName)
        local afterCount = countMapKeys(afterSnap.itemsByName)
        local itemsCompleteRatio = (afterCount < 10) or (beforeCount >= afterCount * 0.65)
        if itemsCompleteRatio then
            local candItems = {}
            for dispName, info in pairs(afterSnap.itemsByName or {}) do
                local baseAmt = (beforeSnap.itemsByName and beforeSnap.itemsByName[dispName] and beforeSnap.itemsByName[dispName].amount) or 0
                local diff = info.amount - baseAmt
                local low = dispName:lower()
                local isCurrencyLikeJump = (baseAmt == 0 and diff >= 10000
                    and (low:find("pearl") or low:find("cand") or low:find("dawn coin") or low:find("holiday star")))
                local isPortalDump = (baseAmt == 0 and info.category == "portal" and diff >= 5)
                if diff > 0 and not seenRewardNames[low] and not low:find("dawn coin") and not isCurrencyLikeJump and not isPortalDump then
                    table.insert(candItems, {
                        name = dispName,
                        amount = diff,
                        category = info.category,
                        rarity = info.rarity,
                        low = low,
                    })
                end
            end
            if #candItems <= 15 then
                for _, c in ipairs(candItems) do
                    seenRewardNames[c.low] = true
                    table.insert(rewards, {
                        name = c.name,
                        amount = c.amount,
                        category = c.category,
                        rarity = c.rarity
                    })
                end
            end
        end
    end

    if beforeSnap.hasUnits and afterSnap.hasUnits then
        local beforeUCount = countMapKeys(beforeSnap.unitsByName)
        local afterUCount = countMapKeys(afterSnap.unitsByName)
        local unitsCompleteRatio = (afterUCount < 10) or (beforeUCount >= afterUCount * 0.65)
        if unitsCompleteRatio then
            local candUnits = {}
            for uName, info in pairs(afterSnap.unitsByName or {}) do
                local baseAmt = (beforeSnap.unitsByName and beforeSnap.unitsByName[uName] and beforeSnap.unitsByName[uName].amount) or 0
                local diff = info.amount - baseAmt
                local low = uName:lower()
                if diff > 0 and not seenRewardNames[low] and not (baseAmt == 0 and diff >= 5) then
                    table.insert(candUnits, {
                        name = uName,
                        amount = diff,
                        category = "unit",
                        rarity = info.rarity,
                        low = low,
                    })
                end
            end
            if #candUnits <= 15 then
                for _, c in ipairs(candUnits) do
                    seenRewardNames[c.low] = true
                    table.insert(rewards, {
                        name = c.name,
                        amount = c.amount,
                        category = "unit",
                        rarity = c.rarity
                    })
                end
            end
        end
    end

    return rewards, seenRewardNames
end

local function captureMatchBaseline(forceScan)
    local snap = takeInventorySnapshot(forceScan == true)
    if snap.ready then
        statsReady = true
        matchBaseline.currencies = snap.currencies
        matchBaseline.ready = true
    end
    if snap.traitRerolls ~= nil then
        matchBaseline.traitRerolls = snap.traitRerolls
    end
    if snap.hasItems then
        matchBaseline.itemsByName = snap.itemsByName
        matchBaseline.hasItems = true
    end
    if snap.hasUnits then
        matchBaseline.unitsByName = snap.unitsByName
        matchBaseline.hasUnits = true
    end
end

captureMatchBaseline(true)

-- 1. Heartbeat loop (every 45s) + Fast watcher when Items GUI is open
local lastQuickSync = 0

local function attachProfileMetadata(cur, gcObj)
    local rr = (type(gcObj) == "table" and gcObj.traitRerolls ~= nil) and gcObj.traitRerolls or cachedTraitRerolls
    local totRr = (type(gcObj) == "table" and gcObj.totalTraitRerolls ~= nil) and gcObj.totalTraitRerolls or cachedTotalTraitRerolls
    local srem = (type(gcObj) == "table" and type(gcObj.starRemnants) == "table") and gcObj.starRemnants or cachedStarRemnants
    local bp = (type(gcObj) == "table" and type(gcObj.battlePass) == "table") and gcObj.battlePass or cachedBattlePass
    local tw = (type(gcObj) == "table" and type(gcObj.towerData) == "table") and gcObj.towerData or cachedTowerData

    if rr ~= nil then cur["Trait Reroll"] = rr end
    if totRr ~= nil then cur["_total_trait_rerolls"] = totRr end
    if type(srem) == "table" then
        cur["Star Remnant"] = srem.total or 0
        cur["_star_remnant_limited"] = srem.limited or 0
        cur["_star_remnant_regular"] = srem.regular or 0
    end
    if type(bp) == "table" then
        cur["_battlepass"] = bp
    end
    if type(tw) == "table" or cachedActiveTowerRoom or cachedActiveEventFloor or cachedActiveArenaFloor then
        local towerOut = {}
        if type(tw) == "table" then
            for k, v in pairs(tw) do towerOut[k] = v end
        else
            local guiTower = readTowerGuiInfo()
            if guiTower.gui_room then towerOut.infinite_room = guiTower.gui_room end
            if guiTower.season then towerOut.season = guiTower.season end
            if guiTower.rank_title then towerOut.rank_title = guiTower.rank_title end
            if guiTower.rank_pct then towerOut.rank_pct = guiTower.rank_pct end
            if guiTower.event_name then towerOut.event_name = guiTower.event_name end
            if guiTower.event_world then towerOut.event_world = guiTower.event_world end
            if guiTower.event_cleared ~= nil then towerOut.event_cleared = guiTower.event_cleared end
            if guiTower.event_rank_pct then towerOut.event_rank_pct = guiTower.event_rank_pct end
            if guiTower.event_rank then towerOut.event_rank = guiTower.event_rank end
        end
        if cachedActiveTowerRoom then towerOut.active_room = cachedActiveTowerRoom end
        if cachedActiveEventFloor then towerOut.active_event_floor = cachedActiveEventFloor end
        if cachedActiveArenaFloor then towerOut.active_arena_floor = cachedActiveArenaFloor end
        if next(towerOut) ~= nil then
            cur["_tower"] = towerOut
        end
    end
end

local function sendHeartbeatNow(itemsList, unitsOverride, completeOverride)
    local status, mode, mapName, waveStr = detectState()
    local cur, ready = readCurrencies()
    if ready and not statsReady then
        captureMatchBaseline(false)
    end
    if ready then
        local usefulItems, gcUnits, gcComplete
        if itemsList then
            usefulItems = itemsList
            gcUnits = unitsOverride or cachedGcUnits
            gcComplete = completeOverride == true
        else
            local _saw
            usefulItems, _saw, gcUnits, gcComplete = readUsefulItems(true)
        end

        for _, it in ipairs(usefulItems) do
            if it.name and it.name:lower():find("dawn coin") then
                cur["Dawn Coins"] = it.amount
            end
        end

        if type(cachedProfileCur) == "table" then
            for k, v in pairs(cachedProfileCur) do
                if type(k) == "string" and string.sub(k, 1, 1) ~= "_" and (cur[k] == nil or (cur[k] == 0 and v > 0)) then
                    cur[k] = v
                end
            end
        end

        attachProfileMetadata(cur, nil)

        if gcComplete and not matchBaseline.hasItems and not sentForCurrentMatch then
            captureMatchBaseline(false)
        end

        local equippedTeam = readEquippedTeam()
        if type(gcUnits) == "table" and #gcUnits > 0 and #equippedTeam > 0 then
            local eqLvlByName = {}
            for _, eq in ipairs(equippedTeam) do
                if eq.name and eq.level then
                    local k = tostring(eq.name):lower()
                    if not eqLvlByName[k] or eq.level > eqLvlByName[k] then
                        eqLvlByName[k] = eq.level
                    end
                end
            end
            for _, u in ipairs(gcUnits) do
                if u.equipped and u.name then
                    local bestEq = eqLvlByName[tostring(u.name):lower()]
                    if bestEq and (not u.level or bestEq > u.level) then
                        u.level = bestEq
                    end
                end
            end
        end

        local nowTs = os.time()
        local forceFullItems = (nowTs - lastFullItemsAt) >= 600
        local forceFullUnits = (nowTs - lastFullUnitsAt) >= 600

        local iParts = {}
        if type(usefulItems) == "table" then
            for _, it in ipairs(usefulItems) do
                table.insert(iParts, (it.category or "i") .. ":" .. tostring(it.name) .. "=" .. tostring(it.amount) .. ":" .. tostring(it.tier or ""))
            end
            table.sort(iParts)
        end
        local curItemsSig = table.concat(iParts, "|")
        local sendItems = (forceFullItems or curItemsSig ~= lastSentItemsSig) and (#iParts > 0 or gcComplete)

        local uParts = {}
        if type(gcUnits) == "table" then
            for _, u in ipairs(gcUnits) do
                table.insert(uParts, tostring(u.name) .. "=" .. tostring(u.amount) .. ":" .. tostring(u.trait or "") .. ":" .. tostring(u.level or "") .. ":" .. (u.equipped and "1" or "0"))
            end
        end
        local curUnitsSig = table.concat(uParts, "|")
        local sendUnits = (forceFullUnits or curUnitsSig ~= lastSentUnitsSig) and #uParts > 0

        postIngest({
            event_type = "heartbeat",
            status = status,
            current_mode = mode,
            current_map = mapName,
            current_wave = waveStr,
            currencies = cur,
            items = sendItems and usefulItems or nil,
            items_complete = sendItems and gcComplete or false,
            units = sendUnits and gcUnits or nil,
            team = equippedTeam
        }, function()
            local okTs = os.time()
            if sendItems then
                lastSentItemsSig = curItemsSig
                lastFullItemsAt = okTs
            end
            if sendUnits then
                lastSentUnitsSig = curUnitsSig
                lastFullUnitsAt = okTs
            end
        end)
    end
end

task.spawn(function()
    while isSessionActive() do
        sendHeartbeatNow(nil, nil, nil)
        task.wait(45)
    end
end)

task.spawn(function()
    while isSessionActive() do
        pcall(function()
            local pg = LocalPlayer:FindFirstChild("PlayerGui")
            local itemsGui = pg and pg:FindFirstChild("items")
            if itemsGui and itemsGui.Enabled and (os.time() - lastQuickSync) >= 4 then
                local itemsList, sawAny, gcUnits, isComplete = readUsefulItems(false)
                if sawAny then
                    local parts = {}
                    for _, it in ipairs(itemsList) do
                        table.insert(parts, (it.category or "i") .. ":" .. tostring(it.name) .. "=" .. tostring(it.amount) .. ":" .. tostring(it.tier or ""))
                    end
                    table.sort(parts)
                    local sig = table.concat(parts, "|")
                    if sig ~= lastSentItemsSig then
                        lastQuickSync = os.time()
                        sendHeartbeatNow(itemsList, gcUnits, isComplete)
                    end
                end
            end
        end)
        task.wait(2.5)
    end
end)

-- 2. ResultsUI & Match Completion Watcher
task.spawn(function()
    local pg = LocalPlayer:WaitForChild("PlayerGui", 15)
    if not pg then return end

    while isSessionActive() do
        pcall(function()
            local resultsUI = pg:FindFirstChild("ResultsUI")
            if resultsUI and resultsUI.Enabled and not sentForCurrentMatch then
                sentForCurrentMatch = true
                -- Wait 3.5s for server to finish crediting _stats & RAM inventory after ResultsUI opens
                task.wait(3.5)
                local duration = math.max(1, os.time() - matchStartTime)
                local curStatus, mode, mapName, curWave = detectState()
                local endSnap = takeInventorySnapshot(true)
                local endCurrencies, endReady = endSnap.currencies, endSnap.ready
                local endGc = endSnap.gcObj
                local endItemsList = endSnap.endItemsList

                matchBaseline.ready = statsReady
                local rewards, seenRewardNames = computeSnapshotRewards(matchBaseline, endSnap)

                -- Scan ResultsUI labels for Win/Lose, LevelName, and genuine UI-only item drops (skip Unit EXP cards)
                local resultStatus = "Win"
                local knownUnitNames = getKnownUnitNames()
                local equippedNamesLower = {}
                for _, eq in ipairs(readEquippedTeam()) do
                    if eq.name then equippedNamesLower[tostring(eq.name):lower()] = true end
                end

                for _, obj in ipairs(resultsUI:GetDescendants()) do
                    if obj:IsA("TextLabel") and obj.Visible and #obj.Text > 0 then
                        local txt = obj.Text
                        local low = txt:lower()
                        if low:find("defeat") or low:find("lose") then
                            resultStatus = "Lose"
                        elseif obj.Name == "LevelName" or obj.Name == "MapName" then
                            if low:find("dungeon") or low:find("depth") then
                                mode = "Dungeon"
                                mapName = txt
                            elseif low:find("portal") or low:find("sky") then
                                mode = "Portal"
                                mapName = txt
                            elseif mode ~= "Portal" and not low:find("ultimate fighting squadron") then
                                mapName = txt
                            end
                        end
                    elseif obj:IsA("Frame") or obj:IsA("ImageButton") or obj:IsA("ImageLabel") then
                        local fullLow = obj:GetFullName():lower()
                        local isUnitExpContainer = fullLow:find("units") or fullLow:find("unitframe") or fullLow:find("character") or fullLow:find("xpbar")
                        if not isUnitExpContainer then
                            -- Only treat as an item drop if it has an explicit item name + quantity label
                            local nLbl = obj:FindFirstChild("name", true) or obj:FindFirstChild("ItemName", true)
                            local qLbl = obj:FindFirstChild("Amount", true) or obj:FindFirstChild("Quantity", true) or obj:FindFirstChild("RewardQuantity", true) or obj:FindFirstChild("Count", true)
                            if nLbl and qLbl and nLbl:IsA("TextLabel") and qLbl:IsA("TextLabel") and #nLbl.Text > 0 and nLbl.Visible then
                                local itemName = nLbl.Text
                                local lowName = itemName:lower():match("^%s*(.-)%s*$")
                                local qtyLow = qLbl.Text:lower()
                                local isExpText = qtyLow:find("xp") or qtyLow:find("exp") or qtyLow:find("lv") or qtyLow:find("/")
                                local isUnitCard = knownUnitNames[lowName] or equippedNamesLower[lowName]
                                local isJunk = isExpText or isUnitCard
                                    or lowName:find("victory") or lowName:find("defeat") or lowName:find("score")
                                    or lowName:find("first completion") or lowName:find("placeholder")
                                    or lowName:find("xp") or lowName:find("exp")
                                    or lowName:find("bonus") or lowName:find("wave") or lowName:find("time")
                                    or lowName:find("damage") or lowName:find("takedown") or lowName:find("kill")
                                    or lowName:find("level")
                                if not isJunk and not seenRewardNames[lowName] then
                                    local amt = tonumber((qLbl.Text:gsub("[^%d]", "")))
                                    if amt and amt > 0 then
                                        local rarity = "Mythic"
                                        if lowName:find("secret") or lowName:find("portal") then rarity = "Secret"
                                        elseif lowName:find("reroll") or lowName:find("chest") then rarity = "Legendary" end
                                        seenRewardNames[lowName] = true
                                        table.insert(rewards, {
                                            name = itemName,
                                            amount = amt,
                                            category = "item",
                                            rarity = rarity
                                        })
                                    end
                                end
                            end
                        end
                    end
                end

                if endReady then
                    attachProfileMetadata(endCurrencies, endGc)
                end

                postIngest({
                    event_type = "run_complete",
                    run_id = generateRunId(),
                    status = curStatus,
                    current_mode = mode,
                    current_map = mapName,
                    current_wave = curWave,
                    mode = mode,
                    map_name = mapName,
                    result = resultStatus,
                    duration_sec = duration,
                    rewards = rewards,
                    currencies = endReady and endCurrencies or nil,
                    items = endItemsList,
                    items_complete = endGc and endGc.complete or false,
                    units = (endGc and type(endGc.units) == "table" and #endGc.units > 0) and endGc.units or nil,
                    team = readEquippedTeam()
                })
            elseif resultsUI and not resultsUI.Enabled and sentForCurrentMatch then
                -- Reset baseline cleanly for next round (Replay pressed)
                sentForCurrentMatch = false
                matchStartTime = os.time()
                captureMatchBaseline(true)
            end
        end)
        task.wait(2)
    end
end)

-- 3. Dungeon Chest Open Watcher (tracks OpenTreasure ChestFrameNormal / ChestFrameRare + RAM loot diff)
local function readDungeonOpenTreasureState(pg)
    local dungeonUI = pg and pg:FindFirstChild("DungeonUI")
    if not dungeonUI or not dungeonUI.Enabled then
        return false, false, nil
    end

    local main = dungeonUI:FindFirstChild("Main")
    local main2 = main and main:FindFirstChild("Main")
    local outer1 = main2 and main2:FindFirstChild("Outer")
    local holder = outer1 and outer1:FindFirstChild("MainHolder")
    local outer2 = holder and holder:FindFirstChild("Outer")
    local openTreasure = outer2 and outer2:FindFirstChild("OpenTreasure")
    if not openTreasure then
        return true, false, nil
    end

    local inset = openTreasure:FindFirstChild("Inset")
    local rows = inset and inset:FindFirstChild("ItemsRows")
    local scroll = rows and rows:FindFirstChild("Scroll")
    if not scroll then
        return true, openTreasure.Visible == true, {}
    end

    local chests = {}
    local function readFrameCount(frame, defaultName)
        if not frame or not frame:IsA("GuiObject") then return end
        local nameLbl = frame:FindFirstChild("ItemName", true)
        local chestName = (nameLbl and nameLbl:IsA("TextLabel") and #nameLbl.Text > 0 and nameLbl.Text:match("^%s*(.-)%s*$")) or defaultName
        local count = 0
        if frame.Visible then
            local fMain = frame:FindFirstChild("Main")
            local ih = fMain and fMain:FindFirstChild("ItemHolder")
            local amtLbl = (ih and ih:FindFirstChild("Amount")) or frame:FindFirstChild("Amount", true)
            if amtLbl and amtLbl:IsA("TextLabel") then
                count = tonumber((amtLbl.Text:gsub("[^%d]", ""))) or 1
            else
                count = 1
            end
        end
        chests[chestName] = (chests[chestName] or 0) + count
    end

    for _, ch in ipairs(scroll:GetChildren()) do
        if ch:IsA("GuiObject") and ch.Name:lower():find("chestframe") then
            local fallback = ch.Name:lower():find("rare") and "Rare Chest" or "Treasure Chest"
            readFrameCount(ch, fallback)
        end
    end

    return true, openTreasure.Visible == true, chests
end

task.spawn(function()
    local pg = LocalPlayer:WaitForChild("PlayerGui", 15)
    if not pg then return end

    local chestBaseline = nil -- { chests = { [name]=num }, snap = snapshot }
    local pendingOpened = nil -- { counts = { [name]=num }, lastAt = os.clock() }

    local function flushPendingChestReport()
        if not pendingOpened or not chestBaseline then
            pendingOpened = nil
            return
        end
        -- Wait briefly if server credit hasn't replicated to RAM yet
        local afterSnap = takeInventorySnapshot(true)
        local rewards = computeSnapshotRewards(chestBaseline.snap, afterSnap)
        if #rewards == 0 then
            task.wait(1.0)
            afterSnap = takeInventorySnapshot(true)
            rewards = computeSnapshotRewards(chestBaseline.snap, afterSnap)
        end

        local parts = {}
        local orderedKeys = { "Rare Chest", "Treasure Chest" }
        local seenK = {}
        for _, okKey in ipairs(orderedKeys) do
            local cnt = pendingOpened.counts[okKey]
            if cnt and cnt > 0 then
                seenK[okKey] = true
                table.insert(parts, okKey .. " x" .. tostring(cnt))
            end
        end
        for k, cnt in pairs(pendingOpened.counts) do
            if not seenK[k] and cnt and cnt > 0 then
                table.insert(parts, k .. " x" .. tostring(cnt))
            end
        end

        if #parts > 0 then
            local chestLabel = table.concat(parts, " • ")
            local curStatus, curMode, curMap, curWave = detectState()
            if afterSnap.ready then
                attachProfileMetadata(afterSnap.currencies, afterSnap.gcObj)
            end

            -- Prevent mid-stage chest opens from being double-counted if ResultsUI fires later without wiping wave drops
            if not sentForCurrentMatch and game.PlaceId ~= 8304191830 then
                for _, rw in ipairs(rewards) do
                    local cat = rw.category
                    local amt = tonumber(rw.amount) or 0
                    if amt > 0 then
                        if cat == "currency" and matchBaseline.currencies[rw.name] ~= nil then
                            matchBaseline.currencies[rw.name] = matchBaseline.currencies[rw.name] + amt
                        elseif rw.name == "Trait Reroll" and matchBaseline.traitRerolls ~= nil then
                            matchBaseline.traitRerolls = matchBaseline.traitRerolls + amt
                        elseif cat == "unit" and matchBaseline.hasUnits then
                            local uEntry = matchBaseline.unitsByName[rw.name]
                            if uEntry then uEntry.amount = uEntry.amount + amt
                            else matchBaseline.unitsByName[rw.name] = { amount = amt, rarity = rw.rarity or "Mythic" } end
                        elseif matchBaseline.hasItems and cat ~= "currency" and rw.name ~= "Trait Reroll" then
                            local iEntry = matchBaseline.itemsByName[rw.name]
                            if iEntry then iEntry.amount = iEntry.amount + amt
                            else matchBaseline.itemsByName[rw.name] = { amount = amt, category = cat or "material", rarity = rw.rarity or "Legendary" } end
                        end
                    end
                end
            end

            postIngest({
                event_type = "run_complete",
                run_id = generateRunId(),
                status = curStatus,
                current_mode = curMode,
                current_map = curMap,
                current_wave = curWave,
                mode = "Dungeon Chest",
                map_name = chestLabel,
                result = "Win",
                duration_sec = 0,
                suppress_discord = true,
                rewards = rewards,
                currencies = afterSnap.ready and afterSnap.currencies or nil,
                items = afterSnap.endItemsList,
                items_complete = afterSnap.gcObj and afterSnap.gcObj.complete or false,
                units = (afterSnap.gcObj and type(afterSnap.gcObj.units) == "table" and #afterSnap.gcObj.units > 0) and afterSnap.gcObj.units or nil,
                team = readEquippedTeam()
            })
        end

        chestBaseline.snap = afterSnap
        pendingOpened = nil
    end

    while isSessionActive() do
        local waitInterval = 1.5
        pcall(function()
            local uiOpen, openTreasureVis, curChests = readDungeonOpenTreasureState(pg)
            if uiOpen and openTreasureVis and type(curChests) == "table" then
                waitInterval = 0.4
                if not chestBaseline then
                    chestBaseline = {
                        chests = curChests,
                        snap = takeInventorySnapshot(true),
                    }
                else
                    local anyDecreased = false
                    local anyIncreased = false
                    for k, prevCount in pairs(chestBaseline.chests) do
                        local curCount = curChests[k] or 0
                        if curCount < prevCount then
                            local diff = prevCount - curCount
                            anyDecreased = true
                            if not pendingOpened then
                                pendingOpened = { counts = {}, lastAt = os.clock() }
                            end
                            pendingOpened.counts[k] = (pendingOpened.counts[k] or 0) + diff
                            pendingOpened.lastAt = os.clock()
                            chestBaseline.chests[k] = curCount
                        elseif curCount > prevCount then
                            anyIncreased = true
                            chestBaseline.chests[k] = curCount
                        end
                    end
                    for k, curCount in pairs(curChests) do
                        if chestBaseline.chests[k] == nil then
                            chestBaseline.chests[k] = curCount
                            if curCount > 0 then anyIncreased = true end
                        end
                    end

                    -- If user gained chests without opening, refresh clean baseline before next open
                    if anyIncreased and not anyDecreased and not pendingOpened then
                        chestBaseline.snap = takeInventorySnapshot(true)
                    end
                end
            else
                -- Keep fast 0.4s polling while flushing any remaining pending chest report
                if pendingOpened then
                    waitInterval = 0.4
                end
                if not uiOpen and not pendingOpened then
                    chestBaseline = nil
                end
            end

            if pendingOpened and (os.clock() - pendingOpened.lastAt) >= 1.6 then
                flushPendingChestReport()
            end
        end)
        task.wait(waitInterval)
    end
end)
