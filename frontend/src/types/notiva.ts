export type Lang = 'uz' | 'ru' | 'en';
export type Theme = 'dark' | 'light';
export type TimeSlot = 'morning' | 'afternoon' | 'evening';
export type HabitCategory = 'health' | 'sport' | 'study' | 'work' | 'mind' | 'other';
export type Priority = 'high' | 'medium' | 'low';
export type RepeatRule = 'daily' | 'weekdays' | 'weekends' | 'once';
export type DashboardTab = 'overview' | 'habits' | 'schedule' | 'analytics';
export type LandingSection = 'home' | 'features' | 'how';

export interface UserProfile {
  id?: string;
  sub?: string;
  name: string;
  email: string;
  picture?: string;
  provider: 'google' | 'guest' | 'local';
  verified: boolean;
}

export interface Habit {
  id: string;
  emoji: string;
  name: string;
  goal: number;
  timeSlot: TimeSlot;
  startTime: string;
  endTime: string;
  category: HabitCategory;
}

export interface ScheduleItem {
  id: string;
  emoji: string;
  title: string;
  startTime: string;
  endTime: string;
  priority: Priority;
  repeat: RepeatRule;
  dateKey: string;
  habitId: string;
}

export interface WorkspaceData {
  habits: Habit[];
  completions: Record<string, Record<string, boolean>>;
  scheduleItems: ScheduleItem[];
  scheduleDone: Record<string, Record<string, boolean>>;
  dayNotes: Record<string, string>;
  hasCreatedFirstItem: boolean;
}

export interface AuthMeResponse {
  configured: boolean;
  publicOrigin: string;
  callbackUrl: string;
  authenticated: boolean;
  user: UserProfile | null;
}

export interface WeekColor {
  name: string;
  main: string;
  text: string;
  soft: string;
}
