'use client';

import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, LogIn, LogOut, MapPin } from 'lucide-react';
import type { AttendanceRecordItem, BranchRecord } from '@/lib/types';
import {
  computeWorkoutDurationMinutes,
  formatDurationMinutes,
  groupAttendanceByIstDate,
  toIstDateKey,
} from '@/lib/gym-rules';

interface AttendanceCalendarViewProps {
  attendance: AttendanceRecordItem[];
  branches: BranchRecord[];
  homeBranchId?: number;
  title?: string;
  showDuration?: boolean;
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

function formatIstTime(iso: string | null): string {
  if (!iso) return 'Active inside';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

function formatReadableDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return `${d} ${MONTH_NAMES[m - 1] ?? ''} ${y}`;
}

export function AttendanceCalendarView({
  attendance,
  branches,
  homeBranchId,
  title = 'Check-in / Check-out & workout calendar',
  showDuration = true,
}: AttendanceCalendarViewProps) {
  const todayKey = toIstDateKey(new Date().toISOString()) || '2026-12-22';
  const [initY, initM] = todayKey.split('-').map(Number);

  const [viewYear, setViewYear] = useState(initY || 2026);
  const [viewMonth, setViewMonth] = useState((initM || 12) - 1); // 0-indexed
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, b.name])),
    [branches],
  );

  const groupedByDate = useMemo(
    () => groupAttendanceByIstDate(attendance),
    [attendance],
  );

  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const firstDayOfWeek = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();

  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    let totalVisits = 0;
    let totalMinutes = 0;
    let activeDays = 0;
    for (const [key, summary] of groupedByDate.entries()) {
      if (key.startsWith(prefix)) {
        activeDays += 1;
        totalVisits += summary.visitCount;
        totalMinutes += summary.totalMinutes;
      }
    }
    return { activeDays, totalVisits, totalMinutes };
  }, [groupedByDate, viewYear, viewMonth]);

  const selectedSummary = groupedByDate.get(selectedDateKey);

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

  const cells: Array<string | null> = [];
  for (let i = 0; i < firstDayOfWeek; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(
      `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    );
  }

  return (
    <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[#2667FF]">
            <CalendarDays className="h-4 w-4" />
            <span className="text-[12px] font-semibold">
              {showDuration ? 'Attendance & Workout Time' : 'Attendance'}
            </span>
          </div>
          <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-black mt-0.5">
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-[12px] tabular-nums">
          <div>
            <p className="text-[#737373]">Days attended</p>
            <p className="font-semibold text-black">{monthStats.activeDays}</p>
          </div>
          <div>
            <p className="text-[#737373]">Check-ins</p>
            <p className="font-semibold text-black">{monthStats.totalVisits}</p>
          </div>
          {showDuration && (
            <div>
              <p className="text-[#737373]">Month workout</p>
              <p className="font-semibold text-[#2667FF]">
                {formatDurationMinutes(monthStats.totalMinutes)}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Month Calendar */}
        <div className="lg:col-span-7 rounded-[14px] border border-black/[0.07] bg-white/80 p-4">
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
                return <div key={`empty-${idx}`} className="h-12 sm:h-14" aria-hidden="true" />;
              }
              const dayNum = Number(dateKey.slice(8, 10));
              const summary = groupedByDate.get(dateKey);
              const isSelected = dateKey === selectedDateKey;
              const isToday = dateKey === todayKey;
              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(dateKey)}
                  aria-label={`${formatReadableDate(dateKey)}${summary ? `, ${summary.visitCount} visit(s)` : ''}`}
                  className={`relative flex flex-col items-center justify-between h-12 sm:h-14 rounded-[10px] p-1.5 text-[12px] transition-all duration-150 tabular-nums border ${
                    isSelected
                      ? 'bg-[#2667FF] text-white border-[#2667FF] shadow-sm'
                      : summary
                        ? 'bg-[#2667FF]/[0.07] text-black border-[#2667FF]/20 hover:bg-[#2667FF]/[0.13]'
                        : isToday
                          ? 'bg-black/[0.04] text-black border-black/20 hover:bg-black/[0.07]'
                          : 'bg-white text-[#24292F] border-transparent hover:bg-black/[0.04]'
                  }`}
                >
                  <span className={`font-semibold leading-none ${isSelected ? 'text-white' : ''}`}>
                    {dayNum}
                  </span>
                  {summary ? (
                    showDuration ? (
                      <span
                        className={`text-[10px] leading-none font-medium truncate max-w-full ${
                          isSelected ? 'text-white/95' : 'text-[#0550AE]'
                        }`}
                      >
                        {summary.hasActiveSession && summary.totalMinutes === 0
                          ? 'Live'
                          : formatDurationMinutes(summary.totalMinutes)}
                      </span>
                    ) : (
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isSelected ? 'bg-white' : 'bg-[#16A34A]'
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

        {/* Selected Date Detail Log */}
        <div className="lg:col-span-5 rounded-[14px] border border-black/[0.07] bg-white/85 p-4 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-black/[0.07]">
            <div>
              <p className="text-[11px] font-medium text-[#737373]">Selected date</p>
              <h3 className="font-display text-[16px] font-semibold text-black">
                {formatReadableDate(selectedDateKey)}
              </h3>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-[11px] text-[#737373]">
                {showDuration ? 'Total workout' : 'Status'}
              </p>
              <p
                className={`font-display text-[16px] font-semibold ${
                  showDuration
                    ? 'text-[#2667FF]'
                    : selectedSummary && selectedSummary.visitCount > 0
                      ? 'text-[#16A34A]'
                      : 'text-[#737373]'
                }`}
              >
                {showDuration
                  ? selectedSummary
                    ? selectedSummary.hasActiveSession && selectedSummary.totalMinutes === 0
                      ? 'In progress'
                      : formatDurationMinutes(selectedSummary.totalMinutes)
                    : '0m'
                  : selectedSummary && selectedSummary.visitCount > 0
                    ? 'Attended'
                    : 'No visit'}
              </p>
            </div>
          </div>

          {!selectedSummary || selectedSummary.records.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <Clock className="h-6 w-6 text-[#A1A1A1] mb-2" />
              <p className="text-[13px] font-medium text-[#24292F]">No check-ins on this date</p>
              <p className="text-[12px] text-[#737373] mt-0.5">
                {showDuration
                  ? 'Select a marked date to view workout timings.'
                  : 'Select a marked date to view attendance.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] overflow-y-auto max-h-[300px]">
              {selectedSummary.records.map((rec) => {
                const durMin = computeWorkoutDurationMinutes(rec.checkInAt, rec.checkOutAt);
                const bName = branchNameById.get(rec.branchId) ?? 'Studio';
                const isVisiting = Boolean(homeBranchId && rec.branchId !== homeBranchId);
                return (
                  <div key={rec.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-black">
                        <MapPin className="h-3.5 w-3.5 text-[#2667FF]" />
                        {bName}
                        {isVisiting && (
                          <span className="text-[11px] text-[#0550AE]">(Visiting)</span>
                        )}
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          showDuration ? 'text-[#2667FF]' : 'text-[#16A34A]'
                        }`}
                      >
                        {showDuration
                          ? rec.checkOutAt
                            ? formatDurationMinutes(durMin)
                            : 'Checked in'
                          : 'Checked in'}
                      </span>
                    </div>

                    {showDuration ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#24292F] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <LogIn className="h-3 w-3 text-[#16A34A]" />
                          In: {formatIstTime(rec.checkInAt)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <LogOut className="h-3 w-3 text-[#D97706]" />
                          Out: {formatIstTime(rec.checkOutAt)}
                        </span>
                        <span className="text-[#737373]">{rec.method}</span>
                      </div>
                    ) : (
                      <p className="text-[12px] text-[#737373]">
                        Attended · {rec.method} check-in
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
