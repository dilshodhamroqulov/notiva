import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export interface WorkspacePayload {
  habits: Array<{
    id: string;
    emoji?: string;
    name: string;
    goal?: number;
    timeSlot?: string;
    startTime?: string;
    endTime?: string;
    category?: string;
  }>;
  completions?: Record<string, Record<string, boolean>>;
  scheduleItems?: Array<{
    id: string;
    emoji?: string;
    title: string;
    startTime?: string;
    endTime?: string;
    priority?: string;
    repeat?: string;
    dateKey?: string;
    habitId?: string;
  }>;
  scheduleDone?: Record<string, Record<string, boolean>>;
  dayNotes?: Record<string, string>;
  hasCreatedFirstItem?: boolean;
  updatedAt?: number;
}

@Injectable()
export class SyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getWorkspace(userId: string) {
    const [user, habits, habitComps, scheduleItems, schedComps, notes] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.habit.findMany({ where: { userId }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.habitCompletion.findMany({ where: { userId }, select: { habitId: true, dateKey: true } }),
      this.prisma.scheduleItem.findMany({ where: { userId }, orderBy: { startTime: 'asc' } }),
      this.prisma.scheduleCompletion.findMany({ where: { userId }, select: { scheduleItemId: true, dateKey: true } }),
      this.prisma.dayNote.findMany({ where: { userId } }),
    ]);

    if (!user || (!user.hasCreatedFirstItem && habits.length === 0 && scheduleItems.length === 0)) {
      return { hasData: false };
    }

    const completions: Record<string, Record<string, boolean>> = {};
    for (const c of habitComps) {
      if (!completions[c.habitId]) completions[c.habitId] = {};
      completions[c.habitId][c.dateKey] = true;
    }

    const scheduleDone: Record<string, Record<string, boolean>> = {};
    for (const sc of schedComps) {
      if (!scheduleDone[sc.dateKey]) scheduleDone[sc.dateKey] = {};
      scheduleDone[sc.dateKey][sc.scheduleItemId] = true;
    }

    const dayNotes: Record<string, string> = {};
    for (const n of notes) {
      dayNotes[n.dateKey] = n.content;
    }

