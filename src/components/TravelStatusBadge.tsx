// src/components/TravelStatusBadge.tsx
import React from 'react';

type ChecklistItem = {
  checked?: boolean;
  isChecked?: boolean;
  done?: boolean;
  active?: boolean; // active === false 면 완료로 간주
};

const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ');

/** 준비/완료 뱃지 (회색/초록) */
export const ReadinessBadge: React.FC<{
  checklist?: ChecklistItem[];
  className?: string;
}> = ({ checklist = [], className = '' }) => {
  const total = checklist.length;
  const done = checklist.filter((it) =>
    Boolean(it.checked ?? it.isChecked ?? it.done ?? (it.active === false))
  ).length;
  const allDone = total > 0 && done === total;

  return (
    <span
      className={cx(
        'text-[11px] px-2 py-0.5 rounded-full',
        allDone ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-700',
        className
      )}
    >
      {allDone ? '완료' : '준비중'}
    </span>
  );
};

/** 임박/여행중 뱃지 (빨강 계열) */
export const ScheduleBadge: React.FC<{
  travelStart?: string;
  travelEnd?: string;
  imminentDays?: number; // 기본 2일
  className?: string;
}> = ({ travelStart, travelEnd, imminentDays = 2, className = '' }) => {
  const parseDay = (s?: string) => {
    if (!s) return null;
    const d = new Date(s.includes('T') ? s : `${s}T00:00:00`);
    if (isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    return d;
  };
  const start = parseDay(travelStart);
  const end = parseDay(travelEnd);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const inTrip = !!(start && end && today >= start && today <= end);
  const daysUntilStart =
    start != null ? Math.floor((start.getTime() - today.getTime()) / 86400000) : Infinity;
  const imminent = !inTrip && start != null && daysUntilStart <= imminentDays;

  if (!inTrip && !imminent) return null;

  const label = inTrip ? '여행중' : '임박';
  const style = inTrip ? 'bg-blue-500 text-white' : 'bg-red-400 text-white';

  return (
    <span className={cx('text-[11px] px-2 py-0.5 rounded-full', style, className)}>{label}</span>
  );
};
