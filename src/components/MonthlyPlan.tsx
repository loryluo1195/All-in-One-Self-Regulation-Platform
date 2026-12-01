/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Check, Edit2, RotateCcw, Award, Sparkles, BookOpen, Plus, Trash2 } from 'lucide-react';
import { MonthPlan, HabitItem, parseGoalText } from '../types';
import { getDaysInMonth, SHORT_WEEKDAYS_CN, getChineseHoliday } from '../utils';
import ConfirmModal from './ConfirmModal';

// Help helper to render progress status icon
const renderProgressIcon = (percentage: string | undefined, size: number = 20) => {
  const p = percentage || '';
  if (p === '100') {
    // 100% - Fully achieved
    return (
      <svg className="text-emerald-500 saturate-[1.2] drop-shadow-[0_1px_2px_rgba(16,185,129,0.15)] transition-all cursor-pointer" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
      </svg>
    );
  }
  if (p === '75') {
    // 75% - Running fast / sprint
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="transition-all cursor-pointer">
        <circle cx="12" cy="12" r="9" className="stroke-slate-100" strokeWidth="3.2" fill="none" />
        <circle cx="12" cy="12" r="9" className="stroke-indigo-500" strokeWidth="3.2" fill="none"
          strokeDasharray="56.5" strokeDashoffset="14.1" strokeLinecap="round" transform="rotate(-90 12 12)" />
      </svg>
    );
  }
  if (p === '50') {
    // 50% - Halfway there
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="transition-all cursor-pointer">
        <circle cx="12" cy="12" r="9" className="stroke-slate-100" strokeWidth="3.2" fill="none" />
        <circle cx="12" cy="12" r="9" className="stroke-blue-500" strokeWidth="3.2" fill="none"
          strokeDasharray="56.5" strokeDashoffset="28.3" strokeLinecap="round" transform="rotate(-90 12 12)" />
      </svg>
    );
  }
  if (p === '25') {
    // 25% - Just started
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="transition-all cursor-pointer">
        <circle cx="12" cy="12" r="9" className="stroke-slate-100" strokeWidth="3.2" fill="none" />
        <circle cx="12" cy="12" r="9" className="stroke-amber-500" strokeWidth="3.2" fill="none"
          strokeDasharray="56.5" strokeDashoffset="42.4" strokeLinecap="round" transform="rotate(-90 12 12)" />
      </svg>
    );
  }
  // 0% or Empty
  return (
    <svg className="text-slate-300 transition-all hover:text-slate-400 cursor-pointer" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <circle cx="12" cy="12" r="9" strokeDasharray="3,3" />
    </svg>
  );
};

const getProgressLabel = (p: string | undefined) => {
  if (p === '100') return '已达成 100%';
  if (p === '75') return '冲刺中 75%';
  if (p === '50') return '进行中 50%';
  if (p === '25') return '刚起步 25%';
  return '未启动 0%';
};

interface MonthlyPlanProps {
  monthPlan: MonthPlan;
  annualGoal: string;
  onUpdateHabits: (habits: HabitItem[]) => void;
  onToggleCheck: (habitId: string, dayNum: number) => void;
  onResetChecks: () => void;
  onUpdateSummary: (summary: string) => void;
  onChangeMonth: (year: number, month: number) => void;
  year: number;
  availableYears: number[];
}

