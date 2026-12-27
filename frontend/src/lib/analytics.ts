import { Habit, ScheduleItem, WeekColor } from '../types/notiva';
import { getTodayKey, parseDateKey, toDateKey, WEEK_COLORS } from './dateUtils';

export interface DailyStat {
  day: number;
  dateKey: string;
  weekday: number;
  weekIndex: number;
  done: number;
  total: number;
  pct: number;
  isToday: boolean;
}

export interface WeekStat {
  index: number;
  labelNum: number;
  startDay: number;
  endDay: number;
  done: number;
  possible: number;
  pct: number;
  activeAvgPct: number;
  color: WeekColor;
}

export interface HabitStat extends Habit {
  done: number;
  left: number;
  pct: number;
  currentStreak: number;
  bestStreak: number;
}

export interface WeekdayStat {
  jsDay: number;
  monIdx: number;
  avgPct: number;
  daysSampled: number;
  totalDone: number;
}

export interface ComputedAnalytics {
  year: number;
  month: number;
  daysCount: number;
  habitCount: number;
  daily: DailyStat[];
  weeks: WeekStat[];
  habitStats: HabitStat[];
  totalDone: number;
  totalGoal: number;
  totalRemaining: number;
  overallPct: number;
  weekdayStats: WeekdayStat[];
  bestWeekday: WeekdayStat | null;
  weakestWeekday: WeekdayStat | null;
  bestSingleDay: DailyStat | null;
  bestWeek: WeekStat | null;
  timeOfDayStats: Array<{ period: 'morning' | 'afternoon' | 'evening'; habitCount: number; done: number; pct: number }>;
  bestTimeOfDay: { period: 'morning' | 'afternoon' | 'evening'; habitCount: number; done: number; pct: number } | null;
  todayEntry: DailyStat | null;
  topStreakHabit: HabitStat | null;
}

