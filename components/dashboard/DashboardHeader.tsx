'use client';

import { useEffect, useRef } from 'react';
import {
  Bell,
  Contrast,
  KeyRound,
  Layers,
  LogOut,
  RefreshCw,
  Share2,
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
  theme: 'kage' | 'mono';
  toggleTheme: () => void;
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
}

export default function DashboardHeader({
  user,
  tab,
  setTab,
  vis,
  accountsCount,
  readOnly,
  shareLabel,
  theme,
  toggleTheme,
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
          <span>ภาพรวม ({accountsCount})</span>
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

  return (
    <header className="sticky top-0 z-20 shrink-0 border-b border-red-500/25 bg-[#0c0709]/85 backdrop-blur-xl">
      <div className="max-w-[1520px] mx-auto px-3 sm:px-8 py-2.5 sm:py-0 sm:h-16 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
        {/* Top Row: Logo + Desktop Nav + Action Buttons */}
        <div className="flex items-center justify-between gap-2 w-full sm:w-auto sm:flex-1 min-w-0">
          <NextyLogo size="sm" />

          {/* Desktop Inline Nav */}
          <div className="hidden lg:flex items-center">{navButtons}</div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {!readOnly && accountsCount > 0 && (
              <button
                type="button"
                onClick={onOpenShare}
                title="สร้างลิงก์แชร์แบบดูอย่างเดียวให้ลูกค้า"
                aria-label="สร้างลิงก์แชร์"
                className="aa-btn !px-2.5 sm:!px-3"
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-300" />
                <span className="hidden sm:inline text-xs">แชร์ลิงก์</span>
              </button>
            )}

            {readOnly && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 border border-emerald-400/35 text-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {shareLabel || 'Live View'}
                {vis.focusKeywords.length > 0 && (
                  <span className="text-[10px] text-amber-200/90 border-l border-emerald-400/30 pl-1.5">
                    เฉพาะ: {vis.focusKeywords.join(', ')}
                  </span>
                )}
              </span>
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
                className="aa-btn aa-btn--icon relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showAlerts && (
                <div
                  role="region"
                  aria-label="แจ้งเตือนในเว็บล่าสุด"
                  className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-red-500/30 bg-[#12070a]/95 backdrop-blur-xl shadow-2xl p-3 z-50 space-y-2"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <span className="text-xs font-bold text-red-200">แจ้งเตือนในเว็บล่าสุด</span>
                    {alerts.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearAlerts}
                        className="text-[11px] text-zinc-400 hover:text-red-300 cursor-pointer"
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
                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                      {alerts.map((a) => (
                        <div
                          key={a.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            a.isRare
                              ? 'border-amber-500/45 bg-amber-950/25'
                              : 'border-red-500/20 bg-black/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white truncate">{a.title}</span>
                            <span className="text-[10px] text-zinc-400 shrink-0">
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
              onClick={toggleTheme}
              title={theme === 'mono' ? 'สลับกลับธีม Kage แดง-ดำ' : 'สลับเป็นธีมขาวดำ'}
              aria-label={theme === 'mono' ? 'สลับกลับธีม Kage' : 'สลับเป็นธีมขาวดำ'}
              className="aa-btn !px-2.5 sm:!px-3"
              aria-pressed={theme === 'mono'}
            >
              <Contrast className="w-4 h-4" />
              <span className="hidden sm:inline text-xs">
                {theme === 'mono' ? 'ขาวดำ' : 'Kage'}
              </span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              title="Refresh"
              aria-label="รีเฟรชข้อมูล"
              className="aa-btn aa-btn--icon"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-red-500/20">
              {user.avatar && (
                <img
                  src={user.avatar}
                  alt={user.name}
                  width={28}
                  height={28}
                  className="w-7 h-7 rounded-full border border-red-400/50"
                />
              )}
              <span className="text-xs font-medium hidden md:inline text-red-100 max-w-[120px] truncate">
                {user.name}
              </span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Sign out"
                  aria-label="ออกจากระบบ"
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-red-500/20 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile / Tablet Scrollable Nav Row */}
        <div className="flex lg:hidden items-center justify-start overflow-x-auto kage-scroll pb-0.5">
          {navButtons}
        </div>
      </div>
    </header>
  );
}
