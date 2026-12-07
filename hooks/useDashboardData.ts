'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ShareVisibilityConfig } from '@/lib/shareConfig';
import {
  formatDuration,
  formatEventTowerLabel,
  isJunkReward,
  localUnitPortraitMap,
  type Account,
  type ApiKeyRow,
  type GroupedCollectionUnit,
  type InventoryTab,
  type RunLog,
  type Snapshot,
  type TeamUnit,
  type TowerInfo,
  type WebAlert,
} from '@/lib/aaHelpers';

interface UseDashboardDataOptions {
  hours: number;
  readOnly: boolean;
  shareToken?: string;
  initialShareConfig?: ShareVisibilityConfig;
}

interface ToastTimerEntry {
  timer: ReturnType<typeof setTimeout> | null;
  startedAt: number;
  remainingMs: number;
}

const TOAST_DURATION_MS = 7000;
const TOAST_MIN_RESUME_MS = 1000;

function subscribeOnlineStatus(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOfflineSnapshot(): boolean {
  return typeof navigator !== 'undefined' ? !navigator.onLine : false;
}

function getServerOfflineSnapshot(): boolean {
  return false;
}

export function useDashboardData({
  hours,
  readOnly,
  shareToken,
  initialShareConfig,
}: UseDashboardDataOptions) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [logs, setLogs] = useState<RunLog[]>([]);
  const [logsTruncated, setLogsTruncated] = useState(false);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [shareConfig, setShareConfig] = useState<ShareVisibilityConfig | null>(
    initialShareConfig || null
  );
  const [avatarCache, setAvatarCache] = useState<Record<number, string>>({});
  const [unitIconCache, setUnitIconCache] = useState<Record<string, string>>({});
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const isOffline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOfflineSnapshot,
    getServerOfflineSnapshot
  );

  // In-web alerts & toasts with decoupled per-toast timers
  const [alerts, setAlerts] = useState<WebAlert[]>([]);
  const [toasts, setToasts] = useState<WebAlert[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const seenLogIdsRef = useRef<Set<string>>(new Set());
  const logsInitializedRef = useRef(false);
  const seenTowerStateRef = useRef<
    Map<
      string,
      { inf: number; act: number; ev: Record<string, number>; evCleared: number; actEv: number }
    >
  >(new Map());
  const towerInitializedRef = useRef(false);
  const toastTimersRef = useRef<Map<string, ToastTimerEntry>>(new Map());

  const inFlightDashRef = useRef<AbortController | null>(null);
  const avatarCacheRef = useRef(avatarCache);
  const unitIconCacheRef = useRef(unitIconCache);

  useEffect(() => {
    avatarCacheRef.current = avatarCache;
  }, [avatarCache]);

  useEffect(() => {
    unitIconCacheRef.current = unitIconCache;
  }, [unitIconCache]);

  const pushToasts = useCallback((newAlerts: WebAlert[]) => {
    if (newAlerts.length === 0) return;
    setAlerts((prev) => [...newAlerts, ...prev].slice(0, 15));
    setUnreadCount((c) => c + newAlerts.length);
    setToasts((prev) => [...newAlerts, ...prev].slice(0, 3));

    const now = Date.now();
    for (const a of newAlerts) {
      const existing = toastTimersRef.current.get(a.id);
      if (existing?.timer) clearTimeout(existing.timer);
      const timer = setTimeout(() => {
        toastTimersRef.current.delete(a.id);
        setToasts((prev) => prev.filter((t) => t.id !== a.id));
      }, TOAST_DURATION_MS);
      toastTimersRef.current.set(a.id, {
        timer,
        startedAt: now,
        remainingMs: TOAST_DURATION_MS,
      });
    }
  }, []);

  const pauseToast = useCallback((id: string) => {
    const entry = toastTimersRef.current.get(id);
    if (!entry || !entry.timer) return;
    clearTimeout(entry.timer);
    const elapsed = Date.now() - entry.startedAt;
    entry.remainingMs = Math.max(TOAST_MIN_RESUME_MS, entry.remainingMs - elapsed);
    entry.timer = null;
  }, []);

  const resumeToast = useCallback((id: string) => {
    const entry = toastTimersRef.current.get(id);
    if (!entry || entry.timer) return;
    entry.startedAt = Date.now();
    entry.timer = setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, entry.remainingMs);
  }, []);

  const dismissToast = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing?.timer) {
      clearTimeout(existing.timer);
    }
    toastTimersRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((entry) => {
        if (entry.timer) clearTimeout(entry.timer);
      });
      timers.clear();
    };
  }, []);

  const loadDashboard = useCallback(
    async (opts?: { includeKeys?: boolean }) => {
      // Abort any previous in-flight dashboard request to prevent overlapping updates
      if (inFlightDashRef.current) {
        inFlightDashRef.current.abort();
      }
      const controller = new AbortController();
      inFlightDashRef.current = controller;

      const endpoint = shareToken
        ? `/api/share?token=${encodeURIComponent(shareToken)}&hours=${hours}`
        : `/api/dashboard?hours=${hours}`;

      try {
        const [dashRes, keysRes] = await Promise.all([
          fetch(endpoint, { signal: controller.signal }),
          opts?.includeKeys && !readOnly
            ? fetch('/api/keys', { signal: controller.signal })
            : Promise.resolve(null),
        ]);

        if (controller.signal.aborted) return;

        if (dashRes.status === 401) {
          setSessionExpired(true);
          setFetchError('เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
          return;
        }
        if (dashRes.status === 403 || dashRes.status === 404) {
          setFetchError(
            shareToken
              ? 'ลิงก์แชร์นี้หมดอายุหรือถูกยกเลิกแล้ว กรุณาขอลิงก์ใหม่จากเจ้าของร้าน'
              : `ไม่สามารถโหลดข้อมูลได้ (${dashRes.status})`
          );
          return;
        }
        if (!dashRes.ok) {
          setFetchError(`เซิร์ฟเวอร์ตอบกลับผิดพลาด (${dashRes.status}) — กำลังลองใหม่ในรอบถัดไป`);
          return;
        }

        const data = await dashRes.json();
        if (controller.signal.aborted) return;

        setAccounts(data.accounts || []);
        setLogs(data.run_logs || []);
        setLogsTruncated(Boolean(data.logsTruncated));
        setSnapshots(data.snapshots || []);
        if (data.share_config) setShareConfig(data.share_config);
        setLastSyncedAt(Date.now());
        setFetchError(null);
        setSessionExpired(false);

        if (keysRes && keysRes.ok) {
          const kData = await keysRes.json();
          if (!controller.signal.aborted) {
            setKeys(kData.keys || []);
          }
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setFetchError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
      } finally {
        if (inFlightDashRef.current === controller) {
          inFlightDashRef.current = null;
        }
        setInitialLoading(false);
      }
    },
    [hours, readOnly, shareToken]
  );

  const fetchDashboard = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadDashboard();
    } finally {
      setRefreshing(false);
    }
  }, [loadDashboard]);

  const fetchKeys = useCallback(async () => {
    if (readOnly) return;
    try {
      const res = await fetch('/api/keys');
      if (res.ok) {
        const data = await res.json();
        setKeys(data.keys || []);
      }
    } catch {
      // handled gracefully on next poll
    }
  }, [readOnly]);

  useEffect(() => {
    const initialRaf = requestAnimationFrame(() => {
      void loadDashboard({ includeKeys: true });
    });

    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        void loadDashboard();
      }
    }, 15000);

    const onVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        void loadDashboard();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    return () => {
      cancelAnimationFrame(initialRaf);
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      if (inFlightDashRef.current) {
        inFlightDashRef.current.abort();
        inFlightDashRef.current = null;
      }
    };
  }, [loadDashboard]);

  // Detect new run_logs on auto-refresh and fire in-web alerts + toasts
  useEffect(() => {
    if (!logsInitializedRef.current) {
      if (logs.length > 0) {
        logs.forEach((l) => seenLogIdsRef.current.add(l.id));
        logsInitializedRef.current = true;
      }
      return;
    }

    const freshLogs = logs.filter((l) => !seenLogIdsRef.current.has(l.id));
    if (freshLogs.length === 0) return;

    freshLogs.forEach((l) => seenLogIdsRef.current.add(l.id));
    const newAlerts: WebAlert[] = freshLogs.map((l) => {
      const cleanRewards = (l.rewards || []).filter((r) => !isJunkReward(r));
      const isChest = (l.mode || '').toLowerCase().includes('chest');
      const isRare =
        (isChest && (l.map_name || '').toLowerCase().includes('rare')) ||
        cleanRewards.some((r) => {
          const rr = (r.rarity || '').toLowerCase();
          const rn = r.name.toLowerCase();
          return (
            ['secret', 'mythic', 'legendary'].includes(rr) ||
            rn.includes('portal') ||
            rn.includes('remnant') ||
            rn.includes('reroll') ||
            rn.includes('cube') ||
            rn.includes('curse') ||
            rn.includes('relic') ||
            rn.includes('dawn')
          );
        });
      const shownRewards = cleanRewards.slice(0, 6);
      const extraCount = cleanRewards.length - shownRewards.length;
      const rewardSummary =
        shownRewards.length > 0
          ? shownRewards
              .map((r) => `${r.name} x${r.amount.toLocaleString()}`)
              .join(' • ') + (extraCount > 0 ? ` (+อีก ${extraCount} อย่าง)` : '')
          : isChest
          ? 'เปิดกล่องแล้ว (รอซิงค์รายการของ)'
          : 'ไม่มีของดรอปเพิ่ม';
      return {
        id: l.id,
        title: isChest
          ? `📦 ${l.bot_name} • เปิดกล่อง Dungeon`
          : `${l.bot_name} • ${l.mode} (${l.result})`,
        subtitle: isChest ? l.map_name : `${l.map_name} • ${formatDuration(l.duration_sec)}`,
        rewards: rewardSummary,
        isRare,
        result: l.result,
        createdAt: l.created_at,
      };
    });

    const rafId = requestAnimationFrame(() => {
      pushToasts(newAlerts);
    });
    return () => cancelAnimationFrame(rafId);
  }, [logs, pushToasts]);

  // Detect Infinity Mansion / Event Tower climb on auto-refresh
  useEffect(() => {
    if (accounts.length === 0) return;
    const snapByAcc = new Map<string, Record<string, unknown>>();
    for (const s of snapshots) {
      if (s.currencies && typeof s.currencies === 'object') {
        snapByAcc.set(s.account_id, s.currencies as Record<string, unknown>);
      }
    }

    if (!towerInitializedRef.current) {
      for (const acc of accounts) {
        const tw = snapByAcc.get(acc.id)?._tower as TowerInfo | undefined;
        if (tw) {
          seenTowerStateRef.current.set(acc.id, {
            inf: Number(tw.infinite_room || 0),
            act: Number(tw.active_room || 0),
            ev: { ...(tw.event_floors || {}) },
            evCleared: Number(tw.event_cleared || 0),
            actEv: Number(tw.active_event_floor || 0),
          });
        }
      }
      if (snapshots.length > 0) towerInitializedRef.current = true;
      return;
    }

    const towerAlerts: WebAlert[] = [];
    for (const acc of accounts) {
      const tw = snapByAcc.get(acc.id)?._tower as TowerInfo | undefined;
      if (!tw) continue;
      const curInf = Number(tw.infinite_room || 0);
      const curAct = Number(tw.active_room || 0);
      const curEv = tw.event_floors || {};
      const curEvCleared = Number(tw.event_cleared || 0);
      const curActEv = Number(tw.active_event_floor || 0);
      const prev = seenTowerStateRef.current.get(acc.id);

      if (prev) {
        const msgParts: string[] = [];
        if (prev.inf > 0 && curInf > prev.inf) {
          msgParts.push(`Infinity Mansion: Room ${prev.inf} ➔ Room ${curInf}`);
        }
        if (curAct > 0 && curAct !== prev.act) {
          msgParts.push(`กำลังไต่ Room ${curAct}`);
        }
        let reportedEvCleared = false;
        for (const [k, fl] of Object.entries(curEv)) {
          const prevFl = Number(prev.ev[k] || 0);
          if (prevFl > 0 && fl > prevFl) {
            msgParts.push(
              `${tw.event_name || formatEventTowerLabel(k)}: Floor ${prevFl} ➔ Floor ${fl}`
            );
            reportedEvCleared = true;
          }
        }
        if (!reportedEvCleared && prev.evCleared > 0 && curEvCleared > prev.evCleared) {
          msgParts.push(
            `${tw.event_name || 'Event Tower'}: Floor ${prev.evCleared} ➔ Floor ${curEvCleared}`
          );
        }
        if (curActEv > 0 && curActEv !== prev.actEv) {
          msgParts.push(`กำลังลง ${tw.event_name || 'Event Tower'} Floor ${curActEv}`);
        }

        if (msgParts.length > 0) {
          const rankDesc = [
            tw.season,
            tw.rank_title,
            tw.rank_pct,
            tw.event_rank ? `${tw.event_name || 'Event'} ${tw.event_rank}` : null,
          ]
            .filter(Boolean)
            .join(' • ');
          towerAlerts.push({
            id: `tower-${acc.id}-${Date.now()}-${curInf}-${curAct}-${curEvCleared}-${curActEv}`,
            title: `🏰 ${acc.bot_name} • หอคอยอัปเดต`,
            subtitle: rankDesc || 'Tower Tracker',
            rewards: msgParts.join(' • '),
            isRare: true,
            result: 'Win',
            createdAt: new Date().toISOString(),
          });
        }
      }

      seenTowerStateRef.current.set(acc.id, {
        inf: curInf,
        act: curAct,
        ev: { ...curEv },
        evCleared: curEvCleared,
        actEv: curActEv,
      });
    }

    if (towerAlerts.length > 0) {
      const rafId = requestAnimationFrame(() => {
        pushToasts(towerAlerts);
      });
      return () => cancelAnimationFrame(rafId);
    }
  }, [accounts, snapshots, pushToasts]);

  const fetchAvatarForUser = useCallback(
    (uid?: number | null) => {
      if (!uid || avatarCacheRef.current[uid]) return () => {};
      const controller = new AbortController();
      const qs = new URLSearchParams({ userId: String(uid) });
      if (shareToken) qs.set('shareToken', shareToken);
      fetch(`/api/avatar?${qs.toString()}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.imageUrl) {
            setAvatarCache((prev) => ({ ...prev, [uid]: d.imageUrl }));
          }
        })
        .catch(() => {});
      return () => controller.abort();
    },
    [shareToken]
  );

  const fetchMissingUnitIcons = useCallback(
    (activeTeam: TeamUnit[], groupedUnits: GroupedCollectionUnit[], inventoryTab: InventoryTab) => {
      const namesToCheck = [
        ...activeTeam.map((u) => u.name),
        ...(inventoryTab === 'units' ? groupedUnits.slice(0, 60).map((u) => u.name) : []),
      ];
      const missing = Array.from(
        new Set(
          namesToCheck.filter(
            (n) =>
              n &&
              !localUnitPortraitMap[n.toLowerCase()] &&
              unitIconCacheRef.current[n] === undefined
          )
        )
      ).slice(0, 12);
      if (missing.length === 0) return () => {};

      const controller = new AbortController();
      const qs = new URLSearchParams({ names: missing.join('|') });
      if (shareToken) qs.set('shareToken', shareToken);

      fetch(`/api/unit-icons?${qs.toString()}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { icons?: Record<string, string> } | null) => {
          if (!d) return;
          const fetched = d.icons || {};
          setUnitIconCache((prev) => {
            const next = { ...prev };
            for (const m of missing) {
              next[m] = fetched[m] || '';
            }
            return next;
          });
        })
        .catch(() => {});

      return () => controller.abort();
    },
    [shareToken]
  );

  return {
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
    lastSyncedAt,
    isOffline,
    fetchError,
    sessionExpired,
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
  };
}