export function getScheduleItemsForDate(items: ScheduleItem[], dateKey: string): ScheduleItem[] {
  const wd = parseDateKey(dateKey).getDay();
  return items
    .filter((item) => {
      if (item.repeat === 'daily') return true;
      if (item.repeat === 'weekdays') return wd >= 1 && wd <= 5;
      if (item.repeat === 'weekends') return wd === 0 || wd === 6;
      if (item.repeat === 'once') return item.dateKey === dateKey;
      return true;
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function computeAnalytics(
  year: number,
  month: number,
  habits: Habit[],
  completions: Record<string, Record<string, boolean>>,
): ComputedAnalytics {
  const daysCount = new Date(year, month + 1, 0).getDate();
  const habitCount = habits.length;
  const todayKey = getTodayKey();
  const now = new Date();
  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
  const isPastMonth = year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth());
  const cutoffDay = isCurrentMonth ? now.getDate() : isPastMonth ? daysCount : 0;

  const daily: DailyStat[] = [];
  for (let d = 1; d <= daysCount; d++) {
    const dateObj = new Date(year, month, d);
    const dateKey = toDateKey(year, month, d);
    let done = 0;
    for (const h of habits) {
      if (completions[h.id]?.[dateKey]) done++;
    }
    daily.push({
      day: d,
      dateKey,
      weekday: dateObj.getDay(),
      weekIndex: Math.min(4, Math.floor((d - 1) / 7)),
      done,
      total: habitCount,
      pct: habitCount > 0 ? Math.round((done / habitCount) * 100) : 0,
      isToday: dateKey === todayKey,
    });
  }

  const weeks: WeekStat[] = [];
  for (let w = 0; w < 5; w++) {
    const startDay = w * 7 + 1;
    if (startDay > daysCount) break;
    const endDay = Math.min(daysCount, (w + 1) * 7);
    const slice = daily.slice(startDay - 1, endDay);
    const done = slice.reduce((s, x) => s + x.done, 0);
    const possible = slice.length * habitCount;
    const evalDays = slice.filter((x) => x.done > 0 || x.day <= cutoffDay);
    const activeAvgPct =
      evalDays.length > 0
        ? Math.round(evalDays.reduce((s, x) => s + x.pct, 0) / evalDays.length)
        : 0;
    weeks.push({
      index: w,
      labelNum: w + 1,
      startDay,
      endDay,
      done,
      possible,
      pct: possible > 0 ? Math.round((done / possible) * 100) : 0,
      activeAvgPct,
      color: WEEK_COLORS[w],
    });
  }

  const habitStats: HabitStat[] = habits.map((h) => {
    let done = 0;
    let bestStreak = 0;
    let running = 0;
    for (let d = 1; d <= daysCount; d++) {
      const dk = toDateKey(year, month, d);
      if (completions[h.id]?.[dk]) {
        done++;
        running++;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    }

    let currentStreak = 0;
    let checkDay = isCurrentMonth ? now.getDate() : daysCount;
    const todayDone = checkDay >= 1 && Boolean(completions[h.id]?.[toDateKey(year, month, checkDay)]);
    if (!todayDone && isCurrentMonth && checkDay > 1) checkDay--;
    while (checkDay >= 1 && completions[h.id]?.[toDateKey(year, month, checkDay)]) {
      currentStreak++;
      checkDay--;
    }

    const goal = Math.min(daysCount, Math.max(1, h.goal || daysCount));
    return {
      ...h,
      done,
      goal,
      left: Math.max(0, goal - done),
      pct: Math.min(100, Math.round((done / goal) * 100)),
      currentStreak,
      bestStreak,
    };
  });

  const totalDone = daily.reduce((s, d) => s + d.done, 0);
  const totalGoal = habitStats.reduce((s, h) => s + h.goal, 0);
  const totalRemaining = Math.max(0, totalGoal - totalDone);
  const overallPct =
    totalGoal > 0 ? Math.min(100, Number(((totalDone / totalGoal) * 100).toFixed(1))) : 0;

  const monFirstOrder = [1, 2, 3, 4, 5, 6, 0];
  const weekdayStats: WeekdayStat[] = monFirstOrder.map((jsDay, monIdx) => {
    const matching = daily.filter((d) => d.weekday === jsDay && (d.done > 0 || d.day <= cutoffDay));
    const totalDayDone = matching.reduce((s, d) => s + d.done, 0);
    const avgPct =
      matching.length > 0
        ? Math.round(matching.reduce((s, d) => s + d.pct, 0) / matching.length)
        : 0;
    return { jsDay, monIdx, avgPct, daysSampled: matching.length, totalDone: totalDayDone };
  });

  const sampled = weekdayStats.filter((w) => w.daysSampled > 0 && w.totalDone > 0);
  const bestWeekday = sampled.length
    ? [...sampled].sort((a, b) => b.avgPct - a.avgPct || b.totalDone - a.totalDone)[0]
    : null;
  const evaluated = weekdayStats.filter((w) => w.daysSampled > 0);
  const weakestWeekday =
    sampled.length && evaluated.length
      ? [...evaluated].sort((a, b) => a.avgPct - b.avgPct || a.totalDone - b.totalDone)[0]
      : null;

  const activeDaily = daily.filter((d) => d.done > 0);
  const bestSingleDay = activeDaily.length
    ? [...activeDaily].sort((a, b) => b.pct - a.pct || b.done - a.done || b.day - a.day)[0]
    : null;

  const activeWeeks = weeks.filter((w) => w.done > 0);
  const bestWeek = activeWeeks.length
    ? [...activeWeeks].sort((a, b) => b.activeAvgPct - a.activeAvgPct || b.done - a.done)[0]
    : null;

  const evaluatedDaysCount = Math.max(
    1,
    daily.filter((d) => d.done > 0 || d.day <= cutoffDay).length,
  );
  const periods: Array<'morning' | 'afternoon' | 'evening'> = ['morning', 'afternoon', 'evening'];
  const timeOfDayStats = periods.map((period) => {
    const pHabits = habitStats.filter((h) => h.timeSlot === period);
    const pDone = pHabits.reduce((s, h) => s + h.done, 0);
    const pPossible = pHabits.length * evaluatedDaysCount;
    return {
      period,
      habitCount: pHabits.length,
      done: pDone,
      pct: pPossible > 0 ? Math.min(100, Math.round((pDone / pPossible) * 100)) : 0,
    };
  });
  const bestTimeOfDay = timeOfDayStats.some((p) => p.done > 0)
    ? [...timeOfDayStats].sort((a, b) => b.pct - a.pct || b.done - a.done)[0]
    : null;

  const todayEntry = daily.find((d) => d.isToday) || null;
  const topStreakHabit = habitStats.some((h) => h.bestStreak > 0)
    ? [...habitStats].sort((a, b) => b.bestStreak - a.bestStreak || b.currentStreak - a.currentStreak)[0]
    : null;

  return {
    year,
    month,
    daysCount,
    habitCount,
    daily,
    weeks,
    habitStats,
    totalDone,
    totalGoal,
    totalRemaining,
    overallPct,
    weekdayStats,
    bestWeekday,
    weakestWeekday,
    bestSingleDay,
    bestWeek,
    timeOfDayStats,
    bestTimeOfDay,
    todayEntry,
    topStreakHabit,
  };
}
