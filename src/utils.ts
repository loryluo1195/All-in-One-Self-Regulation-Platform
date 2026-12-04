/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnnualGoals, AppPlannerData, HabitItem, parseGoalText, PomodoroSession, TimeSlotConfig } from './types';

export const LEGACY_ANNUAL_YEAR = 2026;

export function getAnnualGoalsByYear(data: Pick<AppPlannerData, 'annualGoals' | 'annualGoalsByYear'>): Record<number, AnnualGoals> {
  return {
    [LEGACY_ANNUAL_YEAR]: data.annualGoals,
    ...data.annualGoalsByYear
  };
}

export function getLocalMonth(date = new Date()) {
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function getRecentPlanMonths(goalsByYear: Record<number, AnnualGoals>, selectedYear: number, today = new Date()) {
  const { year, month } = getLocalMonth(today);
  const currentIndex = year * 12 + month - 1;
  const yearStart = selectedYear * 12;
  const recentStart = currentIndex - 1;
  const recentEnd = currentIndex + 5;
  const overlapsRecent = yearStart <= recentEnd && yearStart + 11 >= recentStart;
  const start = overlapsRecent ? recentStart : yearStart - 1;
  const end = overlapsRecent ? recentEnd : yearStart + 11;
  const months = Array.from({ length: end - start + 1 }, (_, offset) => {
    const index = start + offset;
    const year = Math.floor(index / 12);
    const month = index % 12 + 1;
    const goal = parseGoalText(goalsByYear[year]?.[month]);
    return { year, month, goal, hasGoal: Boolean(goal.title.trim() || goal.description.trim()) };
  });
  const first = months.findIndex(item => item.hasGoal);
  if (first === -1) return [];
  let last = months.length - 1;
  while (!months[last].hasGoal) last -= 1;
  return months.slice(first, last + 1);
}

// Rounds any date to the Monday of its week
export function getMonday(d: Date): Date {
  const date = new Date(d.getTime());
  const day = date.getDay();
  // Sunday is 0 inside getDay(), so if sunday we subtract 6, otherwise we subtract (day - 1)
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(date.setDate(diff));
  // Standardize time so comparison works nicely
  monday.setHours(0, 0, 0, 0);
  return monday;
}

// Format Date as "YYYY-MM-DD"
export function formatDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// Older exports contain a local calendar date instead of a completion timestamp.
export function getSessionDateString(session: PomodoroSession): string {
  const completedAt = session?.completedAt;
  if (typeof completedAt !== 'string') return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(completedAt)) return completedAt;

  const date = new Date(completedAt);
  return Number.isNaN(date.getTime()) ? '' : formatDate(date);
}

export function getSessionMinutes(session: PomodoroSession): number {
  const minutes = Number(session?.durationMinutes);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
}

export function getPomodoroMinutesByDate(sessions: PomodoroSession[] = []): Map<string, number> {
  const totals = new Map<string, number>();
  if (!Array.isArray(sessions)) return totals;
  for (const session of sessions) {
    const date = getSessionDateString(session);
    if (date) totals.set(date, (totals.get(date) ?? 0) + getSessionMinutes(session));
  }
  return totals;
}

// Format Date as "M月D日"
export function formatMonthAndDay(date: Date): string {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return `${m}月${d}日`;
}

// Convert "YYYY-MM-DD" string back to Date
export function parseDateString(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

// Adds days to a date helper
export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  result.setDate(result.getDate() + days);
  return result;
}

// Get number of days in a given month of a year
export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

// Default 10 habits blank initially for user customization
export const DEFAULT_HABIT_NAMES = Array(10).fill('');

export const getDefaultHabits = (): HabitItem[] => {
  return DEFAULT_HABIT_NAMES.map((name, i) => ({
    id: `habit-${i + 1}`,
    name
  }));
};

// Default Weekly Time Slots matching 2h intervals starting at 6:00 and ending at 22:00
export const DEFAULT_TIME_SLOTS: TimeSlotConfig[] = [
  { id: 'slot-1', timeRange: '6:00-8:00', defaultText: '', hours: 2.0 },
  { id: 'slot-2', timeRange: '8:00-10:00', defaultText: '', hours: 2.0 },
  { id: 'slot-3', timeRange: '10:00-12:00', defaultText: '', hours: 2.0 },
  { id: 'slot-4', timeRange: '12:00-14:00', defaultText: '', hours: 2.0 },
  { id: 'slot-5', timeRange: '14:00-16:00', defaultText: '', hours: 2.0 },
  { id: 'slot-6', timeRange: '16:00-18:00', defaultText: '', hours: 2.0 },
  { id: 'slot-7', timeRange: '18:00-20:00', defaultText: '', hours: 2.0 },
  { id: 'slot-8', timeRange: '20:00-22:00', defaultText: '', hours: 2.0 }
];

