/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AnnualGoals {
  // Key represents month number (1 - 12), value is the goal string
  [month: number]: string;
}

export interface HabitItem {
  id: string;
  name: string;
  progress?: string; // editable progress percentage (e.g., "75")
}

export interface MonthPlan {
  year: number;
  month: number; // 1 - 12
  habits: HabitItem[]; // List of 15 habits
  // Key format: `${habitId}-day-${dayNumber}`
  checks: Record<string, boolean>;
  summary: string; // "【实际情况】" notes
}

export interface TimeSlotConfig {
  id: string;
  timeRange: string;
  defaultText: string;
  hours: number; // Duration for counting totals
  associatedHabitId?: string; // Associated monthly habit ID
}

export interface WeeklyTask {
  id: string;
  text: string;
  completed: boolean;
}

export interface WeeklySchedule {
  // Key: `day-${dayIndex}-slot-${slotId}` (dayIndex 0 to 6, Mon to Sun)
  slots: Record<string, {
    text: string;
    status: 'pending' | 'completed' | 'cancelled';
  }>;
  goals: WeeklyTask[];
  timeSlots?: TimeSlotConfig[];
}

export interface PomodoroSession {
  id: string;
  eventName: string;
  durationMinutes: number;
  completedAt: string; // ISO string or YYYY-MM-DD
  source?: 'manual'; // absent for countdowns and legacy records
}

// Runtime-only timer data shared by the Pomodoro page and weekly-plan widget.
export interface PomodoroTimerSnapshot {
  eventName: string;
  presetMinutes: number;
  timeLeftSeconds: number;
  isActive: boolean;
  isPaused: boolean;
}

export type PomodoroTimerCommand = 'toggle' | 'reset';

// Global data container saved in localStorage
export interface AppPlannerData {
  // Legacy month-only goals belong to 2026.
  annualGoals: AnnualGoals;
  annualGoalsByYear?: Record<number, AnnualGoals>;
  // Key: `month-${year}-${month}`
  monthlyPlans: Record<string, MonthPlan>;
  // Key: `week-${weekKey}` where weekKey might be e.g. "2026-W10" or "W-2026-03-02" (start Monday date)
  weeklyPlans: Record<string, WeeklySchedule>;
  currentYear: number;
  currentMonth: number;
  // Starting date for week calculations path
  selectedWeekStartDate: string; // e.g. "2026-03-02" (must be a Monday or rounded to nearest Monday)
  pomodoros?: PomodoroSession[]; // optional log of pomodoro sessions
}

export interface GoalData {
  title: string;
  description: string;
}

export function parseGoalText(text: string): GoalData {
  if (typeof text !== 'string' || !text.trim()) {
    return { title: '', description: '' };
  }
  
  // Try to parse as JSON first
  if (text.trim().startsWith('{') && text.trim().endsWith('}')) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        return {
          title: typeof parsed.title === 'string' ? parsed.title : '',
          description: typeof parsed.description === 'string' ? parsed.description : ''
        };
      }
    } catch (e) {
      // Ignored, fallback below
    }
  }

  // Delimiter fallback
  if (text.includes('|||')) {
    const parts = text.split('|||');
    return {
      title: parts[0]?.trim() || '',
      description: parts.slice(1).join('|||')?.trim() || ''
    };
  }

  // Newline fallback
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length > 0) {
    const title = lines[0];
    // Find everything after the first line as description
    const titleIdx = text.indexOf(lines[0]);
    const afterTitle = text.substring(titleIdx + lines[0].length).trim();
    return {
      title,
      description: afterTitle
    };
  }

  return {
    title: text,
    description: ''
  };
}
