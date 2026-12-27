import { AnalyticsService } from './analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

describe('AnalyticsService', () => {
  const service = new AnalyticsService({} as PrismaService, {} as RedisService);

  it('computes streaks, peak weekday, and monthly completion percentage accurately', () => {
    const habits = [
      { id: 'h1', name: 'Morning Run', emoji: 'run', goal: 10, timeSlot: 'morning' },
      { id: 'h2', name: 'Read 15 pages', emoji: 'book', goal: 10, timeSlot: 'evening' },
    ];

    // December 2026: Dec 1 is Tuesday, Dec 2 is Wednesday, Dec 3 is Thursday
    const compMap: Record<string, Set<string>> = {
      h1: new Set(['2026-12-01', '2026-12-02', '2026-12-03']),
      h2: new Set(['2026-12-02']),
    };

    const result = service.compute(2026, 11, habits, compMap, new Date(2026, 11, 3));

    expect(result.daysCount).toBe(31);
    expect(result.totalDone).toBe(4);
    expect(result.totalGoal).toBe(20);
    expect(result.overallPct).toBe(20);
    expect(result.habitStats[0].bestStreak).toBe(3);
    expect(result.habitStats[0].currentStreak).toBe(3);
    expect(result.bestSingleDay?.dateKey).toBe('2026-12-02');
    expect(result.bestSingleDay?.pct).toBe(100);
    expect(result.bestWeekday?.jsDay).toBe(3); // Wednesday
    expect(result.bestTimeOfDay?.period).toBe('morning');
  });
});