export const WEEKDAYS_CN = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
export const SHORT_WEEKDAYS_CN = ['一', '二', '三', '四', '五', '六', '日'];

// Chinese Public Statutory Holidays Map for 2025, 2026, 2027
export const CHINESE_HOLIDAYS_MAP: Record<string, string> = {
  // 2025 Holidays
  "2025-01-01": "元旦",
  "2025-01-28": "除夕", "2025-01-29": "春节", "2025-01-30": "春节", "2025-01-31": "春节", "2025-02-01": "春节", "2025-02-02": "春节", "2025-02-03": "春节",
  "2025-04-04": "清明节", "2025-04-05": "清明节", "2025-04-06": "清明节",
  "2025-05-01": "劳动节", "2025-05-02": "劳动节", "2025-05-03": "劳动节", "2025-05-04": "劳动节", "2025-05-05": "劳动节",
  "2025-05-31": "端午节", "2025-06-01": "端午节", "2025-06-02": "端午节",
  "2025-10-01": "国庆节", "2025-10-02": "国庆节", "2025-10-03": "国庆节", "2025-10-04": "国庆节", "2025-10-05": "国庆节", "2025-10-06": "中秋节/国庆", "2025-10-07": "中秋节/国庆", "2025-10-08": "中秋节/国庆",

  // 2026 Holidays
  "2026-01-01": "元旦",
  "2026-02-17": "除夕", "2026-02-18": "春节", "2026-02-19": "春节", "2026-02-20": "春节", "2026-02-21": "春节", "2026-02-22": "春节", "2026-02-23": "春节",
  "2026-04-04": "清明节", "2026-04-05": "清明节", "2026-04-06": "清明节",
  "2026-05-01": "劳动节", "2026-05-02": "劳动节", "2026-05-03": "劳动节", "2026-05-04": "劳动节", "2026-05-05": "劳动节",
  "2026-06-19": "端午节", "2026-06-20": "端午节", "2026-06-21": "端午节",
  "2026-09-25": "中秋节", "2026-09-26": "中秋节", "2026-09-27": "中秋节",
  "2026-10-01": "国庆节", "2026-10-02": "国庆节", "2026-10-03": "国庆节", "2026-10-04": "国庆节", "2026-10-05": "国庆节", "2026-10-06": "国庆节", "2026-10-07": "国庆节",

  // 2027 Holidays
  "2027-01-01": "元旦",
  "2027-02-06": "除夕", "2027-02-07": "春节", "2027-02-08": "春节", "2027-02-09": "春节", "2027-02-10": "春节", "2027-02-11": "春节", "2027-02-12": "春节",
  "2027-04-04": "清明节", "2027-04-05": "清明节", "2027-04-06": "清明节",
  "2027-05-01": "劳动节", "2027-05-02": "劳动节", "2027-05-03": "劳动节", "2027-05-04": "劳动节", "2027-05-05": "劳动节",
  "2027-06-09": "端午节", "2027-06-10": "端午节", "2027-06-11": "端午节",
  "2027-09-15": "中秋节", "2027-09-16": "中秋节", "2027-09-17": "中秋节",
  "2027-10-01": "国庆节", "2027-10-02": "国庆节", "2027-10-03": "国庆节", "2027-10-04": "国庆节", "2027-10-05": "国庆节", "2027-10-06": "国庆节", "2027-10-07": "国庆节",
};

export const getChineseHoliday = (year: number, month: number, day: number): string | null => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const key = `${year}-${pad(month)}-${pad(day)}`;
  if (CHINESE_HOLIDAYS_MAP[key]) {
    return CHINESE_HOLIDAYS_MAP[key];
  }
  // Standard solar fallbacks for quick redundancy
  if (month === 1 && day === 1) return '元旦';
  if (month === 5 && day === 1) return '劳动节';
  if (month === 10 && day >= 1 && day <= 7) return '国庆节';
  return null;
};

