'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Dumbbell, MapPin, X } from 'lucide-react';
import type { BranchRecord, PtPurchaseRecord, PtSessionRecord } from '@/lib/types';
import { toIstDateKey } from '@/lib/gym-rules';

interface PtSessionCalendarProps {
  mode: 'member' | 'trainer';
  sessions: PtSessionRecord[];
  branches: BranchRecord[];
  activePurchase?: PtPurchaseRecord | null;
  title?: string;
  compact?: boolean;
  detailMode?: 'inline' | 'drawer';
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatReadableDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return `${d} ${MONTH_NAMES[m - 1] ?? ''} ${y}`;
}

export function PtSessionCalendar({
  mode,
  sessions,
  branches,
  activePurchase = null,
  title,
  compact = false,
  detailMode = 'inline',
}: PtSessionCalendarProps) {
  const todayKey = toIstDateKey(new Date().toISOString()) || '2026-12-24';
  const [initY, initM] = todayKey.split('-').map(Number);

  const [viewYear, setViewYear] = useState(initY || 2026);
  const [viewMonth, setViewMonth] = useState((initM || 12) - 1);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setDrawerOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, b.name])),
    [branches],
  );

  const ptOnlySessions = useMemo(
    () =>
      sessions.filter(
        (s) => s.sessionType === 'PT' && s.status !== 'Cancelled',
      ),
    [sessions],
  );

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, PtSessionRecord[]>();
    for (const s of ptOnlySessions) {
      const key = String(s.scheduledDate ?? '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [ptOnlySessions]);

  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    let count = 0;
    let activeDays = 0;
    for (const [key, list] of sessionsByDate.entries()) {
      if (key.startsWith(prefix)) {
        activeDays += 1;
        count += list.length;
      }
    }
    return { count, activeDays };
  }, [sessionsByDate, viewYear, viewMonth]);

  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const firstDayOfWeek = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();

  const cells: Array<string | null> = [];
  for (let i = 0; i < firstDayOfWeek; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(
      `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    );
  }

  const selectedList = sessionsByDate.get(selectedDateKey) ?? [];

  const totalPkg = activePurchase?.totalSessions ?? 0;
  const remainingPkg = activePurchase?.remainingSessions ?? 0;
  const takenPkg = activePurchase
    ? Math.max(0, totalPkg - remainingPkg)
    : ptOnlySessions.filter((s) => s.status === 'Completed').length;

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function jumpToToday() {
    const [y, m] = todayKey.split('-').map(Number);
    setViewYear(y || 2026);
    setViewMonth((m || 12) - 1);
    setSelectedDateKey(todayKey);
  }

  return (
    <section
      className={`${
        compact ? '' : 'liquid-glass-card rounded-[18px] p-5 sm:p-6'
      } space-y-4`}
    >
      {/* Top Header + Summary */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[#2667FF]">
            <CalendarDays className="h-4 w-4" />
            <span className="text-[12px] font-semibold">
              {mode === 'member' ? 'PT Sessions' : 'PT Session Calendar'}
            </span>
          </div>
          <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-black mt-0.5">
            {title ?? (mode === 'member' ? 'PT session calendar' : 'Monthly session log')}
          </h2>
        </div>

        {mode === 'member' ? (
          activePurchase ? (
            <div className="flex flex-wrap items-center gap-4 text-[12px] tabular-nums">
              <div>
                <p className="text-[#737373]">Total taken</p>
                <p className="font-display text-[17px] font-semibold text-black">{takenPkg}</p>
              </div>
              <div>
                <p className="text-[#737373]">Remaining</p>
                <p className="font-display text-[17px] font-semibold text-[#2667FF]">
                  {remainingPkg}
                </p>
              </div>
              <div>
                <p className="text-[#737373]">Package</p>
                <p className="font-display text-[17px] font-semibold text-[#24292F]">{totalPkg}</p>
              </div>
            </div>
          ) : (
            <div className="text-[12px] tabular-nums sm:text-right">
              <p className="text-[#737373]">Completed</p>
              <p className="font-display text-[17px] font-semibold text-black">{takenPkg}</p>
            </div>
          )
        ) : (
          <div className="flex items-center gap-5 text-[12px] tabular-nums">
            <div>
              <p className="text-[#737373]">Month sessions</p>
              <p className="font-display text-[17px] font-semibold text-[#2667FF]">
                {monthStats.count}
              </p>
            </div>
            <div>
              <p className="text-[#737373]">Active days</p>
              <p className="font-display text-[17px] font-semibold text-black">
                {monthStats.activeDays}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Member package progress bar */}
      {mode === 'member' && activePurchase && (
        <div className="h-1.5 w-full rounded-full bg-black/[0.08] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#2667FF] transition-all duration-300"
            style={{
              width: `${Math.min(100, Math.round((takenPkg / Math.max(1, totalPkg)) * 100))}%`,
            }}
          />
        </div>
      )}

      <div className={compact || detailMode === 'drawer' ? 'space-y-3' : 'grid grid-cols-1 lg:grid-cols-12 gap-5'}>
        {/* Month Grid */}
        <div
          className={`${
            compact || detailMode === 'drawer' ? '' : 'lg:col-span-7'
          } rounded-[14px] border border-black/[0.07] bg-white/85 p-3.5 sm:p-4`}
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-[15px] font-semibold text-black">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToToday}
                className="mainline-btn-outline h-8 rounded-[8px] px-2.5 text-[11px] font-medium"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="mainline-btn-outline flex h-8 w-8 items-center justify-center rounded-[8px]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="mainline-btn-outline flex h-8 w-8 items-center justify-center rounded-[8px]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[11px] font-medium text-[#737373] py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((dateKey, idx) => {
              if (!dateKey) {
                return <div key={`empty-${idx}`} className="h-11 sm:h-12" aria-hidden="true" />;
              }
              const dayNum = Number(dateKey.slice(8, 10));
              const list = sessionsByDate.get(dateKey);
              const count = list?.length ?? 0;
              const isSelected = dateKey === selectedDateKey;
              const isToday = dateKey === todayKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => {
                    setSelectedDateKey(dateKey);
                    if (detailMode === 'drawer') {
                      setDrawerOpen(true);
                    }
                  }}
                  aria-label={`${formatReadableDate(dateKey)}${count > 0 ? `, ${count} PT session(s)` : ''}`}
                  className={`relative flex flex-col items-center justify-between h-11 sm:h-12 rounded-[10px] p-1 text-[12px] transition-all duration-150 tabular-nums border ${
                    isSelected
                      ? 'bg-[#2667FF] text-white border-[#2667FF] shadow-sm'
                      : count > 0
                        ? 'bg-[#2667FF]/[0.08] text-black border-[#2667FF]/25 hover:bg-[#2667FF]/[0.14]'
                        : isToday
                          ? 'bg-black/[0.04] text-black border-black/20 hover:bg-black/[0.07]'
                          : 'bg-white text-[#24292F] border-transparent hover:bg-black/[0.04]'
                  }`}
                >
                  <span className={`font-semibold leading-none ${isSelected ? 'text-white' : ''}`}>
                    {dayNum}
                  </span>
                  {count > 0 ? (
                    mode === 'trainer' ? (
                      <span
                        className={`text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-white/25 text-white'
                            : 'bg-[#2667FF] text-white'
                        }`}
                      >
                        {count}
                      </span>
                    ) : (
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isSelected ? 'bg-white' : 'bg-[#2667FF]'
                        }`}
                        aria-hidden="true"
                      />
                    )
                  ) : (
                    <span className="h-2" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {detailMode === 'drawer' ? (
          <p className="text-[12px] text-[#737373]">
            Click any date to open its session log in a side drawer.
          </p>
        ) : (
          /* Selected Date Detail (Inline) */
          <div
            className={`${
              compact ? '' : 'lg:col-span-5 flex flex-col'
            } rounded-[14px] border border-black/[0.07] bg-white/90 p-3.5 sm:p-4`}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/[0.06]">
              <div>
                <p className="text-[11px] font-medium text-[#737373]">Selected date</p>
                <h3 className="font-display text-[15px] font-semibold text-black">
                  {formatReadableDate(selectedDateKey)}
                </h3>
              </div>
              <span
                className={`text-[12px] font-semibold tabular-nums ${
                  selectedList.length > 0 ? 'text-[#2667FF]' : 'text-[#737373]'
                }`}
              >
                {selectedList.length > 0
                  ? `${selectedList.length} session${selectedList.length > 1 ? 's' : ''}`
                  : 'No sessions'}
              </span>
            </div>

            {selectedList.length === 0 ? (
              <div className="py-5 text-center">
                <Dumbbell className="h-5 w-5 text-[#A1A1A1] mx-auto mb-1.5" />
                <p className="text-[12px] text-[#737373]">
                  {mode === 'member'
                    ? 'No PT session recorded on this date.'
                    : 'Select a highlighted date to inspect members trained.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.06] mt-1">
                {selectedList.map((s) => (
                  <div key={s.id} className="py-2.5 first:pt-1.5 last:pb-0 space-y-1 text-[13px]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-black truncate">
                          {mode === 'trainer' ? s.memberName : s.trainerName}
                        </p>
                        <p className="text-[12px] text-[#24292F]">
                          {s.workoutSummary || 'Personal Training Session'}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A] shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed
                      </span>
                    </div>
                    <p className="flex items-center gap-1 text-[11px] text-[#737373]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>{branchNameById.get(s.branchId) ?? 'Studio'}</span>
                      {mode === 'member' && s.trainerName && <span>· Coach {s.trainerName}</span>}
                    </p>
                    {s.notes && (
                      <p className="text-[12px] text-[#525252] bg-[#FAFAFA] rounded-[8px] px-2.5 py-1.5 border border-black/[0.05]">
                        {s.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Side Drawer for date details (drawer mode) */}
      {detailMode === 'drawer' && drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`PT sessions for ${formatReadableDate(selectedDateKey)}`}
        >
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-black/[0.08]">
            <div className="flex items-start justify-between gap-3 border-b border-black/[0.08] px-5 py-4">
              <div>
                <p className="text-[11px] font-medium text-[#737373]">PT session log</p>
                <h3 className="font-display text-[18px] font-semibold text-black mt-0.5">
                  {formatReadableDate(selectedDateKey)}
                </h3>
                <p className="text-[12px] font-medium text-[#2667FF] mt-0.5 tabular-nums">
                  {selectedList.length > 0
                    ? `${selectedList.length} session${selectedList.length > 1 ? 's' : ''} logged`
                    : 'No sessions logged'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close session drawer"
                className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-black/10 text-[#525252] hover:bg-black/[0.04] hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {selectedList.length === 0 ? (
                <div className="py-12 text-center">
                  <Dumbbell className="h-6 w-6 text-[#A1A1A1] mx-auto mb-2" />
                  <p className="text-[13px] font-medium text-[#24292F]">
                    No PT sessions recorded on this date
                  </p>
                  <p className="text-[12px] text-[#737373] mt-1">
                    Use the Log PT session form to record a walk-in session.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-black/[0.07]">
                  {selectedList.map((s) => (
                    <div key={s.id} className="py-4 first:pt-0 space-y-2 text-[13px]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-black text-[14px]">
                            {mode === 'trainer' ? s.memberName : s.trainerName}
                          </p>
                          <p className="text-[13px] text-[#24292F] mt-0.5">
                            {s.workoutSummary || 'Personal Training Session'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A] shrink-0">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {s.status}
                        </span>
                      </div>
                      <p className="flex items-center gap-1.5 text-[12px] text-[#737373]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>{branchNameById.get(s.branchId) ?? 'Studio'}</span>
                        {s.trainerName && mode === 'trainer' && (
                          <span>· Coach {s.trainerName}</span>
                        )}
                      </p>
                      {s.notes && (
                        <p className="text-[12px] text-[#525252] bg-[#FAFAFA] rounded-[10px] px-3 py-2 border border-black/[0.05] leading-relaxed">
                          {s.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-black/[0.08] px-5 py-3 flex justify-end">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="mainline-btn-outline h-9 rounded-[10px] px-4 text-[13px] font-medium"
              >
                Close
              </button>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
