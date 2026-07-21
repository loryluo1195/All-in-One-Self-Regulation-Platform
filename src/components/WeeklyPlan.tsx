/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Calendar, Plus, Trash2, CheckSquare, Square, Check, X, ArrowLeft, ArrowRight, ClipboardList, Sparkles, GripVertical, Link, Timer, Minus, RotateCcw, Copy } from 'lucide-react';
import { WeeklySchedule, TimeSlotConfig, WeeklyTask, MonthPlan, HabitItem } from '../types';
import { DEFAULT_TIME_SLOTS, WEEKDAYS_CN, SHORT_WEEKDAYS_CN, addDays, formatDate, formatMonthAndDay, parseDateString } from '../utils';

interface WeeklyPlanProps {
  weeklySchedule: WeeklySchedule;
  onUpdateSchedule: (schedule: WeeklySchedule) => void;
  selectedWeekStartDate: string; // YYYY-MM-DD (a Monday)
  onNavigateWeek: (daysOffset: number) => void;
  onSelectDate: (dateStr: string) => void;
  onCopyToNextWeek?: () => void;
  onStartPomodoroTask?: (taskName: string) => void;
  // Habit sync (Option A)
  monthPlans: Record<string, MonthPlan>;
  onToggleHabitCheck: (monthKey: string, habitId: string, dayNum: number) => void;
}

const WEEKDAY_HEADER_COLORS = [
  'bg-sky-500 border-sky-400 text-white',      // Mon
  'bg-amber-500 border-amber-400 text-white',   // Tue
  'bg-indigo-500 border-indigo-400 text-white', // Wed
  'bg-emerald-500 border-emerald-400 text-white', // Thu
  'bg-rose-500 border-rose-400 text-white',     // Fri
  'bg-teal-500 border-teal-400 text-white',     // Sat
  'bg-orange-500 border-orange-400 text-white'  // Sun
];

const WEEKDAY_CARD_COLORS = [
  'bg-sky-50/15 border-t-sky-400',
  'bg-amber-50/15 border-t-amber-400',
  'bg-indigo-50/15 border-t-indigo-400',
  'bg-emerald-50/15 border-t-emerald-400',
  'bg-rose-50/15 border-t-rose-400',
  'bg-teal-50/15 border-t-teal-400',
  'bg-orange-50/15 border-t-orange-400'
];

const TIMETABLE_GRID_STYLE = {
  gridTemplateColumns: '110px repeat(7, 114px)'
};

