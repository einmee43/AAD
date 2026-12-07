'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bot, KeyRound, RefreshCw, WifiOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import KageBackdrop from '@/components/KageBackdrop';
import { ALL_SHARE_CURRENCIES, type ShareCurrencyKey } from '@/lib/shareConfig';
import {
  getItemCategoryBucket,
  getItemIcon,
  getRarityStyle,
  isJunkReward,
  localUnitPortraitMap,
  normalizeUnitRarityLabel,
  TRAIT_DISPLAY_NAME,
  type BattlePassInfo,
  type CollectionUnit,
  type DashboardClientProps,
  type DashboardVisibility,
  type GroupedCollectionUnit,
  type InventoryTab,
  type ItemCategoryTab,
  type RewardItem,
  type Snapshot,
  type TeamUnit,
  type TowerInfo,
} from '@/lib/aaHelpers';
import { useDashboardData } from '@/hooks/useDashboardData';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import ProfileSidebar from '@/components/dashboard/ProfileSidebar';
import InventoryPanel from '@/components/dashboard/InventoryPanel';
import OverviewTab from '@/components/dashboard/OverviewTab';
import HistoryTab from '@/components/dashboard/HistoryTab';
import ApiKeysTab from '@/components/dashboard/ApiKeysTab';
import ShareModal from '@/components/dashboard/ShareModal';
import UnitModal from '@/components/dashboard/UnitModal';
import BattlePassModal from '@/components/dashboard/BattlePassModal';
import ToastStack from '@/components/dashboard/ToastStack';

type ExtendedDashboardClientProps = DashboardClientProps & {
  expiresAt?: number | null;
};

