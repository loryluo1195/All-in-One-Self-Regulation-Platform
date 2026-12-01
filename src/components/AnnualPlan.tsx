/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ChevronLeft,
  ChevronRight,
  Target, 
  ArrowRight, 
  Sparkles, 
  GripHorizontal, 
  RotateCcw, 
  Star
} from 'lucide-react';
import { AnnualGoals, parseGoalText } from '../types';
import { getLocalMonth, getRecentPlanMonths, LEGACY_ANNUAL_YEAR } from '../utils';

interface AnnualPlanProps {
  annualGoalsByYear: Record<number, AnnualGoals>;
  onChangeGoal: (month: number, text: string) => void;
  onNavigateToMonth: (year: number, month: number) => void;
  onChangeYear: (year: number) => void;
  year: number;
}

const MONTH_NAMES_CN = [
  '一月', '二月', '三月', '四月', '五月', '六月',
  '七月', '八月', '九月', '十月', '十一月', '十二月'
];

// High-end color scheme pairing for each month's floating bubble and node
const MILESTONE_COLORS = [
  { bg: 'bg-white border-sky-300 text-sky-800 shadow-sky-50', fontColor: 'text-sky-600', fill: '#ffffff', nodeBg: 'bg-sky-500' },
  { bg: 'bg-white border-amber-300 text-amber-800 shadow-amber-50', fontColor: 'text-amber-600', fill: '#ffffff', nodeBg: 'bg-amber-500' },
  { bg: 'bg-white border-indigo-300 text-indigo-800 shadow-indigo-50', fontColor: 'text-indigo-600', fill: '#ffffff', nodeBg: 'bg-indigo-500' },
  { bg: 'bg-white border-emerald-300 text-emerald-800 shadow-emerald-50', fontColor: 'text-emerald-600', fill: '#ffffff', nodeBg: 'bg-emerald-500' },
  { bg: 'bg-white border-rose-300 text-rose-800 shadow-rose-50', fontColor: 'text-rose-600', fill: '#ffffff', nodeBg: 'bg-rose-500' },
  { bg: 'bg-white border-teal-300 text-teal-800 shadow-teal-50', fontColor: 'text-teal-600', fill: '#ffffff', nodeBg: 'bg-teal-500' },
  { bg: 'bg-white border-orange-300 text-orange-800 shadow-orange-50', fontColor: 'text-orange-600', fill: '#ffffff', nodeBg: 'bg-orange-500' },
  { bg: 'bg-white border-purple-300 text-purple-800 shadow-purple-50', fontColor: 'text-purple-600', fill: '#ffffff', nodeBg: 'bg-purple-500' },
  { bg: 'bg-white border-blue-300 text-blue-800 shadow-blue-50', fontColor: 'text-blue-600', fill: '#ffffff', nodeBg: 'bg-blue-500' },
  { bg: 'bg-white border-cyan-300 text-cyan-800 shadow-cyan-50', fontColor: 'text-cyan-600', fill: '#ffffff', nodeBg: 'bg-cyan-500' },
  { bg: 'bg-white border-yellow-300 text-yellow-800 shadow-yellow-50', fontColor: 'text-yellow-600', fill: '#ffffff', nodeBg: 'bg-yellow-500' },
  { bg: 'bg-white border-pink-300 text-pink-800 shadow-pink-50', fontColor: 'text-pink-600', fill: '#ffffff', nodeBg: 'bg-pink-500' }
];

interface MilestoneState {
  id: string;
  month: number;
  dir: 'up' | 'down';
}

function defaultMilestones(year: number): MilestoneState[] {
  if (year !== LEGACY_ANNUAL_YEAR) return [];
  return [2, 4, 6, 8, 10, 12].map((month, index) => ({
    id: `m${index + 1}`, month, dir: index % 2 === 0 ? 'up' : 'down'
  }));
}