export default function WeeklyPlan({
  weeklySchedule,
  onUpdateSchedule,
  selectedWeekStartDate,
  onNavigateWeek,
  onSelectDate,
  onCopyToNextWeek,
  onStartPomodoroTask,
  monthPlans,
  onToggleHabitCheck
}: WeeklyPlanProps) {
  const [newGoalText, setNewGoalText] = useState('');
  const [editingCell, setEditingCell] = useState<{ dayIdx: number; slotId: string } | null>(null);
  const [editCellText, setEditCellText] = useState('');

  // Compile unique list of all user-named habits from monthPlans
  const availableHabits = (() => {
    const list: { id: string; name: string }[] = [];
    const seenIds = new Set<string>();

    Object.values(monthPlans || {}).forEach(mPlan => {
      if (mPlan && mPlan.habits) {
        mPlan.habits.forEach(h => {
          if (h.id && !seenIds.has(h.id)) {
            const trimmedName = (h.name || '').trim();
            if (trimmedName) {
              seenIds.add(h.id);
              list.push({ id: h.id, name: trimmedName });
            }
          }
        });
      }
    });
    return list;
  })();

  // Form states for adding custom plan row
  const [isAddingSlot, setIsAddingSlot] = useState(false);
  const [newSlotStart, setNewSlotStart] = useState('18:00');
  const [newSlotEnd, setNewSlotEnd] = useState('20:00');
  const [newSlotText, setNewSlotText] = useState('');
  const [newSlotHours, setNewSlotHours] = useState<number>(2.0);

  // Drag and drop states
  const [draggedSlotId, setDraggedSlotId] = useState<string | null>(null);
  const [dragOverSlotId, setDragOverSlotId] = useState<string | null>(null);

  const mondayDate = parseDateString(selectedWeekStartDate);
  const todayDayIndex = React.useMemo(() => {
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const monday = new Date(`${selectedWeekStartDate}T12:00:00`);
    const diff = Math.floor((today.getTime() - monday.getTime()) / (24 * 60 * 60 * 1000));
    return diff >= 0 && diff <= 6 ? diff : -1;
  }, [selectedWeekStartDate]);

  // Floating Pomodoro Timer States
  const [isFloatingTimerOpen, setIsFloatingTimerOpen] = useState(false);
  const [floatingTimerSecs, setFloatingTimerSecs] = useState(25 * 60); // 25 mins default
  const [floatingTimerActive, setFloatingTimerActive] = useState(false);
  const [floatingTimerEndsAt, setFloatingTimerEndsAt] = useState<number | null>(null);
  const [floatingTimerMode, setFloatingTimerMode] = useState<'focus' | 'break'>('focus');
  const [floatingTimerTask, setFloatingTimerTask] = useState('');
  const [isFloatingTimerMinimized, setIsFloatingTimerMinimized] = useState(false);

  // Timer tick effect
  React.useEffect(() => {
    let timerId: any = null;
    if (floatingTimerActive && floatingTimerEndsAt) {
      const syncRemaining = () => {
        const remaining = Math.max(0, Math.ceil((floatingTimerEndsAt - Date.now()) / 1000));
        setFloatingTimerSecs(remaining);
        if (remaining <= 0) {
          setFloatingTimerActive(false);
          setFloatingTimerEndsAt(null);
        }
      };
      syncRemaining();
      timerId = setInterval(() => {
        syncRemaining();
      }, 1000);
    } else if (floatingTimerSecs === 0 && !floatingTimerActive) {
      // Alarm Beep
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioContextClass();
        const playBeep = (freq: number, startTime: number, duration: number) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, startTime);
          gain.gain.setValueAtTime(0.15, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration - 0.05);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startTime);
          osc.stop(startTime + duration);
        };
        const now = ctx.currentTime;
        playBeep(880, now, 0.2);
        playBeep(880, now + 0.3, 0.2);
        playBeep(1320, now + 0.6, 0.4);
      } catch (e) {
        console.warn('Unable to play alarm sound', e);
      }

      if (floatingTimerMode === 'focus') {
        alert(`🍅 番茄时间到！恭喜您完成了专属专注任务：“${floatingTimerTask || '自律任务'}”`);
        setFloatingTimerMode('break');
        setFloatingTimerSecs(5 * 60); // 5 mins break
      } else {
        alert('☕ 休息结束！元气满满，准备开启下一个高效专注时间吧！');
        setFloatingTimerMode('focus');
        setFloatingTimerSecs(25 * 60); // 25 mins focus
      }
    }
    return () => {
      if (timerId) clearInterval(timerId);
    };
  }, [floatingTimerActive, floatingTimerEndsAt, floatingTimerSecs, floatingTimerMode, floatingTimerTask]);

  const handleStartFloatingTimer = (taskName: string) => {
    onStartPomodoroTask?.(taskName);
    setFloatingTimerTask(taskName);
    setFloatingTimerSecs(25 * 60);
    setFloatingTimerEndsAt(Date.now() + 25 * 60 * 1000);
    setFloatingTimerMode('focus');
    setFloatingTimerActive(true);
    setIsFloatingTimerOpen(true);
    setIsFloatingTimerMinimized(false);
  };

  // Helper to calculate hours from string HH:MM ranges
  const calculateHoursFromRange = (startStr: string, endStr: string): number => {
    if (!startStr || !endStr) return 1.0;
    const [sh, sm] = startStr.split(':').map(Number);
    const [eh, em] = endStr.split(':').map(Number);
    if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return 1.0;
    
    let diffMin = (eh * 60 + em) - (sh * 60 + sm);
    if (diffMin <= 0) {
      diffMin += 24 * 60; // crossover midnight
    }
    return parseFloat((diffMin / 60).toFixed(2));
  };

  // Drag and drop event handlers
  const handleDragStart = (e: React.DragEvent, slotId: string) => {
    setDraggedSlotId(slotId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, slotId: string) => {
    e.preventDefault();
    if (draggedSlotId !== slotId) {
      setDragOverSlotId(slotId);
    }
  };

  const handleDragLeave = () => {
    setDragOverSlotId(null);
  };

  const handleDrop = (e: React.DragEvent, targetSlotId: string) => {
    e.preventDefault();
    if (!draggedSlotId || draggedSlotId === targetSlotId) return;

    const currentSlots = [...(weeklySchedule.timeSlots || DEFAULT_TIME_SLOTS)];
    const dragIdx = currentSlots.findIndex(s => s.id === draggedSlotId);
    const targetIdx = currentSlots.findIndex(s => s.id === targetSlotId);

    if (dragIdx > -1 && targetIdx > -1) {
      const [draggedItem] = currentSlots.splice(dragIdx, 1);
      currentSlots.splice(targetIdx, 0, draggedItem);

      onUpdateSchedule({
        ...weeklySchedule,
        timeSlots: currentSlots
      });
    }

    setDraggedSlotId(null);
    setDragOverSlotId(null);
  };

  const handleDragEnd = () => {
    setDraggedSlotId(null);
    setDragOverSlotId(null);
  };

  const handleAddNewSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlotStart || !newSlotEnd) return;

    // Standardize time output
    const timeRange = `${newSlotStart}-${newSlotEnd}`;
    const descText = newSlotText.trim();

    const newSlot: TimeSlotConfig = {
      id: `slot-added-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timeRange,
      defaultText: descText,
      hours: newSlotHours
    };

    const currentSlots = weeklySchedule.timeSlots || DEFAULT_TIME_SLOTS;
    const updatedSlotsList = [...currentSlots, newSlot];

    onUpdateSchedule({
      ...weeklySchedule,
      timeSlots: updatedSlotsList
    });

    setIsAddingSlot(false);
    setNewSlotText('');
  };

  // Generate date of each weekday for headers
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(mondayDate, i);
    return {
      date: d,
      dateString: formatDate(d),
      month: d.getMonth() + 1,
      dayNum: d.getDate(),
      year: d.getFullYear(),
      monthKey: `month-${d.getFullYear()}-${d.getMonth() + 1}`
    };
  });

  const weekEndRangeStr = `${formatMonthAndDay(weekDays[0].date)} - ${formatMonthAndDay(weekDays[6].date)}`;

  const timeSlots = weeklySchedule.timeSlots || DEFAULT_TIME_SLOTS;

  const handleDeleteSlot = (slotId: string) => {
    const updatedTimeSlots = timeSlots.filter(slot => slot.id !== slotId);
    
    // Cleanup any slots keys for this removed slot across all days
    const updatedSlots = { ...weeklySchedule.slots };
    for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
      delete updatedSlots[`day-${dayIdx}-slot-${slotId}`];
    }

    onUpdateSchedule({
      ...weeklySchedule,
      timeSlots: updatedTimeSlots,
      slots: updatedSlots
    });
  };

  const getGroupedBlocksForDay = (dayIdx: number) => {
    const blocks: {
      slots: TimeSlotConfig[];
      text: string;
      status: 'pending' | 'completed' | 'cancelled';
    }[] = [];

    timeSlots.forEach((slot) => {
      const cellKey = `day-${dayIdx}-slot-${slot.id}`;
      const cell = weeklySchedule.slots[cellKey] || { text: '', status: 'pending' };
      const trimmedText = cell.text.trim();

      if (blocks.length > 0) {
        const lastBlock = blocks[blocks.length - 1];
        // We only merge consecutive blocks if:
        // 1. Both contain non-empty text
        // 2. The text is exactly the same
        // 3. The status is exactly the same
        if (
          trimmedText &&
          lastBlock.text === trimmedText &&
          lastBlock.status === cell.status
        ) {
          lastBlock.slots.push(slot);
          return;
        }
      }

      blocks.push({
        slots: [slot],
        text: trimmedText,
        status: cell.status as 'pending' | 'completed' | 'cancelled'
      });
    });

    return blocks;
  };

  // Cell status cycle helper for grouping
  const handleToggleCellStatus = (dayIdx: number, slotId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    const blocks = getGroupedBlocksForDay(dayIdx);
    const block = blocks.find(b => b.slots.some(s => s.id === slotId));
    if (!block) return;

    let nextStatus: 'pending' | 'completed' | 'cancelled' = 'pending';
    if (block.status === 'pending') nextStatus = 'completed';
    else if (block.status === 'completed') nextStatus = 'cancelled';
    else nextStatus = 'pending';

    const updatedSlots = { ...weeklySchedule.slots };
    block.slots.forEach(slot => {
      const cellKey = `day-${dayIdx}-slot-${slot.id}`;
      const current = weeklySchedule.slots[cellKey] || { text: '', status: 'pending' };
      updatedSlots[cellKey] = {
        ...current,
        status: nextStatus
      };
    });

    onUpdateSchedule({
      ...weeklySchedule,
      slots: updatedSlots
    });
  };

  const handleCellClick = (dayIdx: number, slotId: string) => {
    const cellKey = `day-${dayIdx}-slot-${slotId}`;
    const current = weeklySchedule.slots[cellKey] || { text: '', status: 'pending' };
    setEditingCell({ dayIdx, slotId });
    setEditCellText(current.text);
  };

  const saveCell = () => {
    if (!editingCell) return;
    const { dayIdx, slotId } = editingCell;
    
    const blocks = getGroupedBlocksForDay(dayIdx);
    const block = blocks.find(b => b.slots.some(s => s.id === slotId));
    if (!block) {
      setEditingCell(null);
      return;
    }

    const updatedSlots = { ...weeklySchedule.slots };
    block.slots.forEach(slot => {
      const cellKey = `day-${dayIdx}-slot-${slot.id}`;
      const current = weeklySchedule.slots[cellKey] || { text: '', status: 'pending' };
      updatedSlots[cellKey] = {
        ...current,
        text: editCellText.trim()
      };
    });

    onUpdateSchedule({
      ...weeklySchedule,
      slots: updatedSlots
    });
    setEditingCell(null);
  };

  // Sum completed study/plan hours for each day
  const calculateCompletedHours = (dayIdx: number) => {
    let total = 0;
    timeSlots.forEach(slot => {
      const cellKey = `day-${dayIdx}-slot-${slot.id}`;
      const cell = weeklySchedule.slots[cellKey];
      if (cell && cell.status === 'completed') {
        total += slot.hours;
      }
    });
    
    // Strip trailing zeros neatly, format to max 2 decimal places
    return parseFloat(total.toFixed(2));
  };

  // Add a weekly objective goal
  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalText.trim()) return;

    const newTask: WeeklyTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      text: newGoalText.trim(),
      completed: false
    };

    onUpdateSchedule({
      ...weeklySchedule,
      goals: [...weeklySchedule.goals, newTask]
    });
    setNewGoalText('');
  };

  // Toggle weekly goal checkboxes
  const handleToggleGoal = (taskId: string) => {
    const updatedGoals = weeklySchedule.goals.map(g =>
      g.id === taskId ? { ...g, completed: !g.completed } : g
    );
    onUpdateSchedule({
      ...weeklySchedule,
      goals: updatedGoals
    });
  };

  const handleDeleteGoal = (taskId: string) => {
    const updatedGoals = weeklySchedule.goals.filter(g => g.id !== taskId);
    onUpdateSchedule({
      ...weeklySchedule,
      goals: updatedGoals
    });
  };

  const handleClearDayColumn = (dayIdx: number) => {
    const updatedSlots = { ...weeklySchedule.slots };
    timeSlots.forEach(slot => {
      updatedSlots[`day-${dayIdx}-slot-${slot.id}`] = {
        text: '',
        status: 'pending'
      };
    });

    onUpdateSchedule({
      ...weeklySchedule,
      slots: updatedSlots
    });
  };

  return (
    <div className="space-y-6" id="weekly-plan-panel">
      {/* Week Navigator */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-xl font-sans font-medium text-slate-800 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-indigo-500" strokeWidth={2} />
            一周计划表
          </h2>
          <p className="text-sm text-slate-400 font-normal">
            点击时刻方格直接键入每日任务，右上角小方框可切换进度：未开始、已完成 ✔️ 或已取消 ❌。
          </p>
        </div>

        {/* Picker and arrows */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {onCopyToNextWeek && (
            <button
              type="button"
              onClick={onCopyToNextWeek}
              className="inline-flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 text-indigo-600 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-2xs"
              title="将本周时间段、周计划内容和目标复制到下一周"
              id="copy-week-to-next-btn"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>复制到下一周</span>
            </button>
          )}

          <div className="flex items-center gap-1 border border-slate-100 bg-slate-50 rounded-xl p-1 shadow-2xs">
            <button
              onClick={() => onNavigateWeek(-7)}
              className="p-1.5 hover:bg-white text-slate-600 rounded-lg cursor-pointer transition-colors"
              title="上一周"
              id="week-prev-btn"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-sans font-bold text-slate-700 px-3 py-1" id="week-range-text">
              {weekEndRangeStr}
            </span>
            <button
              onClick={() => onNavigateWeek(7)}
              className="p-1.5 hover:bg-white text-slate-600 rounded-lg cursor-pointer transition-colors"
              title="下一周"
              id="week-next-btn"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="hidden sm:inline">选择任意日期:</span>
            <input
              type="date"
              value={selectedWeekStartDate}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="bg-slate-50 border border-slate-100 px-2.5 py-1.5 text-xs text-slate-600 rounded-xl focus:outline-hidden focus:border-indigo-200 cursor-pointer"
              id="week-datepicker"
            />
          </div>
        </div>
      </div>

      {/* Main Grid: Days of current week and Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1006px)_minmax(320px,1fr)] gap-5 items-start" id="weekly-plan-main-columns">
        
        {/* Weekly Timetable */}
        <div className="space-y-4 min-w-0">
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs overflow-hidden" id="timetable-scroller">
          <div className="w-full min-w-0" id="timetable-grid-wrapper">
            {/* Header row: Time Slots label + Weekdays */}
            <div className="grid gap-2 mb-4" style={TIMETABLE_GRID_STYLE}>
              {/* Column 1 header: Time Slots Control */}
              <div className="p-2 text-center font-sans shadow-sm rounded-xl border border-slate-100 bg-slate-50/80 flex flex-col items-center justify-center gap-1 min-h-[46px]" id="time-slots-header">
                <span className="text-[10px] font-mono tracking-wide text-slate-400">时间段</span>
                {weeklySchedule.timeSlots ? (
                  <button
                    onClick={() => {
                      onUpdateSchedule({
                        ...weeklySchedule,
                        timeSlots: undefined
                      });
                    }}
                    className="text-[9px] bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-md font-medium transition-colors cursor-pointer border border-indigo-100/50"
                    title="还原默认时间段设置"
                    id="reset-time-slots-btn"
                  >
                    恢复默认
                  </button>
                ) : (
                  <span className="text-[10px] font-bold text-slate-600">计划行</span>
                )}
              </div>

              {weekDays.map((day, idx) => {
                const dayLabelStr = formatMonthAndDay(day.date);
                return (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl border text-center font-sans shadow-sm flex flex-col items-center justify-center gap-0.5 w-full min-w-0 relative group ${WEEKDAY_HEADER_COLORS[idx]}`}
                    id={`day-header-${idx}`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClearDayColumn(idx);
                      }}
                      className="absolute right-1.5 top-1.5 p-1 rounded-md text-white/70 hover:text-white hover:bg-white/15 opacity-70 group-hover:opacity-100 transition-all cursor-pointer"
                      title={`清空${WEEKDAYS_CN[idx]}的所有计划内容`}
                      id={`clear-day-${idx}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <span className="text-[11px] font-mono tracking-wide opacity-90">{dayLabelStr}</span>
                    <span className="text-xs font-bold">{WEEKDAYS_CN[idx]}</span>
                  </div>
                );
              })}
            </div>

            {/* Time slot rows with consecutive identical slots merged */}
            <div className="grid gap-2" style={TIMETABLE_GRID_STYLE}>
              {/* Column 1: Row controls and active slots */}
              <div className="space-y-2 flex flex-col justify-start" id="time-slots-column">
                {timeSlots.map((slot) => {
                  const isDragged = draggedSlotId === slot.id;
                  const isDragOver = dragOverSlotId === slot.id;

                  return (
                    <div
                      key={slot.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, slot.id)}
                      onDragOver={(e) => handleDragOver(e, slot.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, slot.id)}
                      onDragEnd={handleDragEnd}
                      className={`p-2.5 rounded-xl border border-dashed transition-all flex flex-col items-center text-center relative group select-none w-full min-w-0 overflow-hidden ${
                        isDragged
                          ? 'opacity-30 border-indigo-300 bg-indigo-50/20 scale-95'
                          : isDragOver
                          ? 'border-solid border-2 border-indigo-500 bg-indigo-50/40 scale-[1.02] shadow-sm ring-2 ring-indigo-200'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50/80 hover:border-slate-300 hover:shadow-2xs cursor-grab active:cursor-grabbing'
                      }`}
                      style={{ height: '110px' }}
                      id={`slot-card-${slot.id}`}
                    >
                      {/* Drag handle */}
                      <GripVertical className="opacity-0 group-hover:opacity-60 text-slate-400 w-3.5 h-3.5 absolute left-1 px-0.5 top-1/2 -translate-y-1/2 transition-opacity select-none duration-200 pointer-events-none" />

                      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1 px-2">
                        <div className="text-sm font-mono font-bold text-slate-700 whitespace-nowrap">{slot.timeRange}</div>
                        {slot.defaultText && (
                          <div className="text-[10px] text-slate-400 line-clamp-1 leading-relaxed max-w-full" title={slot.defaultText}>
                            {slot.defaultText}
                          </div>
                        )}
                      </div>
                      
                      {/* Habit association and row deletion are intentionally separated. */}
                      <div className="w-full px-1 flex items-center justify-between gap-2 relative z-10" onDragStart={(e) => e.stopPropagation()}>
                        <select
                          value={slot.associatedHabitId || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            const updatedSlots = timeSlots.map(s => 
                              s.id === slot.id ? { ...s, associatedHabitId: val || undefined } : s
                            );
                            onUpdateSchedule({
                              ...weeklySchedule,
                              timeSlots: updatedSlots
                            });
                          }}
                          className="text-[9px] w-[78px] bg-slate-100/80 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 rounded-lg px-1 py-0.5 text-slate-500 hover:text-indigo-700 transition-colors focus:outline-hidden cursor-pointer truncate font-semibold"
                          title="关联月自律打卡习惯"
                        >
                          <option value="">🔗 关联月习惯</option>
                          {availableHabits.map(h => (
                            <option key={h.id} value={h.id}>
                              📌 {h.name}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleDeleteSlot(slot.id)}
                          className="shrink-0 p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors border border-transparent hover:border-rose-100"
                          title={`删除这一行 (${slot.timeRange})`}
                          id={`delete-slot-${slot.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Columns 2-8: Daily columns */}
              {weekDays.map((day, dIdx) => {
                const blocks = getGroupedBlocksForDay(dIdx);
                return (
                  <div key={dIdx} className="space-y-2 flex flex-col justify-start" id={`day-column-${dIdx}`}>
                    {blocks.map((block) => {
                      const firstSlot = block.slots[0];
                      const isEditing = editingCell?.dayIdx === dIdx && editingCell?.slotId === firstSlot.id;

                      // Highlight styles based on cell completion status
                      let borderStyle = 'border-slate-100 hover:border-slate-200 bg-slate-50/10';
                      let textStyle = 'text-slate-700';
                      
                      if (block.status === 'completed') {
                        borderStyle = 'border-emerald-200/65 bg-emerald-50/15';
                        textStyle = 'text-slate-700 line-through decoration-emerald-500/30';
                      } else if (block.status === 'cancelled') {
                        borderStyle = 'border-rose-100 bg-rose-50/5';
                        textStyle = 'text-slate-400 font-light';
                      }

                      // Combine time ranges of merged slots
                      const start = block.slots[0].timeRange.split('-')[0];
                      const end = block.slots[block.slots.length - 1].timeRange.split('-')[1];
                      const combinedTimeRange = `${start}-${end}`;
                      const N = block.slots.length;
                      const heightPx = 110 * N + 8 * (N - 1);

                      // Find if any slot in this block is associated with a monthly habit
                      const associatedHabit = block.slots
                        .map(s => availableHabits.find(h => h.id === s.associatedHabitId))
                        .find(Boolean);

                      return (
                        <div
                          key={firstSlot.id}
                          onClick={() => handleCellClick(dIdx, firstSlot.id)}
                          className={`p-3 rounded-xl border border-t-[3px] shadow-2xs group cursor-pointer relative flex flex-col transition-all duration-200 hover:shadow-xs w-full min-w-0 overflow-hidden ${WEEKDAY_CARD_COLORS[dIdx]} ${borderStyle}`}
                          style={{ height: `${heightPx}px` }}
                          id={`cell-${dIdx}-${firstSlot.id}`}
                        >
                          {/* Inner cell header: standard default duration range + checkbox status switcher */}
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-semibold text-slate-400 select-none pb-1.5 shrink-0 min-w-0">
                            <span className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
                              <span className="whitespace-nowrap truncate">{combinedTimeRange}</span>
                              {N > 1 && (
                                <span className="bg-indigo-50 text-indigo-600 text-[9px] px-1.5 py-0.5 rounded-md font-sans font-medium border border-indigo-100/50 shrink-0">
                                  已合并 {N} 栏
                                </span>
                              )}
                            </span>
                            
                            {/* Action Button: Checkbox status action */}
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <button
                                onClick={(e) => handleToggleCellStatus(dIdx, firstSlot.id, e)}
                                className="p-0.5 hover:bg-slate-100/60 rounded-sm cursor-pointer transition-colors"
                                title="点击切换状态"
                                id={`cell-status-${dIdx}-${firstSlot.id}`}
                              >
                                {block.status === 'completed' ? (
                                  <div className="bg-emerald-500 text-white rounded-md p-0.5"><Check className="w-3 h-3" strokeWidth={3} /></div>
                                ) : block.status === 'cancelled' ? (
                                  <div className="bg-rose-500 text-white rounded-md p-0.5"><X className="w-3 h-3" strokeWidth={3} /></div>
                                ) : (
                                  <div className="border border-slate-300 rounded-sm w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Task text area */}
                          <div className={`flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 pb-7 flex flex-col ${block.text ? 'justify-start' : 'justify-center'}`}>
                            {isEditing ? (
                              <textarea
                                value={editCellText}
                                onChange={(e) => setEditCellText(e.target.value)}
                                onBlur={saveCell}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    saveCell();
                                  }
                                }}
                                className="w-full bg-white border border-indigo-200 rounded-lg p-1.5 text-xs text-slate-700 focus:outline-hidden h-full resize-none min-h-[50px]"
                                autoFocus
                                onClick={(e) => e.stopPropagation()}
                              />
                            ) : (
                              <>
                                <p className={`text-xs font-sans font-normal leading-normal whitespace-pre-wrap break-all ${block.text ? '' : 'text-center'} ${textStyle}`}>
                                  {block.text || <span className="text-slate-300 italic">空闲安排 / 备考</span>}
                                </p>
                              </>
                            )}
                          </div>

                          <div className="absolute left-3 bottom-3 right-9 flex items-center justify-start min-h-[18px] pointer-events-none">
                            {associatedHabit && (
                              <div className="flex items-center gap-1 text-[9px] font-sans font-bold text-indigo-600 bg-indigo-50/50 border border-indigo-150 rounded-md px-1.5 py-0.5 w-fit max-w-full truncate select-none" title={`关联习惯: ${associatedHabit.name}`}>
                                <Link className="w-2.5 h-2.5 text-indigo-500 shrink-0" strokeWidth={2.5} />
                                <span className="truncate">{associatedHabit.name}</span>
                              </div>
                            )}
                          </div>

                          {dIdx === todayDayIndex && block.text && block.text.trim() && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartFloatingTimer(block.text);
                              }}
                              className="absolute right-3 bottom-3 p-1 hover:bg-rose-50 text-rose-500 hover:text-rose-600 rounded-md transition-colors cursor-pointer flex items-center justify-center border border-rose-100 bg-rose-50/50 z-10"
                              title="🍅 立即为此自律任务开启悬浮番茄钟"
                            >
                              <Timer className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Bottom calculation of hours completed (Image 1 bottom sum) */}
            <div className="grid gap-2 mt-4 border-t border-dashed border-slate-100 pt-3 bg-slate-50/30 p-2.5 rounded-xl" style={TIMETABLE_GRID_STYLE}>
              <div className="text-center flex flex-col justify-center items-center" id="completed-hours-header">
                <span className="text-[10px] font-sans text-slate-400">每日统计</span>
                <span className="text-xs font-bold text-slate-600">已达标</span>
              </div>

              {weekDays.map((_, idx) => {
                const completedH = calculateCompletedHours(idx);
                return (
                  <div key={idx} className="text-center font-mono" id={`completed-hours-${idx}`}>
                    <div className="text-[10px] text-slate-400">已达标时长</div>
                    <div className="text-sm font-bold text-slate-700">{completedH}h</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Row Addition Control Center */}
        <div id="row-adder-container" className="space-y-4">
            {!isAddingSlot ? (
              <button
                type="button"
                onClick={() => {
                  setIsAddingSlot(true);
                  // Setup sensible default start/end that doesn't conflict
                  const defaultStart = "18:00";
                  const defaultEnd = "20:00";
                  setNewSlotStart(defaultStart);
                  setNewSlotEnd(defaultEnd);
                  setNewSlotText("");
                  setNewSlotHours(calculateHoursFromRange(defaultStart, defaultEnd));
                }}
                className="w-full py-4 border-2 border-dashed border-slate-200 hover:border-indigo-400 bg-slate-50/10 hover:bg-indigo-50/20 text-slate-500 hover:text-indigo-600 rounded-2xl font-sans font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all hover:shadow-2xs active:scale-[0.99]"
                id="trigger-add-slot-row-btn"
              >
                <Plus className="w-4 h-4 text-indigo-500" />
                <span>增加计划行 (自定义时间、支持自由拖拽排序)</span>
              </button>
            ) : (
              <form
                onSubmit={handleAddNewSlot}
                className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200"
                id="add-slot-form"
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="bg-indigo-50 text-indigo-600 p-2 rounded-xl">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">添加自定义时间段</h4>
                      <p className="text-[10px] text-slate-400">设定时间后将自动生成计划行，您可在左侧首栏上下拖拽进行个性化排序</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddingSlot(false)}
                    className="p-1 hover:bg-slate-50 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {/* Start time */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 block tracking-wide uppercase">开始时间</label>
                    <input
                      type="time"
                      value={newSlotStart}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewSlotStart(val);
                        setNewSlotHours(calculateHoursFromRange(val, newSlotEnd));
                      }}
                      required
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 font-mono outline-hidden focus:bg-white focus:border-indigo-200 transition-all font-sans"
                    />
                  </div>

                  {/* End time */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 block tracking-wide uppercase">结束时间</label>
                    <input
                      type="time"
                      value={newSlotEnd}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewSlotEnd(val);
                        setNewSlotHours(calculateHoursFromRange(newSlotStart, val));
                      }}
                      required
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 font-mono outline-hidden focus:bg-white focus:border-indigo-200 transition-all font-sans"
                    />
                  </div>

                  {/* Hours */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 block tracking-wide uppercase">计算时长 (小时)</label>
                    <input
                      type="number"
                      value={newSlotHours}
                      step="0.05"
                      min="0.05"
                      max="24"
                      onChange={(e) => setNewSlotHours(parseFloat(e.target.value) || 1.0)}
                      required
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 font-mono outline-hidden focus:bg-white focus:border-indigo-200 transition-all font-sans"
                    />
                  </div>

                  {/* Description text */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 block tracking-wide uppercase">默认描述 (可选)</label>
                    <input
                      type="text"
                      value={newSlotText}
                      onChange={(e) => setNewSlotText(e.target.value)}
                      placeholder="选填，例如：错题复盘..."
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-750 outline-hidden focus:bg-white focus:border-indigo-200 transition-all"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-50">
                  <button
                    type="button"
                    onClick={() => setIsAddingSlot(false)}
                    className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-md cursor-pointer transition-all"
                  >
                    确认增加计划行
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Sidebar - Tasks & Habits Synced on Option A */}
        <div className="space-y-5 min-w-0" id="weekly-sidebar">
          
          {/* Section 1: Weekly Objectives (本周目标) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
            <h3 className="text-sm font-sans font-bold text-slate-800 flex items-center justify-between">
              <span>本周目标清单</span>
              <span className="text-[11px] font-mono text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full">
                {weeklySchedule.goals.filter(g => g.completed).length}/{weeklySchedule.goals.length}
              </span>
            </h3>

            {/* List with additions */}
            <form onSubmit={handleAddGoal} className="flex gap-2">
              <input
                type="text"
                value={newGoalText}
                onChange={(e) => setNewGoalText(e.target.value)}
                placeholder="备考错题/真题套卷数..."
                className="bg-slate-50 border border-slate-100 hover:bg-slate-100/40 rounded-xl p-2 text-xs text-slate-700 placeholder-slate-400 flex-1 focus:outline-hidden focus:bg-white focus:border-indigo-200"
                id="goal-input"
              />
              <button
                type="submit"
                className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl p-2 cursor-pointer transition-colors"
                id="goal-add-btn"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1" id="weekly-goal-list">
              {weeklySchedule.goals.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400">
                  暂无本周具体备战清单目标。
                </div>
              ) : (
                weeklySchedule.goals.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-start justify-between p-2.5 rounded-xl border border-slate-50 hover:bg-slate-50/50 transition-all gap-1.5"
                    id={`task-item-${g.id}`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleGoal(g.id)}
                      className="cursor-pointer text-slate-400 hover:text-indigo-500 p-0.5"
                    >
                      {g.completed ? (
                        <CheckSquare className="w-4 h-4 text-indigo-500" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                    <span className={`text-xs font-normal text-slate-700 break-all flex-1 select-none leading-relaxed ${g.completed ? 'line-through text-slate-400' : ''}`}>
                      {g.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(g.id)}
                      className="hover:text-rose-500 text-slate-300 transition-colors p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Section 2: Option A Habit Syncer (本周打卡 habits) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-sans font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>月计划习惯打卡 (本周)</span>
              </h3>
              <p className="text-[11px] text-slate-400 leading-normal">
                以下为您在月计划表中当前星期对应的打卡。在此打卡将自动即时同步到月计划表中：
              </p>
            </div>

            <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1" id="weekly-habit-grid">
              {/* Retrieve current months and list non-empty habits from Month Planner */}
              {(() => {
                // Compile unique list of habits and their checks for this week
                // Since this week might cross two months (e.g. 2026-02-28 to 2026-03-04),
                // we lookup monthPlans based on each weekday's specific month
                const validHabits: Record<string, HabitItem> = {};
                
                // Get month plans in focus
                weekDays.forEach(day => {
                  const mPlan = monthPlans[day.monthKey];
                  if (mPlan) {
                    mPlan.habits.forEach(h => {
                      if (h.name && h.name.slice(0, 5) !== '习惯 ' && h.name !== '早起' || h.name) {
                        validHabits[h.id] = h;
                      }
                    });
                  }
                });

                const list = Object.values(validHabits);

                if (list.length === 0) {
                  return (
                    <div className="text-center py-4 text-xs text-slate-400 italic">
                      月计划中未配置备考习惯。
                    </div>
                  );
                }

                return list.map((habit) => {
                  return (
                    <div key={habit.id} className="p-3 bg-slate-50/50 rounded-xl border border-slate-50 space-y-2">
                      <div className="text-xs font-bold text-slate-700 truncate">{habit.name}</div>
                      
                      {/* Check buttons for Mon-Sun */}
                      <div className="grid grid-cols-7 gap-1">
                        {weekDays.map((day, dIdx) => {
                          const mPlan = monthPlans[day.monthKey];
                          const key = `${habit.id}-day-${day.dayNum}`;
                          const isChecked = mPlan ? !!mPlan.checks[key] : false;

                          return (
                            <button
                              key={dIdx}
                              onClick={() => {
                                if (mPlan) {
                                  onToggleHabitCheck(day.monthKey, habit.id, day.dayNum);
                                }
                              }}
                              className={`py-1 text-[9px] font-mono rounded-md flex flex-col items-center justify-center cursor-pointer transition-all ${
                                isChecked
                                  ? 'bg-emerald-500 text-white font-bold'
                                  : 'bg-white hover:bg-slate-100/60 border border-slate-150 text-slate-400'
                              }`}
                              title={`${day.month}月${day.dayNum}日 (${WEEKDAYS_CN[dIdx]}) - 点击打卡`}
                            >
                              <span>{SHORT_WEEKDAYS_CN[dIdx]}</span>
                              <span className="text-[8px] transform scale-90 mt-0.5">{day.dayNum}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Suspended Pomodoro Widget */}
      {isFloatingTimerOpen && (
        <div 
          className={`fixed bottom-6 right-6 z-[9999] bg-slate-900/95 backdrop-blur-md text-white border border-slate-800 shadow-2xl rounded-2xl transition-all duration-300 ${
            isFloatingTimerMinimized ? 'w-14 h-14 rounded-full flex items-center justify-center p-0 overflow-hidden cursor-pointer hover:bg-slate-800/95' : 'w-72 p-4'
          }`}
          onClick={() => {
            if (isFloatingTimerMinimized) {
              setIsFloatingTimerMinimized(false);
            }
          }}
          title={isFloatingTimerMinimized ? "点击展开番茄钟" : undefined}
        >
          {isFloatingTimerMinimized ? (
            <div className="relative flex flex-col items-center justify-center w-full h-full text-rose-500 hover:text-rose-400">
              <Timer className="w-5 h-5 animate-pulse" />
              {floatingTimerActive && (
                <span className="absolute top-3 right-3 w-2.5 h-2.5 bg-emerald-500 rounded-full border border-slate-900 animate-ping" />
              )}
              {/* Overlay with small minute count */}
              <span className="text-[9px] font-mono font-bold text-slate-300 mt-0.5">
                {(() => {
                  const m = Math.floor(floatingTimerSecs / 60);
                  const s = floatingTimerSecs % 60;
                  return `${m}:${s.toString().padStart(2, '0')}`;
                })()}
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Header with actions */}
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm shrink-0">🍅</span>
                  <span className="text-xs font-sans font-bold text-rose-400 truncate">
                    {floatingTimerMode === 'focus' ? '高效专注中' : '休息时间'}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsFloatingTimerMinimized(true);
                    }}
                    className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition-colors cursor-pointer"
                    title="最小化"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsFloatingTimerOpen(false);
                      setFloatingTimerActive(false);
                      setFloatingTimerEndsAt(null);
                    }}
                    className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                    title="关闭"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Task Title */}
              <div className="space-y-1">
                <div className="text-[10px] font-mono text-slate-500 font-bold">专属专注任务:</div>
                <div className="text-xs font-semibold text-slate-200 truncate bg-slate-800/40 p-1.5 rounded-lg border border-slate-800/60" title={floatingTimerTask}>
                  {floatingTimerTask || '自律备考任务'}
                </div>
              </div>

              {/* Timer Display */}
              <div className="text-center py-1">
                <div className="text-3xl font-mono font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-amber-300">
                  {(() => {
                    const m = Math.floor(floatingTimerSecs / 60);
                    const s = floatingTimerSecs % 60;
                    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
                  })()}
                </div>
                
                {/* Mode indicators */}
                <div className="flex justify-center gap-1.5 mt-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setFloatingTimerMode('focus');
                      setFloatingTimerSecs(25 * 60);
                      setFloatingTimerActive(false);
                      setFloatingTimerEndsAt(null);
                    }}
                    className={`text-[9px] px-2 py-0.5 rounded-full font-bold transition-all cursor-pointer ${
                      floatingTimerMode === 'focus' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    25分钟专注
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setFloatingTimerMode('break');
                      setFloatingTimerSecs(5 * 60);
                      setFloatingTimerActive(false);
                      setFloatingTimerEndsAt(null);
                    }}
                    className={`text-[9px] px-2 py-0.5 rounded-full font-bold transition-all cursor-pointer ${
                      floatingTimerMode === 'break' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    5分钟休息
                  </button>
                </div>
              </div>

              {/* Controls */}
              <div className="flex gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => {
                    if (floatingTimerActive) {
                      setFloatingTimerActive(false);
                      setFloatingTimerEndsAt(null);
                    } else {
                      setFloatingTimerEndsAt(Date.now() + floatingTimerSecs * 1000);
                      setFloatingTimerActive(true);
                    }
                  }}
                  className={`flex-1 py-1.5 rounded-xl font-sans font-bold text-xs cursor-pointer transition-all ${
                    floatingTimerActive 
                      ? 'bg-amber-500 hover:bg-amber-600 text-slate-950' 
                      : 'bg-rose-500 hover:bg-rose-600 text-white shadow-md shadow-rose-950/20'
                  }`}
                >
                  {floatingTimerActive ? '暂停计时' : '开始专注'}
                </button>
                <button
                  onClick={() => {
                    setFloatingTimerActive(false);
                    setFloatingTimerEndsAt(null);
                    setFloatingTimerSecs(floatingTimerMode === 'focus' ? 25 * 60 : 5 * 60);
                  }}
                  className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-xs transition-colors cursor-pointer flex items-center justify-center border border-slate-700"
                  title="重置"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
