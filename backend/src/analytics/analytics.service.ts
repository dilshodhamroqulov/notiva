import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export interface MonthlyAnalyticsResult {
  year: number;
  month: number;
  daysCount: number;
  habitCount: number;
  totalDone: number;
  totalGoal: number;
  totalRemaining: number;
  overallPct: number;
  daily: Array<{
    day: number;
    dateKey: string;
    weekday: number;
    weekIndex: number;
    done: number;
    total: number;
    pct: number;
    isToday: boolean;
  }>;
  weeks: Array<{
    index: number;
    labelNum: number;
    startDay: number;
    endDay: number;
    done: number;
    possible: number;
    pct: number;
    activeAvgPct: number;
  }>;
  habitStats: Array<{
    id: string;
    name: string;
    emoji: string;
    timeSlot: string;
    done: number;
    goal: number;
    left: number;
    pct: number;
    currentStreak: number;
    bestStreak: number;
  }>;
  weekdayStats: Array<{
    jsDay: number;
    monIdx: number;
    avgPct: number;
    daysSampled: number;
    totalDone: number;
  }>;
  bestWeekday: { jsDay: number; monIdx: number; avgPct: number; totalDone: number } | null;
  weakestWeekday: { jsDay: number; monIdx: number; avgPct: number; totalDone: number } | null;
  bestSingleDay: { day: number; dateKey: string; done: number; pct: number } | null;
  bestWeek: { index: number; labelNum: number; activeAvgPct: number; done: number } | null;
  timeOfDayStats: Array<{ period: string; habitCount: number; done: number; pct: number }>;
  bestTimeOfDay: { period: string; habitCount: number; done: number; pct: number } | null;
  momentumDiff: number | null;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private pad2(n: number): string {
    return String(n).padStart(2, '0');
  }

  private toDateKey(year: number, month: number, day: number): string {
    return `${year}-${this.pad2(month + 1)}-${this.pad2(day)}`;
  }

  async getMonthlyAnalytics(
    userId: string,
    year: number,
    month: number,
  ): Promise<MonthlyAnalyticsResult> {
    const cacheKey = `analytics:${userId}:${year}-${this.pad2(month + 1)}`;
    const cached = await this.redis.getJson<MonthlyAnalyticsResult>(cacheKey);
    if (cached) return cached;

    const datePrefix = `${year}-${this.pad2(month + 1)}-`;
    const [habits, completions] = await Promise.all([
      this.prisma.habit.findMany({
        where: { userId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.habitCompletion.findMany({
        where: { userId, dateKey: { startsWith: datePrefix } },
        select: { habitId: true, dateKey: true },
      }),
    ]);

    const compMap: Record<string, Set<string>> = {};
    for (const c of completions) {
      if (!compMap[c.habitId]) compMap[c.habitId] = new Set();
      compMap[c.habitId].add(c.dateKey);
    }

    const result = this.compute(year, month, habits, compMap);
    await this.redis.setJson(cacheKey, result, 60);
    return result;
  }

  compute(
    year: number,
    month: number,
    habits: Array<{ id: string; name: string; emoji: string; goal: number; timeSlot: string }>,
    compMap: Record<string, Set<string>>,
    now: Date = new Date(),
  ): MonthlyAnalyticsResult {
    const daysCount = new Date(year, month + 1, 0).getDate();
    const habitCount = habits.length;
    const todayKey = this.toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
    const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
    const isPastMonth =
      year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth());
    const cutoffDay = isCurrentMonth ? now.getDate() : isPastMonth ? daysCount : 0;

    const daily: MonthlyAnalyticsResult['daily'] = [];
    for (let d = 1; d <= daysCount; d++) {
      const dateObj = new Date(year, month, d);
      const dateKey = this.toDateKey(year, month, d);
      let done = 0;
      for (const h of habits) {
        if (compMap[h.id]?.has(dateKey)) done++;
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

    const weeks: MonthlyAnalyticsResult['weeks'] = [];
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
      });
    }

    const habitStats = habits.map((h) => {
      let done = 0;
      let bestStreak = 0;
      let running = 0;
      for (let d = 1; d <= daysCount; d++) {
        const dk = this.toDateKey(year, month, d);
        if (compMap[h.id]?.has(dk)) {
          done++;
          running++;
          if (running > bestStreak) bestStreak = running;
        } else {
          running = 0;
        }
      }

      let currentStreak = 0;
      let checkDay = isCurrentMonth ? now.getDate() : daysCount;
      const todayDone =
        checkDay >= 1 && Boolean(compMap[h.id]?.has(this.toDateKey(year, month, checkDay)));
      if (!todayDone && isCurrentMonth && checkDay > 1) checkDay--;
      while (checkDay >= 1 && compMap[h.id]?.has(this.toDateKey(year, month, checkDay))) {
        currentStreak++;
        checkDay--;
      }

      const goal = Math.min(daysCount, Math.max(1, h.goal || daysCount));
      return {
        id: h.id,
        name: h.name,
        emoji: h.emoji,
        timeSlot: h.timeSlot,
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
    const weekdayStats = monFirstOrder.map((jsDay, monIdx) => {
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
    const timeOfDayStats = ['morning', 'afternoon', 'evening'].map((period) => {
      const pHabits = habitStats.filter((h) => (h.timeSlot || 'morning') === period);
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

    const momentumDiff =
      activeWeeks.length >= 2
        ? activeWeeks[activeWeeks.length - 1].activeAvgPct -
          activeWeeks[activeWeeks.length - 2].activeAvgPct
        : null;

    return {
      year,
      month,
      daysCount,
      habitCount,
      totalDone,
      totalGoal,
      totalRemaining,
      overallPct,
      daily,
      weeks,
      habitStats,
      weekdayStats,
      bestWeekday,
      weakestWeekday,
      bestSingleDay,
      bestWeek,
      timeOfDayStats,
      bestTimeOfDay,
      momentumDiff,
    };
  }
}
