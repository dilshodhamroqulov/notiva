import { WeekColor, WorkspaceData } from '../types/notiva';

export const WEEK_COLORS: WeekColor[] = [
  { name: 'malina', main: '#C81E5B', text: '#FFFFFF', soft: 'rgba(200, 30, 91, 0.16)' },
  { name: 'osmon', main: '#56CCF2', text: '#102A43', soft: 'rgba(86, 204, 242, 0.2)' },
  { name: 'laym', main: '#B8EF43', text: '#102A43', soft: 'rgba(184, 239, 67, 0.22)' },
  { name: 'shaftoli', main: '#FFB088', text: '#102A43', soft: 'rgba(255, 176, 136, 0.22)' },
  { name: 'dengiz', main: '#2B4C7E', text: '#FFFFFF', soft: 'rgba(43, 76, 126, 0.22)' },
];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getTodayKey(): string {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function createEmptyWorkspace(): WorkspaceData {
  return {
    habits: [],
    completions: {},
    scheduleItems: [],
    scheduleDone: {},
    dayNotes: {},
    hasCreatedFirstItem: false,
  };
}
