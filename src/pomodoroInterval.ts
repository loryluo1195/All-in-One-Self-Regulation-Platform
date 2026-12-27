import type { PomodoroSession } from './types';

// Half-open intervals: finishing exactly when another session starts is valid.
export function findOverlap(sessions: PomodoroSession[], end: number, minutes: number) {
  const start = end - minutes * 60000;
  return sessions.find(s => {
    // Old date-only backups do not specify an occupied time of day.
    if (typeof s?.completedAt !== 'string' || /^\d{4}-\d\d-\d\d$/.test(s.completedAt)) return false;
    const otherEnd = Date.parse(s.completedAt);
    const length = Number(s.durationMinutes);
    return Number.isFinite(length) && length > 0 &&
      start < otherEnd && otherEnd - length * 60000 < end;
  });
}

export function describeConflict(s: PomodoroSession, timeZone?: string) {
  const end = Date.parse(s.completedAt);
  const clock = new Intl.DateTimeFormat('zh-CN', {
    timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  return `与「${s.eventName}」${clock.format(end - s.durationMinutes * 60000)}–${clock.format(end)} 重叠，请调整完成时间或时长。`;
}