function readMilestones(year: number): MilestoneState[] {
  try {
    const saved = localStorage.getItem(`annual-milestone-config-v2-${year}`);
    const parsed: unknown = saved ? JSON.parse(saved) : null;
    if (Array.isArray(parsed)) {
      return parsed.filter(item => item && typeof item.id === 'string' &&
        Number.isInteger(item.month) && item.month >= 1 && item.month <= 12 &&
        (item.dir === 'up' || item.dir === 'down'));
    }
  } catch {
    // Fall back to the original layout if the local backup cannot be read.
  }
  return defaultMilestones(year);
}

export default function AnnualPlan({ annualGoalsByYear, onChangeGoal, onNavigateToMonth, onChangeYear, year }: AnnualPlanProps) {
  const annualGoals = annualGoalsByYear[year] ?? {};
  const [timelineMode, setTimelineMode] = useState<'recent' | 'year'>('recent');
  const [highlightedMonth, setHighlightedMonth] = useState<number | null>(null);
  
  // Drag and drop state
  const [draggedMilestoneId, setDraggedMilestoneId] = useState<string | null>(null);
  const [hoveredDropMonth, setHoveredDropMonth] = useState<number | null>(null);

  // Dynamic user milestone configurations, preserved in localStorage so they don't lose layouts
  const [milestones, setMilestones] = useState(() => readMilestones(year));

  const today = getLocalMonth();
  const currentSystemMonth = year === today.year ? today.month : null;
  const recentMonths = timelineMode === 'recent' ? getRecentPlanMonths(annualGoalsByYear, year) : [];
  const nearbyMilestones = new Map<number, MilestoneState[]>([[year, milestones]]);
  for (const item of recentMonths) {
    if (item.hasGoal && !nearbyMilestones.has(item.year)) {
      nearbyMilestones.set(item.year, readMilestones(item.year));
    }
  }
  const filledCount = Array.from({ length: 12 }).filter((_, i) => {
    const parsed = parseGoalText(annualGoals[i + 1] || '');
    return parsed.title.trim().length > 0 || parsed.description.trim().length > 0;
  }).length;

  const handleTimelineClick = (monthNum: number) => {
    setHighlightedMonth(monthNum);
    const element = document.getElementById(`annual-month-card-${monthNum}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const titleInput = document.getElementById(`annual-month-title-${monthNum}`) as HTMLInputElement;
      if (titleInput) {
        setTimeout(() => {
          titleInput.focus();
        }, 500);
      }
    }
    setTimeout(() => {
      setHighlightedMonth(null);
    }, 2000);
  };

  // Dynamic density-aware scaling algorithm:
  // 1. Calculate base weights for each month (1 to 12)
  const monthWeights = Array.from({ length: 12 }, () => 1.0);
  
  // 2. Add extra weight for milestone months and their neighbors to allocate more horizontal breathing space
  milestones.forEach(m => {
    const idx = m.month - 1; // 0-indexed
    if (idx >= 0 && idx < 12) {
      monthWeights[idx] += 2.2; // increase weight of the milestone month
      if (idx > 0) monthWeights[idx - 1] += 0.8; // spillover to previous month to cushion the left boundary
      if (idx < 11) monthWeights[idx + 1] += 0.8; // spillover to next month to cushion the right boundary
    }
  });

  // 3. Compute interval weights between adjacent months: I_i = (W_i + W_{i+1}) / 2 for i = 0..10
  const intervalWeights: number[] = [];
  for (let i = 0; i < 11; i++) {
    intervalWeights.push((monthWeights[i] + monthWeights[i + 1]) / 2);
  }

  // 4. Calculate cumulative percentage coordinate for each month
  const sumIntervalWeights = intervalWeights.reduce((a, b) => a + b, 0);
  const startPercent = 6;
  const endPercent = 94;
  const totalSpace = endPercent - startPercent;

  // Convert month number (1-12) to percentage coordinates on the axis (6% to 94%)
  const getXPercent = (monthNum: number) => {
    if (monthNum <= 1) return startPercent;
    if (monthNum >= 12) return endPercent;
    
    // Sum interval weights up to monthNum - 1
    let cumulativeWeight = 0;
    for (let i = 0; i < monthNum - 1; i++) {
      cumulativeWeight += intervalWeights[i];
    }
    
    return startPercent + (cumulativeWeight / sumIntervalWeights) * totalSpace;
  };

  const estimateWrappedLines = (text: string, charsPerLine: number) => {
    if (!text.trim()) return 1;
    return text.split('\n').reduce((total, line) => (
      total + Math.max(1, Math.ceil(line.length / charsPerLine))
    ), 0);
  };

  const maxMilestoneCardHeight = Math.max(
    96,
    ...milestones.map((milestone) => {
      const parsed = parseGoalText(annualGoals[milestone.month] || '');
      const titleLines = estimateWrappedLines(parsed.title, 16);
      const descriptionLines = estimateWrappedLines(parsed.description, 20);
      return 72 + titleLines * 20 + descriptionLines * 18;
    })
  );
  const timelineLaneHeight = maxMilestoneCardHeight + 18;
  const timelineAxisTop = timelineLaneHeight + 24;
  const timelineCanvasHeight = timelineAxisTop + 60 + timelineLaneHeight + 12;

  // Drag handles
  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedMilestoneId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedMilestoneId(null);
    setHoveredDropMonth(null);
  };

  const handleDragOver = (e: React.DragEvent, monthNum: number) => {
    e.preventDefault();
    setHoveredDropMonth(monthNum);
  };

  const handleDrop = (e: React.DragEvent, targetMonth: number) => {
    e.preventDefault();
    if (!draggedMilestoneId) return;

    setMilestones(prev => {
      // Swapping if targetMonth already contains a major milestone node!
      const next = prev.map(m => {
        if (m.id === draggedMilestoneId) {
          return { ...m, month: targetMonth };
        }
        if (m.month === targetMonth) {
          const sourceMilestone = prev.find(sm => sm.id === draggedMilestoneId);
          return { ...m, month: sourceMilestone ? sourceMilestone.month : m.month };
        }
        return m;
      });
      localStorage.setItem(`annual-milestone-config-v2-${year}`, JSON.stringify(next));
      return next;
    });

    setDraggedMilestoneId(null);
    setHoveredDropMonth(null);
  };

  // Reset helper
  const handleResetMilestones = () => {
    const defaults = defaultMilestones(year);
    setMilestones(defaults);
    localStorage.setItem(`annual-milestone-config-v2-${year}`, JSON.stringify(defaults));
  };

  // Add/Remove milestone directly from card or floating panel
  const toggleMilestone = (monthNum: number) => {
    setMilestones(prev => {
      const existing = prev.find(m => m.month === monthNum);
      let next;
      if (existing) {
        next = prev.filter(m => m.month !== monthNum);
      } else {
        // Automatically determine up/down slot
        const dir = monthNum % 2 === 0 ? 'down' : 'up';
        next = [...prev, { id: `m-${Date.now()}-${monthNum}`, month: monthNum, dir }];
      }
      next.sort((a,b) => a.month - b.month);
      localStorage.setItem(`annual-milestone-config-v2-${year}`, JSON.stringify(next));
      return next;
    });
  };

  return (
    <div className="space-y-6" id="annual-plan-panel">
      {/* Intro Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
        <div>
          <h2 className="text-xl font-sans font-medium text-slate-800 flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-500" strokeWidth={2} />
            {year}年度目标设定
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            在下方 12 个月份框中输入您的年度大目标。系统会将这些目标 1:1 复制到您对应月份的“月度目标”中，无需重复填写。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label="上一年" disabled={year <= 1900}
            onMouseDown={event => event.preventDefault()}
            className="rounded-lg border border-slate-200 p-2 disabled:opacity-40" onClick={() => onChangeYear(year - 1)}>
            <ChevronLeft className="size-4" />
          </button>
          <input type="number" aria-label="年目标年份" defaultValue={year} min={1900} max={9999} required
            onBlur={event => {
              const input = event.currentTarget;
              if (input.validity.valid) onChangeYear(input.valueAsNumber);
              else input.value = String(year);
            }}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            className="w-24 rounded-lg border border-slate-200 px-2 py-1.5" />
          <button type="button" aria-label="下一年" disabled={year >= 9999}
            onMouseDown={event => event.preventDefault()}
            className="rounded-lg border border-slate-200 p-2 disabled:opacity-40" onClick={() => onChangeYear(year + 1)}>
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* NEW Interactive Horizontal Timeline Tracker */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs" id="annual-goal-timeline-panel">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 mb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-sans font-bold text-slate-700">自律备考里程碑推进轴</h3>
            </div>
            <p className="text-xs text-slate-400">
              {timelineMode === 'recent' ? '按时间顺序展示已填写的月计划，支持跨年。' : '按住里程碑气泡可左右拖拽，调整标记所在月份。'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={timelineMode === 'recent'} onClick={() => setTimelineMode('recent')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm aria-pressed:bg-amber-100 aria-pressed:text-amber-900">近期计划</button>
            <button type="button" aria-pressed={timelineMode === 'year'} onClick={() => setTimelineMode('year')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm aria-pressed:bg-amber-100 aria-pressed:text-amber-900">查看所选年份</button>
            {timelineMode === 'year' && <button
              onClick={handleResetMilestones}
              className="inline-flex items-center gap-1 text-[11px] font-sans font-medium bg-slate-50 hover:bg-slate-100 text-slate-600 px-2.5 py-1.5 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              title="恢复初始的里程碑时间节点"
            >
              <RotateCcw className="w-3 h-3 text-slate-500" />
              重置节点分布
            </button>}
          </div>
        </div>

        {/* Timeline Canvas Box */}
        {timelineMode === 'recent' ? (
          recentMonths.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">近期暂无月计划，可在下方月份卡片填写目标。</p>
          ) : (
            <ol className="recent-plan-timeline" aria-label="近期月计划时间轴">
              {recentMonths.map(({ year: goalYear, month, goal, hasGoal }) => {
                const isMilestone = nearbyMilestones.get(goalYear)?.some(item => item.month === month);
                const dateLabel = `${goalYear}.${String(month).padStart(2, '0')}`;
                return (
                  <li key={dateLabel} className={hasGoal ? 'recent-plan-month' : 'recent-plan-gap'}>
                    <div className="recent-plan-date">
                      <span aria-hidden="true" />
                      <time dateTime={`${goalYear}-${String(month).padStart(2, '0')}`}>{dateLabel}</time>
                    </div>
                    {hasGoal && (
                      <button type="button"
                        className="recent-plan-card rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-amber-400"
                        data-milestone={isMilestone || undefined}
                        onClick={() => goalYear === year ? handleTimelineClick(month) : onNavigateToMonth(goalYear, month)}>
                        {isMilestone && <span className="mb-1 block text-xs font-semibold text-amber-800">里程碑</span>}
                        <span className="block font-semibold text-slate-800">{goal.title || '月度目标'}</span>
                        {goal.description && <span className="mt-1 block whitespace-pre-wrap text-sm text-slate-600">{goal.description}</span>}
                        <span className="mt-2 block text-xs text-amber-800">{goalYear === year ? '定位到目标' : '查看月计划明细'}</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          )
        ) : <div className="pb-3 overflow-visible">
          <div
            className="relative w-full min-w-0 px-4 xl:px-8 select-none"
            id="timeline-inner-line-container"
            style={{ height: `${timelineCanvasHeight}px` }}
          >
            
            {/* Start Diamond Node (◆) */}
            <div className="absolute left-[1.5%] text-slate-800 text-[20px] z-20" style={{ top: `${timelineAxisTop - 11}px` }}>◆</div>
            
            {/* Horizontal Continuous Axis Line */}
            <div className="absolute left-[3%] right-[5%] h-[3px] bg-slate-800 z-10" style={{ top: `${timelineAxisTop}px` }} />
            
            {/* End Arrow Node (▶) */}
            <div className="absolute right-[3.8%] text-slate-800 text-[18px] z-20 font-bold" style={{ top: `${timelineAxisTop - 8}px` }}>▶</div>

            {/* Quarter Markers (Q1, Q2, Q3, Q4) */}
            <div className="absolute font-mono font-extrabold text-slate-400 text-xs tracking-wider bg-slate-50/80 border border-slate-200/50 px-2 py-0.5 rounded-md" style={{ left: '9.5%', top: `${timelineAxisTop - 38}px` }}>Q1</div>
            <div className="absolute font-mono font-extrabold text-slate-400 text-xs tracking-wider bg-slate-50/80 border border-slate-200/50 px-2 py-0.5 rounded-md" style={{ left: '33.5%', top: `${timelineAxisTop - 38}px` }}>Q2</div>
            <div className="absolute font-mono font-extrabold text-slate-400 text-xs tracking-wider bg-slate-50/80 border border-slate-200/50 px-2 py-0.5 rounded-md" style={{ left: '57.5%', top: `${timelineAxisTop - 38}px` }}>Q3</div>
            <div className="absolute font-mono font-extrabold text-slate-400 text-xs tracking-wider bg-slate-50/80 border border-slate-200/50 px-2 py-0.5 rounded-md" style={{ left: '81.5%', top: `${timelineAxisTop - 38}px` }}>Q4</div>

            {/* Drag and Drop Month Tick Drop Zones */}
            {Array.from({ length: 12 }).map((_, idx) => {
              const monthNum = idx + 1;
              const xPos = getXPercent(monthNum);
              const isHovered = hoveredDropMonth === monthNum;
              const isCurrent = monthNum === currentSystemMonth;

              return (
                <div
                  key={monthNum}
                  onDragOver={(e) => handleDragOver(e, monthNum)}
                  onDragLeave={() => setHoveredDropMonth(null)}
                  onDrop={(e) => handleDrop(e, monthNum)}
                  className={`absolute w-20 rounded-xl border-2 transition-all duration-200 z-10 ${
                    isHovered 
                      ? 'bg-amber-50/30 border-amber-300 border-dashed shadow-inner scale-102' 
                      : 'border-transparent'
                  }`}
                  style={{
                    left: `${xPos}%`,
                    top: '8px',
                    height: `${timelineCanvasHeight - 16}px`,
                    transform: 'translateX(-50%)'
                  }}
                >
                  {/* Axis Ticks & Labels positioned relative to the timeline axis */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center select-none"
                    style={{ top: `${timelineAxisTop - 12}px` }}
                  >
                    <div className="w-[2px] h-[8px] bg-slate-800" />
                    <span className={`text-[12px] font-sans font-bold mt-1.5 px-1.5 py-0.5 rounded-md transition-all whitespace-nowrap ${
                      isCurrent 
                        ? 'text-indigo-600 bg-indigo-50 border border-indigo-100 font-extrabold shadow-2xs' 
                        : 'text-slate-500'
                    }`}>
                      {monthNum}月
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Render Dashed Connector Lines and Drag-and-Drop Real-time Milestone Banners */}
            {milestones.map((milestone) => {
              const xPos = getXPercent(milestone.month);
              const isUp = milestone.dir === 'up';
              const color = MILESTONE_COLORS[milestone.month - 1] || MILESTONE_COLORS[0];
              const goalText = annualGoals[milestone.month] || '';
              const parsedGoal = parseGoalText(goalText);

              return (
                <React.Fragment key={milestone.id}>
                  {/* Dashed connector line */}
                  {isUp ? (
                    <div
                      className="absolute border-l-2 border-dashed border-slate-350 w-0 h-[40px] pointer-events-none z-20"
                      style={{ left: `${xPos}%`, top: `${timelineAxisTop - 40}px`, transform: 'translateX(-50%)' }}
                    />
                  ) : (
                    <div
                      className="absolute border-l-2 border-dashed border-slate-350 w-0 h-[40px] pointer-events-none z-20"
                      style={{ left: `${xPos}%`, top: `${timelineAxisTop + 2}px`, transform: 'translateX(-50%)' }}
                    />
                  )}

                  {/* Red/Colored Target Circle Node directly on Black line */}
                  <button
                    onClick={() => handleTimelineClick(milestone.month)}
                    className={`absolute w-4.5 h-4.5 rounded-full border-2 border-slate-850 shadow-xs z-30 transition-all cursor-pointer hover:scale-130 focus:outline-hidden hover:ring-4 hover:ring-indigo-100 ${color.nodeBg}`}
                    style={{ left: `${xPos}%`, top: `${timelineAxisTop - 9}px`, transform: 'translateX(-50%)' }}
                    title={`点击定位到${milestone.month}月`}
                  />

                  {/* Drag-and-drop Bubble banner */}
                  <div
                    draggable
                    onDragStart={(e) => handleDragStart(e, milestone.id)}
                    onDragEnd={handleDragEnd}
                    onClick={() => handleTimelineClick(milestone.month)}
                    className={`absolute w-[168px] min-h-[92px] p-2.5 rounded-xl border shadow-sm hover:shadow-md cursor-grab active:cursor-grabbing transition-all duration-200 select-none z-30 group ${color.bg}`}
                    style={{
                      left: `${xPos}%`,
                      ...(isUp
                        ? { bottom: `${timelineCanvasHeight - (timelineAxisTop - 40)}px` }
                        : { top: `${timelineAxisTop + 42}px` }),
                      transform: 'translateX(-50%)',
                      opacity: draggedMilestoneId === milestone.id ? 0.4 : 1
                    }}
                    title="💡 左右拖拽可移动此节点月份，双击或点击下方月份卡片修改内容"
                  >
                    {/* Rotated Speech-bubble index arrow styling */}
                    {isUp ? (
                      <div 
                        className="absolute bottom-[-6px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border-r border-b" 
                        style={{
                          backgroundColor: color.fill,
                          borderColor: 'inherit'
                        }} 
                      />
                    ) : (
                      <div 
                        className="absolute top-[-6px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border-l border-t" 
                        style={{
                          backgroundColor: color.fill,
                          borderColor: 'inherit'
                        }} 
                      />
                    )}

                    {/* Banner Title Header */}
                    <div className="flex flex-col border-b border-slate-100 pb-1 mb-1.5 gap-0.5 text-left">
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-mono font-bold tracking-wider flex items-center gap-1 ${color.fontColor}`}>
                          <GripHorizontal className="w-2.5 h-2.5 opacity-60" />
                          {milestone.month}月里程碑
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleMilestone(milestone.month);
                          }}
                          className="text-slate-400 hover:text-rose-500 font-bold text-[12px] px-1 rounded-sm transition-colors cursor-pointer leading-none"
                          title="从时间轴上关闭此节点"
                        >
                          ×
                        </button>
                      </div>
                      <div className="text-[12px] font-sans font-bold text-slate-800 whitespace-pre-wrap break-words leading-snug" title={parsedGoal.title}>
                        {parsedGoal.title.trim() ? parsedGoal.title : <span className="text-slate-400 italic font-normal text-[11px]">(双击下方卡片填写标题)</span>}
                      </div>
                    </div>

                    {/* Draggable live goals description placeholder */}
                    <p className="text-[10px] font-sans font-medium text-slate-500 leading-relaxed whitespace-pre-wrap text-left select-none break-words pr-0.5" title={parsedGoal.description}>
                      {parsedGoal.description.trim() ? parsedGoal.description : (
                        <span className="text-slate-400 italic font-normal text-[9.5px] block text-center py-0.5">
                          (暂无详细任务说明)
                        </span>
                      )}
                    </p>
                  </div>
                </React.Fragment>
              );
            })}

          </div>
        </div>}
      </div>

      {/* 12-Month Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6" id="annual-month-grid">
        {Array.from({ length: 12 }).map((_, index) => {
          const monthNum = index + 1;
          const goalText = annualGoals[monthNum] || '';
          const isTargetAndHighlighted = highlightedMonth === monthNum;
          
          const isMilestone = milestones.some(m => m.month === monthNum);
          const parsedGoal = parseGoalText(goalText);

          const handleUpdateTitle = (newTitle: string) => {
            onChangeGoal(monthNum, JSON.stringify({ title: newTitle, description: parsedGoal.description }));
          };

          const handleUpdateDesc = (newDesc: string) => {
            onChangeGoal(monthNum, JSON.stringify({ title: parsedGoal.title, description: newDesc }));
          };

          return (
            <div
              key={monthNum}
              className={`p-5 rounded-2xl border shadow-xs transition-with-ring duration-300 hover:shadow-md hover:scale-[1.01] flex flex-col justify-between min-h-[320px] group ${
                isMilestone
                  ? 'bg-amber-50/70 border-amber-200'
                  : 'bg-white border-slate-100'
              } ${
                isTargetAndHighlighted ? 'ring-4 ring-indigo-500/30 scale-[1.03] border-indigo-500 z-10' : ''
              }`}
              id={`annual-month-card-${monthNum}`}
            >
              <div className="space-y-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-mono font-medium text-slate-400">{String(monthNum).padStart(2, '0')}</span>
                    <span className="text-lg font-sans font-bold text-slate-700">{MONTH_NAMES_CN[index]}</span>
                  </div>

                  {/* Star indicator element to easily toggle Milestone representation */}
                  <button
                    onClick={() => toggleMilestone(monthNum)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-sans font-medium transition-all duration-200 cursor-pointer ${
                      isMilestone
                        ? 'bg-indigo-600 text-white shadow-xs scale-102 hover:bg-indigo-700'
                        : 'bg-slate-50 text-slate-400 hover:bg-slate-100/80 hover:text-slate-600'
                    }`}
                    title={isMilestone ? "点此移出备考时间轴" : "点此在备考时间轴上标注为此月里程碑"}
                  >
                    <Star className={`w-3.5 h-3.5 ${isMilestone ? 'fill-white text-indigo-100' : 'text-slate-400'}`} />
                    <span>{isMilestone ? '里程碑' : '设为节点'}</span>
                  </button>
                </div>
                
                {/* Visual block split: Title & Detailed Description */}
                <div className="flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <label htmlFor={`annual-month-title-${monthNum}`} className="block text-xs font-sans font-bold text-slate-400 uppercase tracking-wider">
                      任务标题
                    </label>
                    <input
                      type="text"
                      id={`annual-month-title-${monthNum}`}
                      className="w-full bg-slate-50/60 hover:bg-white focus:bg-white text-sm text-slate-800 placeholder-slate-400 font-bold rounded-xl px-3 py-2.5 border border-slate-100 focus:border-indigo-100 focus:ring-1 focus:ring-indigo-100 focus:outline-hidden transition-all duration-200"
                      placeholder="例如：第一轮全面复习"
                      value={parsedGoal.title}
                      onChange={(e) => handleUpdateTitle(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2 flex-1 flex flex-col">
                    <label htmlFor={`annual-month-desc-${monthNum}`} className="block text-xs font-sans font-bold text-slate-400 uppercase tracking-wider">
                      详细任务说明
                    </label>
                    <textarea
                      id={`annual-month-desc-${monthNum}`}
                      className="w-full flex-1 min-h-[104px] bg-slate-50/60 hover:bg-white focus:bg-white text-sm text-slate-600 placeholder-slate-450 rounded-xl p-3 border border-slate-100 focus:border-indigo-100 focus:ring-1 focus:ring-indigo-100 focus:outline-hidden transition-all duration-200 resize-none leading-relaxed font-medium"
                      placeholder="写下该月份具体的考试科目、习题通关等大目标..."
                      value={parsedGoal.description}
                      onChange={(e) => handleUpdateDesc(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end pt-4 border-t border-dashed border-slate-100 mt-4">
                <button
                  onClick={() => onNavigateToMonth(year, monthNum)}
                  className="inline-flex items-center gap-1.5 text-sm text-indigo-500 font-medium hover:text-indigo-600 transition-colors cursor-pointer group-hover:translate-x-0.5 transform duration-200"
                  title={`点击展开编辑${monthNum}月精细计划`}
                  id={`annual-month-go-${monthNum}`}
                >
                  月计划明细
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