export default function DashboardClient({
  user,
  readOnly = false,
  shareToken,
  shareLabel,
  initialHours = 24,
  initialShareConfig,
  expiresAt = null,
}: ExtendedDashboardClientProps) {
  const [rawTab, setTab] = useState<'profile' | 'overview' | 'history' | 'keys'>('profile');
  const [theme, setTheme] = useState<'kage' | 'mono'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'mono') {
      return 'mono';
    }
    return 'kage';
  });
  const [hours, setHours] = useState(initialHours);
  const [selectedIdx, setSelectedIdx] = useState(0);

  // Filters & Modals (split search per tab to prevent cross-tab filter leakage)
  const [rawInventoryTab, setInventoryTab] = useState<InventoryTab>('gained');
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'shiny' | 'trait' | 'equipped'>('ALL');
  const [rarityFilter, setRarityFilter] = useState<
    'ALL' | 'Secret' | 'Exclusive' | 'Mythic' | 'Legendary' | 'Epic' | 'Rare'
  >('ALL');
  const [portalKind, setPortalKind] = useState<string>('ALL');
  const [portalTier, setPortalTier] = useState<string>('ALL');
  const [inventorySearch, setInventorySearch] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [selectedUnitModal, setSelectedUnitModal] = useState<GroupedCollectionUnit | null>(null);
  const [showBpModal, setShowBpModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareSelectedBots, setShareSelectedBots] = useState<string[]>([]);
  const [lootViewMode, setLootViewMode] = useState<'total' | 'latest'>('total');
  const [lootScope, setLootScope] = useState<'bot' | 'all'>('bot');
  const [botFilter, setBotFilter] = useState('ALL');
  const [resultFilter, setResultFilter] = useState('ALL');
  const [showAlerts, setShowAlerts] = useState(false);
  const [clearingLogs, setClearingLogs] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Clipboard feedback with cleanup timer
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyText = useCallback((id: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedId(null);
      copyTimerRef.current = null;
    }, 1500);
  }, []);

  const {
    accounts,
    logs,
    logsTruncated,
    snapshots,
    keys,
    shareConfig,
    avatarCache,
    unitIconCache,
    initialLoading,
    refreshing,
    fetchError,
    sessionExpired,
    lastSyncedAt,
    isOffline,
    alerts,
    setAlerts,
    toasts,
    dismissToast,
    pauseToast,
    resumeToast,
    unreadCount,
    setUnreadCount,
    fetchDashboard,
    fetchKeys,
    fetchAvatarForUser,
    fetchMissingUnitIcons,
  } = useDashboardData({
    hours,
    readOnly,
    shareToken,
    initialShareConfig,
  });

  // Theme persistence (synced with app/layout.tsx pre-hydration script)
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'kage' ? 'mono' : 'kage';
      try {
        localStorage.setItem('aa_theme', next);
        localStorage.setItem('nexty_theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const vis = useMemo<DashboardVisibility>(() => {
    if (!readOnly || !shareConfig) {
      return {
        status: true,
        currencies: true,
        gained: true,
        inventory: true,
        units: true,
        battlepass: true,
        tower: true,
        history: true,
        overview: true,
        curSet: new Set<ShareCurrencyKey>(ALL_SHARE_CURRENCIES),
        focusKeywords: [] as string[],
      };
    }
    const sec = new Set(shareConfig.sections);
    return {
      status: sec.has('status'),
      currencies: sec.has('currencies'),
      gained: sec.has('gained'),
      inventory: sec.has('inventory'),
      units: sec.has('units'),
      battlepass: sec.has('battlepass'),
      tower: sec.has('tower'),
      history: sec.has('history'),
      overview: sec.has('overview'),
      curSet: new Set<ShareCurrencyKey>(shareConfig.currencies),
      focusKeywords: shareConfig.focusKeywords,
    };
  }, [readOnly, shareConfig]);

  const tab = useMemo(() => {
    if (rawTab === 'overview' && !vis.overview) return 'profile';
    if (rawTab === 'history' && !vis.history) return 'profile';
    if (rawTab === 'keys' && readOnly) return 'profile';
    return rawTab;
  }, [rawTab, vis.overview, vis.history, readOnly]);

  const allowedInventoryTabs = useMemo<InventoryTab[]>(() => {
    const out: InventoryTab[] = [];
    if (vis.gained) out.push('gained');
    if (vis.inventory) out.push('all');
    if (vis.units) out.push('units', 'team');
    if (vis.inventory) {
      out.push('portals', 'material', 'star', 'relic', 'key', 'skin', 'xp_food', 'other');
    }
    return out;
  }, [vis.gained, vis.inventory, vis.units]);

  const inventoryTab = useMemo<InventoryTab>(
    () =>
      allowedInventoryTabs.includes(rawInventoryTab)
        ? rawInventoryTab
        : allowedInventoryTabs[0] || 'gained',
    [allowedInventoryTabs, rawInventoryTab]
  );

  const activeAccount = accounts[selectedIdx] || accounts[0] || null;

  useEffect(() => {
    return fetchAvatarForUser(activeAccount?.roblox_user_id);
  }, [activeAccount?.roblox_user_id, fetchAvatarForUser]);

  const snapshotMap = useMemo(() => {
    const map = new Map<string, Snapshot>();
    snapshots.forEach((s) => map.set(s.account_id, s));
    return map;
  }, [snapshots]);

  const activeSnap = activeAccount ? snapshotMap.get(activeAccount.id) : undefined;
  const activeCurrencies = useMemo(() => activeSnap?.currencies || {}, [activeSnap]);
  const rawLevel = Number(activeCurrencies['_level']) || 0;
  const rawXp = Number(activeCurrencies['_xp']) || 0;
  const rawMaxXp = Number(activeCurrencies['_max_xp']) || 0;
  const isPlaceholderLvl = rawLevel >= 999 || rawMaxXp === 999999;
  const level = isPlaceholderLvl ? 0 : rawLevel;
  const xp = isPlaceholderLvl ? 0 : rawXp;
  const maxXp = isPlaceholderLvl ? 0 : rawMaxXp;
  const xpPct =
    level > 0 && maxXp > 0
      ? Math.min(100, Math.round((xp / maxXp) * 1000) / 10)
      : level > 0
      ? 100
      : 0;

  const activeTraitRerolls = Number(activeCurrencies['Trait Reroll'] || 0);
  const activeTotalRerolls = Number(activeCurrencies['_total_trait_rerolls'] || 0);
  const activeStarRemLimited = Number(activeCurrencies['_star_remnant_limited'] || 0);
  const activeStarRemRegular = Number(activeCurrencies['_star_remnant_regular'] || 0);
  const activeStarRemnants =
    Number(activeCurrencies['Star Remnant'] || 0) ||
    activeStarRemLimited + activeStarRemRegular;
  const activeBattlePass = (activeCurrencies['_battlepass'] as BattlePassInfo | undefined) || null;
  const activeTower = (activeCurrencies['_tower'] as TowerInfo | undefined) || null;

  const multiBotTotals = useMemo(() => {
    let gems = 0;
    let gold = 0;
    let pearls = 0;
    let dawnCoins = 0;
    let traitRerolls = 0;
    let starRemnants = 0;
    let totalUnits = 0;
    for (const acc of accounts) {
      const c = snapshotMap.get(acc.id)?.currencies || {};
      gems += Number(c['Gems'] || 0);
      gold += Number(c['Gold'] || 0);
      pearls += Number(c['Summer Pearls'] || 0);
      dawnCoins += Number(c['Dawn Coins'] || 0);
      traitRerolls += Number(c['Trait Reroll'] || 0);
      starRemnants +=
        Number(c['Star Remnant'] || 0) ||
        Number(c['_star_remnant_limited'] || 0) + Number(c['_star_remnant_regular'] || 0);
      const unitsArr = Array.isArray(c['_units']) ? (c['_units'] as CollectionUnit[]) : [];
      totalUnits += unitsArr.reduce((s, u) => s + (Number(u.amount) || 1), 0);
    }
    return { gems, gold, pearls, dawnCoins, traitRerolls, starRemnants, totalUnits };
  }, [accounts, snapshotMap]);

  const activeTeam: TeamUnit[] = useMemo(
    () =>
      Array.isArray(activeCurrencies['_team']) ? (activeCurrencies['_team'] as TeamUnit[]) : [],
    [activeCurrencies]
  );

  const activeCollectionUnits: CollectionUnit[] = useMemo(
    () =>
      Array.isArray(activeCurrencies['_units'])
        ? (activeCurrencies['_units'] as CollectionUnit[])
        : [],
    [activeCurrencies]
  );

  const getUnitPortrait = useCallback(
    (name: string) => {
      const low = name.trim().toLowerCase();
      if (localUnitPortraitMap[low]) return localUnitPortraitMap[low];
      const baseName = low.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (baseName && localUnitPortraitMap[baseName]) return localUnitPortraitMap[baseName];
      return unitIconCache[name] || '';
    },
    [unitIconCache]
  );

  const getRewardIcon = useCallback(
    (item: RewardItem) => {
      if ((item.category || '').toLowerCase() === 'unit') {
        const up = getUnitPortrait(item.name);
        if (up) return up;
      }
      return getItemIcon(item.name) || getUnitPortrait(item.name) || null;
    },
    [getUnitPortrait]
  );

  const unitStats = useMemo(() => {
    let total = 0;
    let shiny = 0;
    let withTrait = 0;
    const uniqueNames = new Set<string>();
    for (const u of activeCollectionUnits) {
      const amt = Number(u.amount) || 1;
      total += amt;
      uniqueNames.add(u.name.toLowerCase());
      if (u.shiny) shiny += amt;
      if (u.trait) withTrait += amt;
    }
    return { total, unique: uniqueNames.size, shiny, withTrait };
  }, [activeCollectionUnits]);

  const groupedUnits: GroupedCollectionUnit[] = useMemo(() => {
    const map = new Map<string, GroupedCollectionUnit>();
    for (const u of activeCollectionUnits) {
      if (unitFilter === 'shiny' && !u.shiny) continue;
      if (unitFilter === 'trait' && !u.trait) continue;
      if (unitFilter === 'equipped' && !u.equipped) continue;

      const normRarity = normalizeUnitRarityLabel(u.rarity, u.name);
      if (rarityFilter !== 'ALL' && normRarity !== rarityFilter) continue;

      if (inventorySearch.trim()) {
        const q = inventorySearch.toLowerCase();
        const tDisp = (
          u.trait_name || (u.trait ? TRAIT_DISPLAY_NAME[u.trait] || u.trait : '')
        ).toLowerCase();
        if (!u.name.toLowerCase().includes(q) && !tDisp.includes(q)) continue;
      }

      const key = u.name.toLowerCase();
      const amt = Number(u.amount) || 1;
      const lvl = typeof u.level === 'number' && u.level > 0 ? u.level : null;
      const xpVal = Number(u.max_xp) || 0;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          name: u.name,
          rarity: normRarity,
          totalAmount: amt,
          shinyAmount: u.shiny ? amt : 0,
          equippedCount: u.equipped ? amt : 0,
          bestLevel: lvl,
          maxXp: xpVal,
          primaryTrait: u.trait || null,
          primaryTraitName:
            u.trait_name || (u.trait ? TRAIT_DISPLAY_NAME[u.trait] || u.trait : null),
          variants: [u],
        });
      } else {
        existing.totalAmount += amt;
        if (u.shiny) existing.shinyAmount += amt;
        if (u.equipped) existing.equippedCount += amt;
        if (lvl && (!existing.bestLevel || lvl > existing.bestLevel)) existing.bestLevel = lvl;
        if (xpVal > existing.maxXp) existing.maxXp = xpVal;
        if (!existing.primaryTrait && u.trait) {
          existing.primaryTrait = u.trait;
          existing.primaryTraitName = u.trait_name || TRAIT_DISPLAY_NAME[u.trait] || u.trait;
        }
        existing.variants.push(u);
      }
    }

    const rank: Record<string, number> = {
      Secret: 1,
      Exclusive: 2,
      Mythic: 3,
      Legendary: 4,
      Epic: 5,
      Rare: 6,
      Common: 7,
    };
    return Array.from(map.values()).sort((a, b) => {
      if ((a.equippedCount > 0) !== (b.equippedCount > 0)) return a.equippedCount > 0 ? -1 : 1;
      const ra = rank[a.rarity] ?? 9;
      const rb = rank[b.rarity] ?? 9;
      if (ra !== rb) return ra - rb;
      if ((a.shinyAmount > 0) !== (b.shinyAmount > 0)) return a.shinyAmount > 0 ? -1 : 1;
      if (a.maxXp !== b.maxXp) return b.maxXp - a.maxXp;
      return a.name.localeCompare(b.name);
    });
  }, [activeCollectionUnits, unitFilter, rarityFilter, inventorySearch]);

  useEffect(() => {
    return fetchMissingUnitIcons(activeTeam, groupedUnits, inventoryTab);
  }, [activeTeam, groupedUnits, inventoryTab, fetchMissingUnitIcons]);

  const allBotItems = useMemo(() => activeSnap?.items || [], [activeSnap]);

  const categoryCounts = useMemo(() => {
    const counts: Record<ItemCategoryTab, number> = {
      portals: 0,
      relic: 0,
      key: 0,
      skin: 0,
      star: 0,
      xp_food: 0,
      material: 0,
      other: 0,
    };
    for (const it of allBotItems) {
      counts[getItemCategoryBucket(it)] += 1;
    }
    return counts;
  }, [allBotItems]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (botFilter !== 'ALL' && log.bot_name !== botFilter) return false;
      if (resultFilter !== 'ALL' && log.result !== resultFilter) return false;
      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        const inMap = log.map_name.toLowerCase().includes(q) || log.mode.toLowerCase().includes(q);
        const inRewards = (log.rewards || []).some((r) => r.name.toLowerCase().includes(q));
        return inMap || inRewards;
      }
      return true;
    });
  }, [logs, botFilter, resultFilter, historySearch]);

  const analytics = useMemo(() => {
    const matchLogs = logs.filter((l) => !(l.mode || '').toLowerCase().includes('chest'));
    const totalRuns = matchLogs.length;
    const wins = matchLogs.filter((l) => l.result === 'Win').length;
    const winrate = totalRuns > 0 ? Math.round((wins / totalRuns) * 100) : 0;
    const totalSec = matchLogs.reduce((acc, l) => acc + (l.duration_sec || 0), 0);
    const avgSec = totalRuns > 0 ? Math.round(totalSec / totalRuns) : 0;

    const lootTotals: Record<string, { amount: number; category?: string; rarity?: string }> = {};
    for (const log of logs) {
      for (const r of log.rewards || []) {
        if (isJunkReward(r)) continue;
        const prev = lootTotals[r.name];
        const amt = Number(r.amount) || 0;
        if (!prev) {
          lootTotals[r.name] = { amount: amt, category: r.category, rarity: r.rarity };
        } else {
          prev.amount += amt;
        }
      }
    }

    const activeHours = totalSec > 0 ? Math.max(1 / 60, totalSec / 3600) : Math.max(1 / 60, hours);
    const gemsTotal = lootTotals['Gems']?.amount || 0;
    const pearlsTotal = lootTotals['Summer Pearls']?.amount || 0;
    const gemsPerHr = Math.round(gemsTotal / activeHours);
    const pearlsPerHr = Math.round(pearlsTotal / activeHours);
    const gemsPerRun = totalRuns > 0 ? Math.round((gemsTotal / totalRuns) * 10) / 10 : 0;
    const pearlsPerRun = totalRuns > 0 ? Math.round((pearlsTotal / totalRuns) * 10) / 10 : 0;
    const onlineCount = accounts.filter((a) => a.live_status !== 'offline').length;

    return {
      totalRuns,
      winrate,
      totalSec,
      avgSec,
      lootTotals,
      gemsPerHr,
      pearlsPerHr,
      gemsPerRun,
      pearlsPerRun,
      onlineCount,
    };
  }, [logs, accounts, hours]);

  // Per-bot match stats for ProfileSidebar (so single-bot view reflects the active bot clearly)
  const activeBotSidebarAnalytics = useMemo(() => {
    const botName = activeAccount?.bot_name;
    const botLogs = botName ? logs.filter((l) => l.bot_name === botName) : logs;
    const matchLogs = botLogs.filter((l) => !(l.mode || '').toLowerCase().includes('chest'));
    const totalRuns = matchLogs.length;
    const wins = matchLogs.filter((l) => l.result === 'Win').length;
    const winrate = totalRuns > 0 ? Math.round((wins / totalRuns) * 100) : 0;
    const totalSec = matchLogs.reduce((acc, l) => acc + (l.duration_sec || 0), 0);
    return { totalRuns, winrate, totalSec };
  }, [logs, activeAccount?.bot_name]);

  const activeBotRunStats = useMemo(() => {
    const botName = activeAccount?.bot_name;
    const scoped =
      lootScope === 'bot' && botName ? logs.filter((l) => l.bot_name === botName) : logs;
    const latestRun = scoped[0] || null;
    const matchCount = scoped.filter(
      (l) => !(l.mode || '').toLowerCase().includes('chest')
    ).length;
    const runCount = matchCount > 0 ? matchCount : scoped.length;
    const mapTotals: Record<
      string,
      { name: string; amount: number; runsWithDrop: number; category?: string; rarity?: string }
    > = {};

    const sourceLogs = lootViewMode === 'latest' ? (latestRun ? [latestRun] : []) : scoped;
    const denominator = lootViewMode === 'latest' ? (latestRun ? 1 : 0) : runCount;

    for (const log of sourceLogs) {
      const seenThisRun = new Set<string>();
      for (const r of log.rewards || []) {
        if (isJunkReward(r)) continue;
        const amt = Number(r.amount) || 0;
        if (amt <= 0) continue;
        const key = r.name.toLowerCase();
        if (!mapTotals[key]) {
          mapTotals[key] = {
            name: r.name,
            amount: 0,
            runsWithDrop: 0,
            category: r.category,
            rarity: r.rarity,
          };
        }
        mapTotals[key].amount += amt;
        if (!seenThisRun.has(key)) {
          seenThisRun.add(key);
          mapTotals[key].runsWithDrop += 1;
        }
      }
    }

    const sortedLoot = Object.values(mapTotals)
      .filter((item) => {
        const st = getRarityStyle(item.rarity, item.name);
        if (rarityFilter !== 'ALL' && st.label !== rarityFilter) return false;
        if (
          inventorySearch.trim() &&
          !item.name.toLowerCase().includes(inventorySearch.toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.amount - a.amount);

    return { latestRun, runCount, denominator, sortedLoot };
  }, [logs, activeAccount?.bot_name, lootScope, lootViewMode, rarityFilter, inventorySearch]);

  const filteredLootSummary = useMemo(() => {
    const runCount = filteredLogs.length;
    const map: Record<
      string,
      { name: string; amount: number; runsWithDrop: number; category?: string; rarity?: string }
    > = {};
    for (const log of filteredLogs) {
      const seen = new Set<string>();
      for (const r of log.rewards || []) {
        if (isJunkReward(r)) continue;
        const amt = Number(r.amount) || 0;
        if (amt <= 0) continue;
        const key = r.name.toLowerCase();
        if (!map[key]) {
          map[key] = {
            name: r.name,
            amount: 0,
            runsWithDrop: 0,
            category: r.category,
            rarity: r.rarity,
          };
        }
        map[key].amount += amt;
        if (!seen.has(key)) {
          seen.add(key);
          map[key].runsWithDrop += 1;
        }
      }
    }
    return { runCount, items: Object.values(map).sort((a, b) => b.amount - a.amount) };
  }, [filteredLogs]);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.reload();
  };

  // Inline confirmation lives inside HistoryTab — no blocking window.confirm()
  const handleClearLogs = async () => {
    if (readOnly || clearingLogs) return;
    setClearingLogs(true);
    setActionError(null);
    try {
      const res = await fetch('/api/dashboard?action=clear_logs', { method: 'DELETE' });
      if (res.ok) {
        await fetchDashboard();
      } else {
        const data = await res.json().catch(() => ({}));
        setActionError(data?.error || `ล้างประวัติไม่สำเร็จ (${res.status})`);
      }
    } catch {
      setActionError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อล้างประวัติได้');
    } finally {
      setClearingLogs(false);
    }
  };

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://aad-hazel.vercel.app';

  const hasRightColumn =
    vis.status || vis.units || allowedInventoryTabs.length > 0 || vis.history;

  const bannerMessage = fetchError || actionError;

  return (
    <div className="kage-mono-shell min-h-screen bg-[var(--color-canvas)] text-zinc-100 relative overflow-x-hidden flex flex-col transition-colors duration-300">
      <KageBackdrop theme={theme} />

      <DashboardHeader
        user={user}
        tab={tab}
        setTab={setTab}
        vis={vis}
        accountsCount={accounts.length}
        readOnly={readOnly}
        shareLabel={shareLabel}
        theme={theme}
        toggleTheme={toggleTheme}
        refreshing={refreshing}
        onRefresh={fetchDashboard}
        onOpenShare={() => setShowShareModal(true)}
        onSignOut={handleSignOut}
        alerts={alerts}
        onClearAlerts={() => setAlerts([])}
        unreadCount={unreadCount}
        showAlerts={showAlerts}
        setShowAlerts={setShowAlerts}
        onResetUnread={() => setUnreadCount(0)}
        lastSyncedAt={lastSyncedAt}
        isOffline={isOffline}
        expiresAt={expiresAt}
        hours={hours}
      />

      {/* Immediate Offline Banner */}
      {isOffline && (
        <div
          role="status"
          className="relative z-20 max-w-[1520px] w-full mx-auto px-4 sm:px-8 pt-3 shrink-0"
        >
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/75 backdrop-blur-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                คุณกำลังออฟไลน์ ข้อมูลที่แสดงอาจไม่เป็นปัจจุบัน ระบบจะซิงค์ให้อัตโนมัติเมื่อเชื่อมต่อกลับมา
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Network / Session / Action Error Banner */}
      {bannerMessage && (
        <div
          role="alert"
          className="relative z-20 max-w-[1520px] w-full mx-auto px-4 sm:px-8 pt-3 shrink-0"
        >
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/75 backdrop-blur-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{bannerMessage}</span>
            </div>
            <div className="flex items-center gap-2">
              {sessionExpired ? (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-3 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-semibold cursor-pointer"
                >
                  เข้าสู่ระบบใหม่
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    void fetchDashboard();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  ลองใหม่
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="relative z-10 w-full max-w-[1520px] mx-auto px-4 sm:px-8 py-5 flex-1">
        {tab === 'profile' && (
          <>
            {initialLoading ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
                <div
                  className={`${
                    !hasRightColumn
                      ? 'lg:col-span-12 max-w-2xl w-full mx-auto'
                      : 'lg:col-span-4'
                  } rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80 p-5 space-y-4`}
                >
                  <div className="h-5 w-36 rounded bg-white/10" />
                  <div className="h-72 rounded-2xl bg-white/5" />
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="h-14 rounded-xl bg-white/5" />
                    <div className="h-14 rounded-xl bg-white/5" />
                    <div className="h-14 rounded-xl bg-white/5" />
                    <div className="h-14 rounded-xl bg-white/5" />
                  </div>
                </div>
                {hasRightColumn && (
                  <div className="lg:col-span-8 space-y-4">
                    <div className="h-28 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80" />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="h-20 rounded-2xl bg-[var(--color-surface-1)]/80" />
                      <div className="h-20 rounded-2xl bg-[var(--color-surface-1)]/80" />
                      <div className="h-20 rounded-2xl bg-[var(--color-surface-1)]/80" />
                      <div className="h-20 rounded-2xl bg-[var(--color-surface-1)]/80" />
                    </div>
                    <div className="h-64 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]/80" />
                  </div>
                )}
              </div>
            ) : accounts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-1)]/75 p-10 text-center space-y-4">
                <Bot className="w-10 h-10 text-[var(--ember-1)] mx-auto" />
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold">ยังไม่มีบอทเชื่อมต่อเข้ามา</h2>
                  <p className="text-xs text-zinc-400 max-w-md mx-auto">
                    {readOnly ? (
                      'ยังไม่มีข้อมูลบอทที่ออนไลน์ในขณะนี้ ระบบจะอัปเดตอัตโนมัติทันทีเมื่อบอทเริ่มทำงานครับ'
                    ) : (
                      <>
                        ไปที่แท็บ <strong>API Keys</strong> เพื่อสร้างคีย์และคัดลอกโค้ดไปรันใน MuMu
                        แล้วการ์ดโปรไฟล์ตัวละครจะเด้งขึ้นมาอัตโนมัติครับ
                      </>
                    )}
                  </p>
                </div>
                {!readOnly && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setTab('keys')}
                      className="aa-btn aa-btn--primary"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>ไปตั้งค่า API Keys</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* NOTE: No key={activeAccount.id} here so AvatarStage3D stays mounted across bot switches */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-slide">
                <ProfileSidebar
                  accounts={accounts}
                  activeAccount={activeAccount!}
                  accountsLength={accounts.length}
                  selectedIdx={selectedIdx}
                  onSelectBot={setSelectedIdx}
                  onPrevBot={() =>
                    setSelectedIdx((i) => (i - 1 + accounts.length) % accounts.length)
                  }
                  onNextBot={() => setSelectedIdx((i) => (i + 1) % accounts.length)}
                  vis={vis}
                  hasRightColumn={hasRightColumn}
                  theme={theme}
                  shareToken={shareToken}
                  fallbackAvatarUrl={
                    activeAccount?.roblox_user_id
                      ? avatarCache[activeAccount.roblox_user_id]
                      : null
                  }
                  level={level}
                  xp={xp}
                  maxXp={maxXp}
                  xpPct={xpPct}
                  activeCurrencies={activeCurrencies}
                  activeTraitRerolls={activeTraitRerolls}
                  activeTotalRerolls={activeTotalRerolls}
                  activeStarRemnants={activeStarRemnants}
                  activeStarRemLimited={activeStarRemLimited}
                  activeStarRemRegular={activeStarRemRegular}
                  activeBattlePass={activeBattlePass}
                  activeTower={activeTower}
                  analytics={activeBotSidebarAnalytics}
                  analyticsScopeLabel={activeAccount?.bot_name || 'บอทนี้'}
                  onOpenBattlePass={() => setShowBpModal(true)}
                />

                {hasRightColumn && (
                  <InventoryPanel
                    activeAccount={activeAccount!}
                    accountsLength={accounts.length}
                    vis={vis}
                    theme={theme}
                    activeTeam={activeTeam}
                    activeCollectionUnits={activeCollectionUnits}
                    groupedUnits={groupedUnits}
                    unitStats={unitStats}
                    allBotItems={allBotItems}
                    categoryCounts={categoryCounts}
                    logs={logs}
                    analytics={analytics}
                    activeBotRunStats={activeBotRunStats}
                    allowedInventoryTabs={allowedInventoryTabs}
                    inventoryTab={inventoryTab}
                    setInventoryTab={setInventoryTab}
                    unitFilter={unitFilter}
                    setUnitFilter={setUnitFilter}
                    rarityFilter={rarityFilter}
                    setRarityFilter={setRarityFilter}
                    portalKind={portalKind}
                    setPortalKind={setPortalKind}
                    portalTier={portalTier}
                    setPortalTier={setPortalTier}
                    search={inventorySearch}
                    setSearch={setInventorySearch}
                    lootViewMode={lootViewMode}
                    setLootViewMode={setLootViewMode}
                    lootScope={lootScope}
                    setLootScope={setLootScope}
                    hours={hours}
                    setHours={setHours}
                    onOpenHistory={() => setTab('history')}
                    onSelectUnitModal={setSelectedUnitModal}
                    getUnitPortrait={getUnitPortrait}
                    getRewardIcon={getRewardIcon}
                  />
                )}
              </div>
            )}
          </>
        )}

        {tab === 'overview' && (
          <OverviewTab
            accounts={accounts}
            snapshotMap={snapshotMap}
            vis={vis}
            readOnly={readOnly}
            onlineCount={analytics.onlineCount}
            multiBotTotals={multiBotTotals}
            shareSelectedBots={shareSelectedBots}
            setShareSelectedBots={setShareSelectedBots}
            getUnitPortrait={getUnitPortrait}
            onSelectBot={(idx) => {
              setSelectedIdx(idx);
              setTab('profile');
            }}
            onOpenShare={() => setShowShareModal(true)}
          />
        )}

        {tab === 'history' && (
          <HistoryTab
            accounts={accounts}
            filteredLogs={filteredLogs}
            filteredLootSummary={filteredLootSummary}
            analytics={analytics}
            hours={hours}
            setHours={setHours}
            search={historySearch}
            setSearch={setHistorySearch}
            botFilter={botFilter}
            setBotFilter={setBotFilter}
            resultFilter={resultFilter}
            setResultFilter={setResultFilter}
            readOnly={readOnly}
            onClearLogs={handleClearLogs}
            getRewardIcon={getRewardIcon}
            logsTruncated={logsTruncated}
            clearingLogs={clearingLogs}
          />
        )}

        {tab === 'keys' && !readOnly && (
          <ApiKeysTab
            keys={keys}
            originUrl={originUrl}
            copiedId={copiedId}
            onCopyText={copyText}
            onKeysChanged={fetchKeys}
          />
        )}
      </main>

      {selectedUnitModal && (
        <UnitModal
          unit={selectedUnitModal}
          accounts={accounts}
          activeAccount={activeAccount}
          snapshotMap={snapshotMap}
          getUnitPortrait={getUnitPortrait}
          onClose={() => setSelectedUnitModal(null)}
        />
      )}

      {showBpModal && activeBattlePass && (
        <BattlePassModal
          battlePass={activeBattlePass}
          botName={activeAccount?.bot_name}
          onClose={() => setShowBpModal(false)}
        />
      )}

      {showShareModal && !readOnly && (
        <ShareModal
          accounts={accounts}
          shareSelectedBots={shareSelectedBots}
          setShareSelectedBots={setShareSelectedBots}
          originUrl={originUrl}
          copiedId={copiedId}
          onCopyText={copyText}
          onClose={() => setShowShareModal(false)}
        />
      )}

      <ToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        onPauseToast={pauseToast}
        onResumeToast={resumeToast}
      />
    </div>
  );
}