    return {
      hasData: true,
      data: {
        habits: habits.map((h) => ({
          id: h.id,
          emoji: h.emoji,
          name: h.name,
          goal: h.goal,
          timeSlot: h.timeSlot,
          startTime: h.startTime,
          endTime: h.endTime,
          category: h.category,
        })),
        completions,
        scheduleItems: scheduleItems.map((s) => ({
          id: s.id,
          emoji: s.emoji,
          title: s.title,
          startTime: s.startTime,
          endTime: s.endTime,
          priority: s.priority,
          repeat: s.repeat,
          dateKey: s.dateKey,
          habitId: s.habitId || '',
        })),
        scheduleDone,
        dayNotes,
        hasCreatedFirstItem: user.hasCreatedFirstItem,
        updatedAt: user.updatedAt.getTime(),
      },
    };
  }

  async saveWorkspace(userId: string, payload: WorkspacePayload) {
    if (!payload || !Array.isArray(payload.habits)) {
      throw new BadRequestException({ error: 'invalid_json' });
    }

    const habits = payload.habits.slice(0, 200);
    const scheduleItems = Array.isArray(payload.scheduleItems)
      ? payload.scheduleItems.slice(0, 300)
      : [];
    const validHabitIds = new Set(habits.map((h) => h.id));
    const validScheduleIds = new Set(scheduleItems.map((s) => s.id));

    await this.prisma.$transaction(async (tx) => {
      await tx.scheduleCompletion.deleteMany({ where: { userId } });
      await tx.habitCompletion.deleteMany({ where: { userId } });
      await tx.scheduleItem.deleteMany({ where: { userId } });
      await tx.habit.deleteMany({ where: { userId } });
      await tx.dayNote.deleteMany({ where: { userId } });

      if (habits.length > 0) {
        await tx.habit.createMany({
          data: habits.map((h, idx) => ({
            id: String(h.id),
            userId,
            emoji: String(h.emoji || 'star').slice(0, 32),
            name: String(h.name || 'Habit').slice(0, 120),
            goal: Math.max(1, Math.min(31, Number(h.goal) || 30)),
            timeSlot: ['morning', 'afternoon', 'evening'].includes(String(h.timeSlot))
              ? String(h.timeSlot)
              : 'morning',
            startTime: String(h.startTime || '').slice(0, 5),
            endTime: String(h.endTime || '').slice(0, 5),
            category: String(h.category || 'other').slice(0, 24),
            sortOrder: idx,
          })),
          skipDuplicates: true,
        });
      }

      const habitCompRows: Array<{ habitId: string; userId: string; dateKey: string }> = [];
      if (payload.completions && typeof payload.completions === 'object') {
        for (const [habitId, dates] of Object.entries(payload.completions)) {
          if (!validHabitIds.has(habitId) || !dates || typeof dates !== 'object') continue;
          for (const [dateKey, val] of Object.entries(dates)) {
            if (val && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
              habitCompRows.push({ habitId, userId, dateKey });
            }
          }
        }
      }
      if (habitCompRows.length > 0) {
        await tx.habitCompletion.createMany({ data: habitCompRows, skipDuplicates: true });
      }

      if (scheduleItems.length > 0) {
        await tx.scheduleItem.createMany({
          data: scheduleItems.map((s) => ({
            id: String(s.id),
            userId,
            emoji: String(s.emoji || 'pin').slice(0, 32),
            title: String(s.title || 'Task').slice(0, 160),
            startTime: String(s.startTime || '09:00').slice(0, 5),
            endTime: String(s.endTime || '10:00').slice(0, 5),
            priority: ['high', 'medium', 'low'].includes(String(s.priority))
              ? String(s.priority)
              : 'medium',
            repeat: ['daily', 'weekdays', 'weekends', 'once'].includes(String(s.repeat))
              ? String(s.repeat)
              : 'daily',
            dateKey: s.repeat === 'once' ? String(s.dateKey || '').slice(0, 10) : '',
            habitId: s.habitId && validHabitIds.has(s.habitId) ? s.habitId : null,
          })),
          skipDuplicates: true,
        });
      }

      const schedCompRows: Array<{ scheduleItemId: string; userId: string; dateKey: string }> = [];
      if (payload.scheduleDone && typeof payload.scheduleDone === 'object') {
        for (const [dateKey, items] of Object.entries(payload.scheduleDone)) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !items || typeof items !== 'object') continue;
          for (const [scheduleItemId, val] of Object.entries(items)) {
            if (val && validScheduleIds.has(scheduleItemId)) {
              schedCompRows.push({ scheduleItemId, userId, dateKey });
            }
          }
        }
      }
      if (schedCompRows.length > 0) {
        await tx.scheduleCompletion.createMany({ data: schedCompRows, skipDuplicates: true });
      }

      const noteRows: Array<{ userId: string; dateKey: string; content: string }> = [];
      if (payload.dayNotes && typeof payload.dayNotes === 'object') {
        for (const [dateKey, content] of Object.entries(payload.dayNotes)) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && typeof content === 'string' && content.trim()) {
            noteRows.push({ userId, dateKey, content: content.slice(0, 4000) });
          }
        }
      }
      if (noteRows.length > 0) {
        await tx.dayNote.createMany({ data: noteRows, skipDuplicates: true });
      }

      await tx.user.update({
        where: { id: userId },
        data: {
          hasCreatedFirstItem:
            payload.hasCreatedFirstItem === true || habits.length > 0 || scheduleItems.length > 0,
        },
      });
    });

    await this.redis.delByPrefix(`analytics:${userId}:`);
    return { ok: true };
  }
}