export default function MonthlyPlan({
  monthPlan,
  annualGoal,
  onUpdateHabits,
  onToggleCheck,
  onResetChecks,
  onUpdateSummary,
  onChangeMonth,
  year,
  availableYears
}: MonthlyPlanProps) {
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState('');
  const [editingProgressId, setEditingProgressId] = useState<string | null>(null);
  const [editProgressValue, setEditProgressValue] = useState('');
  const [deleteConfirmState, setDeleteConfirmState] = useState<{ id: string; name: string } | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const daysInMonth = getDaysInMonth(year, monthPlan.month);
  const currentYear = new Date().getFullYear();
  const yearOptions = [...new Set([currentYear - 1, currentYear, currentYear + 1, year, ...availableYears])]
    .filter(Number.isInteger)
    .sort((a, b) => a - b);

  // Generate date calculations
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Helper to determine weekday index for a month day
  const getWeekdayInfo = (dayNum: number) => {
    // Note: Month is 1-indexed to 0-indexed for JS Date
    const d = new Date(year, monthPlan.month - 1, dayNum);
    const dayOfWeek = d.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
    const cnIndex = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // convert to Mon=0, Sun=6
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    return {
      text: SHORT_WEEKDAYS_CN[cnIndex],
      isWeekend,
      dayOfWeek
    };
  };

  const startHabitEditing = (habit: HabitItem) => {
    setEditingHabitId(habit.id);
    setEditNameValue(habit.name);
  };

  const saveHabitName = (id: string) => {
    const updated = monthPlan.habits.map(h => 
      h.id === id ? { ...h, name: editNameValue.trim() } : h
    );
    onUpdateHabits(updated);
    setEditingHabitId(null);
  };

  const saveHabitProgress = (id: string) => {
    const updated = monthPlan.habits.map(h => 
      h.id === id ? { ...h, progress: editProgressValue.trim() } : h
    );
    onUpdateHabits(updated);
    setEditingProgressId(null);
  };

  // Reset all checkmarks for this month
  const handleResetChecks = () => {
    setShowClearConfirm(true);
  };

  const executeResetChecks = () => {
    onResetChecks();
  };

  const handleAddHabit = () => {
    const nextId = `habit-${Date.now()}`;
    const newHabit: HabitItem = {
      id: nextId,
      name: '',
      progress: ''
    };
    onUpdateHabits([...monthPlan.habits, newHabit]);
    
    // Automatically trigger edit for the newly added habit
    setTimeout(() => {
      setEditingHabitId(nextId);
      setEditNameValue('');
    }, 80);
  };

  const handleDeleteHabit = (id: string, name: string) => {
    setDeleteConfirmState({ id, name });
  };

  const executeDeleteHabit = (id: string) => {
    const updated = monthPlan.habits.filter(h => h.id !== id);
    onUpdateHabits(updated);
  };

  return (
    <div className="space-y-6" id="monthly-plan-panel">
      {/* Upper Month Navigator & Card */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-500" />
            <span className="text-xl font-sans font-medium text-slate-800">
              {monthPlan.month}月计划表 & 打卡记录
            </span>
          </div>
          <p className="text-sm text-slate-400 font-normal">
            “良好的习惯能改变我们的人生，一旦养成，便可终身受益。”
          </p>
        </div>

        {/* Dropdown selectors */}
        <div className="flex items-center gap-3">
          <select
            value={year}
            onChange={(e) => onChangeMonth(Number(e.target.value), monthPlan.month)}
            className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-1.5 text-sm text-slate-700 focus:outline-hidden focus:border-emerald-200 cursor-pointer"
            id="month-year-select"
            aria-label="月打卡年份"
          >
            {yearOptions.map(y => <option key={y} value={y}>{y} 年</option>)}
          </select>

          <select
            value={monthPlan.month}
            onChange={(e) => onChangeMonth(year, Number(e.target.value))}
            className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-1.5 text-sm text-slate-700 focus:outline-hidden focus:border-emerald-200 cursor-pointer font-medium"
            id="month-select"
            aria-label="月打卡月份"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i + 1} value={i + 1}>{i + 1} 月</option>
            ))}
          </select>

          <button
            onClick={handleResetChecks}
            title="清空打卡"
            className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-500 rounded-xl border border-slate-100 hover:text-rose-500 transition-colors cursor-pointer"
            id="month-reset-btn"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Grid Table Container */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden" id="month-habit-table-box">
        <div className="overflow-x-hidden min-w-full min-h-[220px]">
          <table className="w-full text-left table-fixed border-collapse">
            <thead>
              {/* Row 1: Day numbers */}
              <tr className="bg-slate-50/50 border-b border-slate-100 text-[10px] font-mono">
                <th className="px-1 py-2.5 text-slate-400 font-medium text-center w-[42px]">序号</th>
                <th className="px-2.5 py-2.5 text-slate-500 font-semibold w-[176px]">备考/日常习惯</th>
                <th className="px-1 py-2.5 text-slate-500 font-semibold text-center w-[72px] border-l border-slate-100/60">进度</th>
                {daysArray.map(day => {
                  const { isWeekend } = getWeekdayInfo(day);
                  const holidayName = getChineseHoliday(year, monthPlan.month, day);
                  return (
                    <th
                      key={day}
                      className={`px-0 py-2 text-center font-bold border-l border-slate-100/60 relative group/holiday cursor-help transition-colors ${
                        holidayName
                          ? 'text-rose-600 bg-rose-50/60 border-rose-100'
                          : isWeekend
                            ? 'text-orange-500 bg-orange-50/20'
                            : 'text-slate-400'
                      }`}
                      title={holidayName ? `${holidayName}假期` : undefined}
                    >
                      {day}
                      {holidayName && (
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/holiday:block bg-slate-800 text-white text-[10px] font-sans font-medium px-2 py-0.5 rounded-lg whitespace-nowrap shadow-md z-40">
                          🎉 {holidayName}
                        </span>
                      )}
                    </th>
                  );
                })}
                <th className="px-0 py-2 text-slate-500 font-bold text-center w-[32px] border-l border-slate-100/60">✔</th>
                <th className="px-0 py-2 text-slate-500 font-bold text-center w-[32px] border-l border-slate-100/60">✕</th>
              </tr>
              {/* Row 2: Weekday strings */}
              <tr className="bg-slate-50/20 border-b border-slate-100 text-[9px] font-sans">
                <th className="p-1 text-center bg-slate-100/10"></th>
                <th className="p-1 bg-slate-100/10"></th>
                <th className="p-1 text-slate-400 text-center italic font-normal border-l border-slate-100/40">星期</th>
                {daysArray.map(day => {
                  const { text, isWeekend } = getWeekdayInfo(day);
                  const holidayName = getChineseHoliday(year, monthPlan.month, day);
                  return (
                    <th
                      key={day}
                      className={`p-1 text-center font-semibold border-l border-slate-100/40 relative group/holiday cursor-help transition-colors ${
                        holidayName
                          ? 'text-rose-600 bg-rose-50/60 border-rose-100'
                          : isWeekend
                            ? 'text-orange-500 bg-orange-50/30'
                            : 'text-slate-400/80'
                      }`}
                      title={holidayName ? `${holidayName}假期` : undefined}
                    >
                      {text}
                      {holidayName && (
                        <span className="absolute top-full left-1/2 -translate-x-1/2 mt-1 hidden group-hover/holiday:block bg-slate-800 text-white text-[10px] font-sans font-medium px-2 py-0.5 rounded-lg whitespace-nowrap shadow-md z-40">
                          🎉 {holidayName}
                        </span>
                      )}
                    </th>
                  );
                })}
                <th className="p-1 bg-slate-100/10 border-l border-slate-100/40"></th>
                <th className="p-1 bg-slate-100/10 border-l border-slate-100/40"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthPlan.habits.map((habit, rIdx) => {
                let checkCount = 0;
                let uncheckCount = 0;

                // Count totals
                daysArray.forEach(day => {
                  const key = `${habit.id}-day-${day}`;
                  if (monthPlan.checks[key]) {
                    checkCount++;
                  } else {
                    uncheckCount++;
                  }
                });

                return (
                  <tr key={habit.id} className="hover:bg-slate-50/40 transition-colors group">
                    {/* Index */}
                    <td className="px-1 py-2 text-center text-[10px] font-mono text-slate-400 bg-slate-50/15">{rIdx + 1}</td>
                    
                    {/* Habit name with quick edit */}
                    <td className="px-2.5 py-2.5 text-xs text-slate-700 w-[176px] truncate max-w-[176px]">
                      {editingHabitId === habit.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={editNameValue}
                            onChange={(e) => setEditNameValue(e.target.value)}
                            onBlur={() => saveHabitName(habit.id)}
                            onKeyDown={(e) => e.key === 'Enter' && saveHabitName(habit.id)}
                            className="bg-white border border-emerald-300 rounded-sm text-xs p-1 w-full focus:outline-hidden"
                            autoFocus
                          />
                        </div>
                      ) : (
                        <div className="flex items-center justify-between group/name overflow-hidden">
                          <span 
                            onDoubleClick={() => startHabitEditing(habit)}
                            className={`font-normal truncate cursor-pointer select-none transition-colors ${
                              habit.name.trim() ? 'text-slate-700 hover:text-slate-900 font-medium' : 'text-slate-400 italic font-normal text-xs'
                            }`}
                            title="双击或点击右侧小笔修改习惯"
                          >
                            {habit.name.trim() ? habit.name : `(自定义习惯 ${rIdx + 1})`}
                          </span>
                          <div className="flex items-center gap-0.5 opacity-0 group-hover/name:opacity-100 transition-opacity flex-shrink-0">
                            <button
                              onClick={() => startHabitEditing(habit)}
                              className="p-1 text-slate-400 hover:text-emerald-500 cursor-pointer transition-colors"
                              title="修改习惯名称"
                            >
                              <Edit2 className="w-3 h-3 font-semibold" />
                            </button>
                            <button
                              onClick={() => handleDeleteHabit(habit.id, habit.name)}
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer transition-colors"
                              title="删除此习惯"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Completion progress visual stage selector (editable through click-to-select popover) */}
                    <td className="px-1 py-2.5 text-center text-xs border-l border-slate-100/60 w-[72px] bg-slate-50/5 relative">
                      <div 
                        onClick={() => {
                          setEditingProgressId(editingProgressId === habit.id ? null : habit.id);
                        }}
                        className="mx-auto cursor-pointer select-none group/progress inline-flex items-center justify-center p-1 rounded-xl hover:bg-slate-100 active:scale-95 transition-all"
                        title={`当前进度: ${getProgressLabel(habit.progress)}。点击更改。`}
                      >
                        {renderProgressIcon(habit.progress, 17)}
                      </div>

                      {editingProgressId === habit.id && (
                        <>
                          {/* Invisible overlay background layer to capture outside clicks */}
                          <div 
                            className="fixed inset-0 z-40 cursor-default" 
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingProgressId(null);
                            }}
                          />
                          {/* Rich Interactive Popover Panel */}
                          <div 
                            className={`absolute left-1/2 -translate-x-1/2 bg-white border border-slate-200/80 rounded-2xl shadow-xl p-2 flex flex-col gap-1 z-50 animate-in fade-in duration-150 min-w-[130px] ${
                              rIdx > 0 && rIdx >= monthPlan.habits.length - 2
                                ? 'bottom-full mb-2 slide-in-from-bottom-1' 
                                : 'top-full mt-2 slide-in-from-top-1'
                            }`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="text-[10px] text-slate-400 font-sans font-bold border-b border-slate-50 pb-1.5 px-2 text-left mb-1">
                              设置习惯进度
                            </div>
                            {[
                              { val: '', label: '未启动 0%' },
                              { val: '25', label: '已起步 25%' },
                              { val: '50', label: '进行中 50%' },
                              { val: '75', label: '冲刺中 75%' },
                              { val: '100', label: '已完成 100%' },
                            ].map((opt) => (
                              <button
                                key={opt.val}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const updated = monthPlan.habits.map(h => 
                                    h.id === habit.id ? { ...h, progress: opt.val } : h
                                  );
                                  onUpdateHabits(updated);
                                  setEditingProgressId(null);
                                }}
                                className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl transition-all w-full text-left cursor-pointer group/opt ${
                                  (habit.progress || '') === opt.val 
                                    ? 'bg-emerald-50/50 text-emerald-800 font-semibold' 
                                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                }`}
                              >
                                <div className="flex-shrink-0 transition-transform group-hover/opt:scale-110 duration-150">
                                  {renderProgressIcon(opt.val, 16)}
                                </div>
                                <span className="text-[11px] font-sans">
                                  {opt.label.split(' ')[0]}
                                </span>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </td>

                    {/* Completion cells */}
                    {daysArray.map(day => {
                      const checkKey = `${habit.id}-day-${day}`;
                      const isChecked = !!monthPlan.checks[checkKey];
                      const hasHabitName = habit.name.trim().length > 0;
                      const { isWeekend } = getWeekdayInfo(day);
                      const holidayName = getChineseHoliday(year, monthPlan.month, day);

                      return (
                        <td
                          key={day}
                          onClick={() => {
                            if (hasHabitName) {
                              onToggleCheck(habit.id, day);
                            }
                          }}
                          className={`p-0 text-center select-none border-l border-slate-100/50 transition-all ${
                            hasHabitName
                              ? `cursor-pointer hover:bg-slate-100/60 ${
                                  holidayName
                                    ? 'bg-rose-50/30 hover:bg-rose-100/40'
                                    : isWeekend
                                      ? 'bg-orange-50/5 hover:bg-orange-100/10'
                                      : 'hover:bg-slate-50'
                                }`
                              : 'cursor-not-allowed bg-slate-50/70 text-slate-300'
                          }`}
                          title={hasHabitName ? (holidayName ? `${holidayName}假期` : undefined) : '请先填写自定义习惯内容'}
                        >
                          <div className="flex items-center justify-center h-8 w-full">
                            {hasHabitName && isChecked ? (
                              <div className="bg-emerald-500 text-white rounded-sm flex items-center justify-center w-[18px] h-[18px] shadow-xs scale-102 transition-transform">
                                <Check className="w-3 h-3" strokeWidth={3} />
                              </div>
                            ) : (
                              <div className="border border-slate-200 hover:border-emerald-300 rounded-sm w-[18px] h-[18px] transition-colors" />
                            )}
                          </div>
                        </td>
                      );
                    })}

                    {/* Total checks */}
                    <td className="px-0 py-2 text-center text-[10px] font-semibold text-emerald-600 border-l border-slate-100 bg-emerald-50/10 font-mono">
                      {checkCount}
                    </td>
                    {/* Total unchecks */}
                    <td className="px-0 py-2 text-center text-[10px] font-semibold text-slate-400 border-l border-slate-100 bg-slate-50/20 font-mono">
                      {uncheckCount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        
        {/* Table footer action bar to add and customize habits */}
        <div className="bg-slate-50/70 p-4 px-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-1.5 font-sans">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>提示：双击习惯名或点击图标可重命名；鼠标悬停可快速删除不使用的习惯行。</span>
          </div>
          <button
            onClick={handleAddHabit}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-sans font-semibold transition-all shadow-xs cursor-pointer hover:shadow-md hover:scale-[1.01]"
            id="add-habit-row-btn"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={3} />
            <span>新增习惯项</span>
          </button>
        </div>
      </div>

      {/* Goal Summary Sync Visualizer and Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" id="month-footer-blocks">
        {/* Left Side: Sync Output of Annual Plan */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between" id="month-target-box">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-slate-700 font-sans font-medium">
              <Award className="w-5 h-5 text-rose-500" />
              <span>本月核心目标（同步自年计划）</span>
            </div>
            
            {(() => {
              const parsed = parseGoalText(annualGoal || '');
              const hasContent = parsed.title.trim().length > 0 || parsed.description.trim().length > 0;
              return hasContent ? (
                <div className="bg-rose-50/40 border border-rose-100/60 rounded-xl p-4 min-h-[110px] space-y-2.5">
                  <div className="space-y-0.5">
                    <div className="text-[10px] font-sans font-bold text-rose-500 uppercase tracking-wider">
                      本月核心任务标题
                    </div>
                    <div className="text-sm font-sans font-bold text-slate-800">
                      {parsed.title.trim() ? parsed.title : <span className="text-slate-400 italic font-normal">暂无标题</span>}
                    </div>
                  </div>
                  
                  {parsed.description.trim() && (
                    <div className="space-y-0.5 pt-2 border-t border-rose-100/40">
                      <div className="text-[10px] font-sans font-bold text-rose-500 uppercase tracking-wider mb-0.5">
                        详细任务说明
                      </div>
                      <p className="text-xs font-sans font-medium text-slate-600 leading-relaxed whitespace-pre-wrap">
                        {parsed.description}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-6 text-center text-sm text-slate-400 min-h-[110px] flex flex-col justify-center items-center gap-1">
                  <span>暂无本月目标</span>
                  <span className="text-xs text-slate-400 font-normal">
                    请在“年计划”板块中填写对应月份目标，以便自动同步到这里。
                  </span>
                </div>
              );
            })()}
          </div>
          <div className="text-xs text-slate-400 mt-2 font-light">
            * 极简规则同步：对年计划内该月份内容进行 1:1 纯结构性平移。
          </div>
        </div>

        {/* Right Side: Month Conclusion Remarks */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-3" id="month-summary-box">
          <div className="flex items-center gap-2 text-slate-700 font-sans font-medium">
            <Sparkles className="w-5 h-5 text-indigo-500" />
            <span>【实际情况】与月度总结</span>
          </div>

          <textarea
            className="w-full bg-slate-50 border border-slate-100 focus:bg-white focus:outline-hidden focus:border-emerald-200 focus:ring-1 focus:ring-emerald-200 rounded-xl p-3 text-sm text-slate-700 placeholder-slate-400 min-h-[110px] transition-all"
            placeholder="写下本月学习任务的完成进度、模拟考试的分数变动以及后期调整思路..."
            value={monthPlan.summary}
            onChange={(e) => onUpdateSummary(e.target.value)}
            id="month-summary-input"
          />
          <div className="text-xs text-slate-400 font-light">
            总结好的反馈可以让下个月的规划和习惯配置更贴合自身实际。
          </div>
        </div>
      </div>

      {/* Confirm Delete Habit Modal */}
      <ConfirmModal
        isOpen={deleteConfirmState !== null}
        onClose={() => setDeleteConfirmState(null)}
        onConfirm={() => {
          if (deleteConfirmState) {
            executeDeleteHabit(deleteConfirmState.id);
          }
        }}
        title="确认删除此习惯项吗？"
        message={`您确定要彻底删除当前行的习惯「${deleteConfirmState?.name.trim() || '自定义习惯'}」吗？删除后，其在本月份内的每日打卡格子记录也将同步清除，此操作无法恢复。`}
        confirmText="确认删除"
        variant="danger"
      />

      {/* Confirm Clear Month Progress Modal */}
      <ConfirmModal
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={executeResetChecks}
        title="确认清空当月所有打卡记录？"
        message="您确定要重置当前月份内的所有习惯打卡格子状态吗？此操作将使本月打卡状态一键归零，且无法撤消。"
        confirmText="确认清空记录"
        variant="warning"
      />
    </div>
  );
}
