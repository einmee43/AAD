'use client';

import { useEffect, useRef } from 'react';
import {
  Bell,
  Clock,
  KeyRound,
  Layers,
  LogOut,
  RefreshCw,
  Share2,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import NextyLogo from '@/components/NextyLogo';
import { timeAgo, type DashboardVisibility, type UserInfo, type WebAlert } from '@/lib/aaHelpers';

interface DashboardHeaderProps {
  user: UserInfo;
  tab: 'profile' | 'overview' | 'history' | 'keys';
  setTab: (tab: 'profile' | 'overview' | 'history' | 'keys') => void;
  vis: DashboardVisibility;
  accountsCount: number;
  readOnly: boolean;
  shareLabel?: string;
  refreshing: boolean;
  onRefresh: () => void;
  onOpenShare: () => void;
  onSignOut: () => void;
  alerts: WebAlert[];
  onClearAlerts: () => void;
  unreadCount: number;
  showAlerts: boolean;
  setShowAlerts: (updater: boolean | ((prev: boolean) => boolean)) => void;
  onResetUnread: () => void;
  lastSyncedAt?: number | null;
  isOffline?: boolean;
  expiresAt?: number | null;
  hours?: number;
}

function formatSyncTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function formatExpiryLabel(exp: number): string {
  const ms = exp < 1_000_000_000_000 ? exp * 1000 : exp;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export default function DashboardHeader({
  user,
  tab,
  setTab,
  vis,
  accountsCount,
  readOnly,
  shareLabel,
  refreshing,
  onRefresh,
  onOpenShare,
  onSignOut,
  alerts,
  onClearAlerts,
  unreadCount,
  showAlerts,
  setShowAlerts,
  onResetUnread,
  lastSyncedAt = null,
  isOffline = false,
  expiresAt = null,
  hours = 24,
}: DashboardHeaderProps) {
  const alertsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showAlerts) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAlerts(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setShowAlerts(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [showAlerts, setShowAlerts]);

  const navButtons = (
    <nav className="aa-seg max-w-full overflow-x-auto kage-scroll" aria-label="เมนูหลัก">
      <button
        type="button"
        onClick={() => setTab('profile')}
        aria-current={tab === 'profile' ? 'page' : undefined}
      >
        โปรไฟล์ &amp; คลัง
      </button>
      {vis.overview && (
        <button
          type="button"
          onClick={() => setTab('overview')}
          aria-current={tab === 'overview' ? 'page' : undefined}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span className="tabular-nums">ภาพรวม ({accountsCount})</span>
        </button>
      )}
      {vis.history && (
        <button
          type="button"
          onClick={() => setTab('history')}
          aria-current={tab === 'history' ? 'page' : undefined}
        >
          ประวัติดรอป
        </button>
      )}
      {!readOnly && (
        <button
          type="button"
          onClick={() => setTab('keys')}
          aria-current={tab === 'keys' ? 'page' : undefined}
        >
          <KeyRound className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">API Keys</span>
        </button>
      )}
    </nav>
  );

  const syncTimeStr = lastSyncedAt ? formatSyncTime(lastSyncedAt) : null;
  const expiryStr = expiresAt ? formatExpiryLabel(expiresAt) : null;
  const hoursLabel = hours === 1 ? '1 ชม.' : hours === 168 ? '7 วัน' : `${hours} ชม.`;

  return (
    <header className="sticky top-0 z-20 shrink-0 pt-3 pb-2 pointer-events-none">
      <div className="max-w-[1520px] mx-auto px-3 sm:px-8 flex flex-col gap-2">
        {/* Floating Dual Pill Capsule Row */}
        <div className="flex items-center justify-between gap-2.5 w-full min-w-0">
          {/* Left Capsule: Logo + Desktop Nav */}
          <div className="awge-specular-top pointer-events-auto inline-flex items-center gap-3 rounded-full border border-white/[0.1] bg-[#0a0a0e]/84 backdrop-blur-2xl px-3 sm:px-4 h-12 shadow-[0_18px_48px_-10px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.09)] min-w-0">
            <NextyLogo size="sm" />

            <div className="hidden lg:flex items-center pl-3 border-l border-white/[0.08]">
              {navButtons}
            </div>
          </div>

          {/* Right Capsule: Status + Actions + User */}
          <div className="awge-specular-top pointer-events-auto inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-white/[0.1] bg-[#0a0a0e]/84 backdrop-blur-2xl px-2 sm:px-2.5 h-12 shadow-[0_18px_48px_-10px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.09)] shrink-0">
            {/* Live Sync / Offline Indicator (Desktop) */}
            {!readOnly && (isOffline || syncTimeStr) && (
              <span
                className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium tabular-nums ${
                  isOffline
                    ? 'bg-rose-500/15 text-rose-200'
                    : 'text-zinc-300'
                }`}
              >
                {isOffline ? (
                  <>
                    <WifiOff className="w-3 h-3 text-rose-400" />
                    <span>ออฟไลน์</span>
                  </>
                ) : (
                  <>
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    <span className="text-zinc-400">{syncTimeStr}</span>
                  </>
                )}
              </span>
            )}

            {!readOnly && accountsCount > 0 && (
              <button
                type="button"
                onClick={onOpenShare}
                title="สร้างลิงก์แชร์แบบดูอย่างเดียวให้ลูกค้า"
                aria-label="สร้างลิงก์แชร์"
                className="awge-sheen inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-100 active:scale-[0.96] transition-all cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">แชร์ลิงก์</span>
              </button>
            )}

            <div className="relative" ref={alertsRef}>
              <button
                type="button"
                onClick={() => {
                  setShowAlerts((v) => !v);
                  onResetUnread();
                }}
                title="แจ้งเตือนในเว็บ"
                aria-label="แจ้งเตือนในเว็บ"
                aria-expanded={showAlerts}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors relative cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-white text-[10px] font-bold text-zinc-950 flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showAlerts && (
                <div
                  role="region"
                  aria-label="แจ้งเตือนในเว็บล่าสุด"
                  className="awge-specular-top awge-view-enter fixed inset-x-3 top-16 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-3 sm:w-80 rounded-[24px] border border-white/[0.11] bg-[#0a0a0e]/95 backdrop-blur-2xl shadow-[0_28px_80px_-16px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.08)] p-4 z-50 space-y-2.5"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
                    <span className="text-xs font-semibold text-white">
                      แจ้งเตือนในเว็บล่าสุด
                    </span>
                    {alerts.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearAlerts}
                        className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                      >
                        ล้างทั้งหมด
                      </button>
                    )}
                  </div>
                  {alerts.length === 0 ? (
                    <div className="py-5 text-center text-xs text-zinc-400">
                      ยังไม่มีแจ้งเตือนใหม่ (ระบบเช็กอัตโนมัติทุก 15 วิ)
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto kage-scroll space-y-2 pr-1">
                      {alerts.map((a) => (
                        <div
                          key={a.id}
                          className={`rounded-2xl border p-2.5 text-xs ${
                            a.isRare
                              ? 'border-amber-500/35 bg-amber-950/20'
                              : 'border-white/[0.07] bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-white truncate">{a.title}</span>
                            <span className="text-[10px] text-zinc-400 shrink-0 tabular-nums">
                              {timeAgo(a.createdAt)}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                            {a.subtitle}
                          </div>
                          <div className="text-[11px] text-emerald-300 break-words whitespace-normal mt-1">
                            {a.rewards}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onRefresh}
              title="Refresh"
              aria-label="รีเฟรชข้อมูล"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            {!readOnly && (
              <div className="flex items-center gap-2 pl-2 border-l border-white/[0.08]">
                {user.avatar && (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    width={28}
                    height={28}
                    className="w-7 h-7 rounded-full border border-white/15"
                  />
                )}
                <span className="text-xs font-medium hidden md:inline text-zinc-100 max-w-[110px] truncate">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Sign out"
                  aria-label="ออกจากระบบ"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Scrollable Nav Pill Row */}
        <div className="pointer-events-auto flex lg:hidden items-center justify-start overflow-x-auto kage-scroll pb-0.5">
          {navButtons}
        </div>
      </div>

      {/* Always-Visible Customer Live Share Context Strip (Mobile + Desktop) */}
      {readOnly && (
        <div className="pointer-events-auto max-w-[1520px] mx-auto px-3 sm:px-8 mt-2">
          <div className="awge-specular-top rounded-full border border-white/[0.09] bg-[#0a0a0e]/84 backdrop-blur-2xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.75)]">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>{shareLabel || 'Nexty Shop Live'}</span>
              </span>
              <span className="text-zinc-400 shrink-0">Read-Only Live • ช่วง {hoursLabel}</span>
              {vis.focusKeywords.length > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-amber-200 truncate max-w-full">
                  โฟกัส: {vis.focusKeywords.join(', ')}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-zinc-400 tabular-nums shrink-0">
              {isOffline ? (
                <span className="inline-flex items-center gap-1 text-rose-300 font-medium">
                  <WifiOff className="w-3 h-3" />
                  ออฟไลน์
                </span>
              ) : syncTimeStr ? (
                <span className="inline-flex items-center gap-1.5 text-zinc-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  อัปเดตล่าสุด {syncTimeStr}
                </span>
              ) : null}
              {expiryStr && (
                <span className="inline-flex items-center gap-1 text-zinc-400">
                  <Clock className="w-3 h-3" />
                  หมดอายุ {expiryStr}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
