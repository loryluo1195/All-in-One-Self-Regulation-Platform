import React, { useState } from 'react';
import { 
  Calendar, 
  Clock, 
  CheckCircle2
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  LineChart,
  Line,
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { AppPlannerData, PomodoroSession } from '../types';

interface DataAnalysisProps {
  plannerData: AppPlannerData;
}

// Sub-views tabs as in Image 4
type SubTabType = 'yesterday' | 'events' | 'pomodoro' | 'weekly-report';
type AnalysisRangePreset = '7d' | '30d' | '3m' | '6m' | '1y' | 'custom';

const RANGE_OPTIONS: Array<{ id: AnalysisRangePreset; label: string; days?: number }> = [
  { id: '7d', label: '最近 7 天', days: 7 },
  { id: '30d', label: '最近 30 天', days: 30 },
  { id: '3m', label: '最近 3 月', days: 90 },
  { id: '6m', label: '最近半年', days: 180 },
  { id: '1y', label: '最近一年', days: 365 },
  { id: 'custom', label: '自定义范围' }
];

export default function DataAnalysis({ plannerData }: DataAnalysisProps) {
  const [activeSubTab, setActiveSubTab] = useState<SubTabType>('yesterday');
  const [analysisRange, setAnalysisRange] = useState<AnalysisRangePreset>('7d');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  
  // Get date strings for the past 8 days (inclusive of today)
  const getPastNDays = (n: number) => {
    const dates = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d);
    }
    return dates;
  };

  const past8Days = getPastNDays(8);

  // Helper: Format Date as YYYY-MM-DD
  const formatDateString = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Helper: Get Monday of a given date (formatted as YYYY-MM-DD)
  const getMondayDateStr = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    const monday = new Date(d.setDate(diff));
    return formatDateString(monday);
  };

  // Helper: Get day index (0 for Monday, 6 for Sunday)
  const getDayIndex = (date: Date) => {
    const day = date.getDay();
    return day === 0 ? 6 : day - 1;
  };

  const parseDateString = (dateStr: string) => new Date(`${dateStr}T12:00:00`);

  const addDays = (date: Date, days: number) => {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  };

  const getDaysBetween = (start: Date, end: Date) => {
    const startTime = parseDateString(formatDateString(start)).getTime();
    const endTime = parseDateString(formatDateString(end)).getTime();
    return Math.max(1, Math.round((endTime - startTime) / 86400000) + 1);
  };

  const getSessionDateString = (session: PomodoroSession) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(session.completedAt)) {
      return session.completedAt;
    }

    const parsed = new Date(session.completedAt);
    return Number.isNaN(parsed.getTime()) ? session.completedAt.slice(0, 10) : formatDateString(parsed);
  };

  const getSessionHour = (session: PomodoroSession) => {
    const parsed = new Date(session.completedAt);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getHours();
  };

  const getPomodoroMinutesForDate = (date: Date) => {
    const dateStr = formatDateString(date);
    return (plannerData.pomodoros || [])
      .filter(p => getSessionDateString(p) === dateStr)
      .reduce((sum, p) => sum + (Number(p.durationMinutes) || 0), 0);
  };

  const getAllScheduleSlots = () => {
    const slots: Array<{
      dateStr: string;
      dayIdx: number;
      text: string;
      status: 'pending' | 'completed' | 'cancelled';
    }> = [];

    Object.entries(plannerData.weeklyPlans).forEach(([weekKey, weekPlan]) => {
      const mondayStr = weekKey.replace(/^week-/, '');
      const mondayDate = parseDateString(mondayStr);
      if (Number.isNaN(mondayDate.getTime())) return;

      Object.entries(weekPlan?.slots || {}).forEach(([key, slot]) => {
        const match = key.match(/^day-(\d+)-slot-(.+)$/);
        if (!match || !slot || !slot.text?.trim()) return;

        const dayIdx = Number(match[1]);
        if (dayIdx < 0 || dayIdx > 6) return;

        slots.push({
          dateStr: formatDateString(addDays(mondayDate, dayIdx)),
          dayIdx,
          text: slot.text,
          status: slot.status
        });
      });
    });

    return slots;
  };

  // Count completed slots for a given date
  const getCompletedSlotsCountForDate = (date: Date) => {
    const mondayStr = getMondayDateStr(date);
    const dayIdx = getDayIndex(date); // 0 (Mon) to 6 (Sun)
    const weekKey = `week-${mondayStr}`;
    const weekPlan = plannerData.weeklyPlans[weekKey];
    
    if (!weekPlan || !weekPlan.slots) return 0;
    
    return Object.entries(weekPlan.slots).filter(([key, slot]) => {
      return key.startsWith(`day-${dayIdx}-slot-`) && slot?.text?.trim() && slot.status === 'completed';
    }).length;
  };

  // Count pomodoros completed on a given date
  const getPomodoroCountForDate = (date: Date) => {
    const dateStr = formatDateString(date);
    const pomos = plannerData.pomodoros || [];
    return pomos.filter(p => getSessionDateString(p) === dateStr).length;
  };

  // Calculate stats for Today, Yesterday, and Day Before Yesterday (for "相比前天" calculation)
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const beforeYesterday = new Date();
  beforeYesterday.setDate(beforeYesterday.getDate() - 2);

  const todaySlotsCount = getCompletedSlotsCountForDate(today);
  const yesterdaySlotsCount = getCompletedSlotsCountForDate(yesterday);
  const beforeYesterdaySlotsCount = getCompletedSlotsCountForDate(beforeYesterday);

  const todayPomoCount = getPomodoroCountForDate(today);
  const yesterdayPomoCount = getPomodoroCountForDate(yesterday);
  const beforeYesterdayPomoCount = getPomodoroCountForDate(beforeYesterday);
  const yesterdayPomoMinutes = getPomodoroMinutesForDate(yesterday);
  const beforeYesterdayPomoMinutes = getPomodoroMinutesForDate(beforeYesterday);

  // Events completed volume delta comparison with the day before yesterday
  const slotsDelta = yesterdaySlotsCount - beforeYesterdaySlotsCount;
  const slotsDeltaText = slotsDelta >= 0 ? `+${slotsDelta}` : `${slotsDelta}`;
  
  // Pomodoro focus delta
  const pomoDeltaMinutes = yesterdayPomoMinutes - beforeYesterdayPomoMinutes;

  // Area Chart Trend Data (For Past 8 Days)
  const trendData = past8Days.map(date => {
    const dateStr = formatDateString(date);
    const mmdd = dateStr.slice(5).replace('-', '.'); // e.g. "07.01"
    const slotsCount = getCompletedSlotsCountForDate(date);
    const pomoCount = getPomodoroCountForDate(date);
    const focusHours = parseFloat((getPomodoroMinutesForDate(date) / 60).toFixed(1));

    return {
      name: mmdd,
      volume: slotsCount, // Work volume count
      pomodoros: pomoCount, // Pomodoro count
      focusTime: focusHours // Focus hours
    };
  });

  const yesterdayPomodoroHourlyData = Array.from({ length: 24 }, (_, hour) => {
    const minutes = (plannerData.pomodoros || [])
      .filter(p => getSessionDateString(p) === formatDateString(yesterday) && getSessionHour(p) === hour)
      .reduce((sum, p) => sum + (Number(p.durationMinutes) || 0), 0);

    return {
      name: String(hour).padStart(2, '0'),
      minutes,
      hours: parseFloat((minutes / 60).toFixed(1))
    };
  });

  const allScheduleSlots = getAllScheduleSlots();

  const getRangeBounds = () => {
    const end = parseDateString(formatDateString(today));

    if (analysisRange === 'custom') {
      const customStart = customStartDate ? parseDateString(customStartDate) : addDays(end, -6);
      const customEnd = customEndDate ? parseDateString(customEndDate) : end;

      if (customStart.getTime() > customEnd.getTime()) {
        return {
          start: customEnd,
          end: customStart
        };
      }

      return {
        start: customStart,
        end: customEnd
      };
    }

    const option = RANGE_OPTIONS.find(item => item.id === analysisRange);
    const days = option?.days || 7;
    return {
      start: addDays(end, -(days - 1)),
      end
    };
  };

  const selectedRange = getRangeBounds();
  const selectedStartStr = formatDateString(selectedRange.start);
  const selectedEndStr = formatDateString(selectedRange.end);
  const selectedRangeDays = getDaysBetween(selectedRange.start, selectedRange.end);
  const shouldGroupByWeek = selectedRangeDays > 31;
  const previousRange = {
    start: addDays(selectedRange.start, -selectedRangeDays),
    end: addDays(selectedRange.start, -1)
  };
  const previousStartStr = formatDateString(previousRange.start);
  const previousEndStr = formatDateString(previousRange.end);

  const isDateInSelectedRange = (dateStr: string) => dateStr >= selectedStartStr && dateStr <= selectedEndStr;
  const isDateInPreviousRange = (dateStr: string) => dateStr >= previousStartStr && dateStr <= previousEndStr;

  const formatGrowth = (current: number, previous: number) => {
    if (previous === 0) {
      return current > 0 ? '+100%' : '0%';
    }

    const growth = ((current - previous) / previous) * 100;
    return `${growth >= 0 ? '+' : ''}${growth.toFixed(1)}%`;
  };

  const getBucketLabel = (dateStr: string) => {
    const date = parseDateString(dateStr);
    if (!shouldGroupByWeek) {
      return dateStr.slice(5).replace('-', '.');
    }

    const mondayStr = getMondayDateStr(date);
    return `${mondayStr.slice(5).replace('-', '.')}周`;
  };

  const buildRangeBuckets = () => {
    const buckets: Array<{
      key: string;
      name: string;
      start: string;
      end: string;
    }> = [];

    if (!shouldGroupByWeek) {
      for (let cursor = parseDateString(selectedStartStr); formatDateString(cursor) <= selectedEndStr; cursor = addDays(cursor, 1)) {
        const dateStr = formatDateString(cursor);
        buckets.push({
          key: dateStr,
          name: dateStr.slice(5).replace('-', '.'),
          start: dateStr,
          end: dateStr
        });
      }
      return buckets;
    }

    const bucketMap = new Map<string, { key: string; name: string; start: string; end: string }>();
    for (let cursor = parseDateString(selectedStartStr); formatDateString(cursor) <= selectedEndStr; cursor = addDays(cursor, 1)) {
      const dateStr = formatDateString(cursor);
      const key = getMondayDateStr(cursor);
      const current = bucketMap.get(key);
      if (current) {
        current.end = dateStr;
      } else {
        bucketMap.set(key, {
          key,
          name: `${key.slice(5).replace('-', '.')}周`,
          start: dateStr,
          end: dateStr
        });
      }
    }

    return Array.from(bucketMap.values());
  };

  const rangeBuckets = buildRangeBuckets();
  const selectedRangeLabel = RANGE_OPTIONS.find(item => item.id === analysisRange)?.label || '最近 7 天';

  const selectedRangeSlots = allScheduleSlots.filter(slot => isDateInSelectedRange(slot.dateStr));
  const selectedCompletedEvents = selectedRangeSlots.filter(slot => slot.status === 'completed').length;
  const selectedPlannedEvents = selectedRangeSlots.filter(slot => slot.status === 'completed' || slot.status === 'pending').length;
  const selectedCompletionRate = selectedPlannedEvents > 0 ? Math.round((selectedCompletedEvents / selectedPlannedEvents) * 100) : 0;

  const eventTrendData = rangeBuckets.map(bucket => {
    const bucketSlots = selectedRangeSlots.filter(slot => {
      const key = shouldGroupByWeek ? getMondayDateStr(parseDateString(slot.dateStr)) : slot.dateStr;
      return key === bucket.key;
    });
    const completed = bucketSlots.filter(slot => slot.status === 'completed').length;
    const planned = bucketSlots.filter(slot => slot.status === 'completed' || slot.status === 'pending').length;

    return {
      name: bucket.name,
      achieved: completed,
      workload: planned,
      completionRate: planned > 0 ? Math.round((completed / planned) * 100) : 0
    };
  });

  const selectedPomodoros = (plannerData.pomodoros || []).filter(p => isDateInSelectedRange(getSessionDateString(p)));
  const rangePomodoroTrendData = rangeBuckets.map(bucket => {
    const bucketPomodoros = selectedPomodoros.filter(p => {
      const dateStr = getSessionDateString(p);
      const key = shouldGroupByWeek ? getMondayDateStr(parseDateString(dateStr)) : dateStr;
      return key === bucket.key;
    });
    const minutes = bucketPomodoros.reduce((sum, p) => sum + (Number(p.durationMinutes) || 0), 0);

    return {
      name: bucket.name,
      focusTime: parseFloat((minutes / 60).toFixed(1)),
      minutes
    };
  });

  const rangePomodoroTimeDistribution = Array.from({ length: 24 }, (_, hour) => {
    const minutes = selectedPomodoros
      .filter(p => getSessionHour(p) === hour)
      .reduce((sum, p) => sum + (Number(p.durationMinutes) || 0), 0);

    return {
      name: `${String(hour).padStart(2, '0')}时`,
      minutes,
      hours: parseFloat((minutes / 60).toFixed(1))
    };
  });

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

  // Weekly aggregate report
  const getWeeklyReportData = () => {
    const mondayStr = getMondayDateStr(today);
    const weekKey = `week-${mondayStr}`;
    const weekPlan = plannerData.weeklyPlans[weekKey];
    
    let totalCompleted = 0;
    let totalPending = 0;
    let totalCancelled = 0;

    if (weekPlan && weekPlan.slots) {
      Object.values(weekPlan.slots).forEach(slot => {
        if (slot && slot.text && slot.text.trim()) {
          if (slot.status === 'completed') totalCompleted++;
          else if (slot.status === 'pending') totalPending++;
          else if (slot.status === 'cancelled') totalCancelled++;
        }
      });
    }

    const totalSlots = totalCompleted + totalPending + totalCancelled;
    const rate = totalSlots > 0 ? Math.round((totalCompleted / totalSlots) * 100) : 0;

    return {
      completed: totalCompleted,
      pending: totalPending,
      cancelled: totalCancelled,
      total: totalSlots,
      rate: rate,
      weekMonday: mondayStr
    };
  };

  const weekReport = getWeeklyReportData();

  const selectedPomodoroCount = selectedPomodoros.length;
  const selectedPomodoroMinutes = selectedPomodoros.reduce((sum, p) => sum + (Number(p.durationMinutes) || 0), 0);
  const previousPomodoros = (plannerData.pomodoros || []).filter(p => isDateInPreviousRange(getSessionDateString(p)));
  const previousPomodoroCount = previousPomodoros.length;
  const previousPomodoroMinutes = previousPomodoros.reduce((sum, p) => sum + (Number(p.durationMinutes) || 0), 0);
  const pomodoroCountGrowth = formatGrowth(selectedPomodoroCount, previousPomodoroCount);
  const pomodoroMinutesGrowth = formatGrowth(selectedPomodoroMinutes, previousPomodoroMinutes);

  const weekStartStr = weekReport.weekMonday;
  const weekEndStr = formatDateString(addDays(parseDateString(weekStartStr), 6));
  const weekPomodoros = (plannerData.pomodoros || []).filter(p => {
    const dateStr = getSessionDateString(p);
    return dateStr >= weekStartStr && dateStr <= weekEndStr;
  });
  const weekPomodoroCount = weekPomodoros.length;
  const weekPomodoroMinutes = weekPomodoros.reduce((sum, p) => sum + (Number(p.durationMinutes) || 0), 0);
  const weekDailyFocusHours = parseFloat((weekPomodoroMinutes / 7 / 60).toFixed(1));
  const weekFocusByEvent = weekPomodoros.reduce<Record<string, number>>((acc, p) => {
    const name = p.eventName?.trim() || '未命名事件';
    acc[name] = (acc[name] || 0) + (Number(p.durationMinutes) || 0);
    return acc;
  }, {});
  const weekFocusPieData = Object.entries(weekFocusByEvent)
    .map(([name, minutes]) => ({
      name,
      value: minutes,
      hours: parseFloat((minutes / 60).toFixed(1)),
      percent: weekPomodoroMinutes > 0 ? Math.round((minutes / weekPomodoroMinutes) * 100) : 0
    }))
    .sort((a, b) => b.value - a.value);

  const formatMinutesDuration = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    if (hrs <= 0) return `${mins}分钟`;
    if (mins <= 0) return `${hrs}小时`;
    return `${hrs}小时${mins}分钟`;
  };

  const primaryKpi = activeSubTab === 'events'
    ? {
        label: '事件达成数',
        value: selectedCompletedEvents,
        unit: '个事件',
        metaLabel: '选定时间：',
        metaValue: selectedRangeLabel,
        positive: true
      }
    : activeSubTab === 'pomodoro'
      ? {
          label: '番茄收成数',
          value: selectedPomodoroCount,
          unit: '个番茄',
          metaLabel: '环比前周期：',
          metaValue: pomodoroCountGrowth,
          positive: !pomodoroCountGrowth.startsWith('-')
        }
    : {
        label: '昨日事件达成数',
        value: yesterdaySlotsCount,
        unit: '个事件',
        metaLabel: '相比前天：',
        metaValue: slotsDeltaText,
        positive: slotsDelta >= 0
      };

  const secondaryKpi = activeSubTab === 'events'
    ? {
        label: '计划工作量',
        value: selectedPlannedEvents,
        unit: '个事件',
        metaLabel: '完成率：',
        metaValue: `${selectedCompletionRate}%`,
        positive: selectedCompletionRate >= 60
      }
    : activeSubTab === 'pomodoro'
      ? {
          label: '番茄专注时长',
          value: (selectedPomodoroMinutes / 60).toFixed(1),
          unit: '小时 (h)',
          metaLabel: '环比前周期：',
          metaValue: pomodoroMinutesGrowth,
          positive: !pomodoroMinutesGrowth.startsWith('-')
        }
      : {
          label: '昨日番茄专注时长',
          value: (yesterdayPomoMinutes / 60).toFixed(1),
          unit: '小时 (h)',
          metaLabel: '相比前天：',
          metaValue: `${pomoDeltaMinutes >= 0 ? '+' : ''}${(pomoDeltaMinutes / 60).toFixed(1)}h`,
          positive: pomoDeltaMinutes >= 0
        };

  return (
    <div className="space-y-6" id="data-analysis-panel">
      
      {/* Top Header Selector - Standardizing visual styles from Image 4 */}
      <div className="bg-slate-900 text-white rounded-3xl p-1.5 shadow-md border border-slate-800">
        <div className="flex flex-wrap gap-1 md:flex-nowrap">
          {[
            { id: 'yesterday', label: '📊 昨日小结' },
            { id: 'events', label: '⚡ 事件统计' },
            { id: 'pomodoro', label: '🍅 番茄统计' },
            { id: 'weekly-report', label: '📅 本周周报' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as SubTabType)}
              className={`flex-1 py-3 px-4 text-xs font-bold rounded-2xl transition-all cursor-pointer text-center ${
                activeSubTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {(activeSubTab === 'events' || activeSubTab === 'pomodoro') && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
          <div className="flex items-center gap-2 bg-white border border-slate-100 rounded-2xl px-3 py-2 shadow-2xs w-fit">
            <Calendar className="w-4 h-4 text-slate-500" />
            <select
              value={analysisRange}
              onChange={(e) => setAnalysisRange(e.target.value as AnalysisRangePreset)}
              className="bg-transparent text-xs font-bold text-slate-700 outline-hidden cursor-pointer"
              title="选择统计时间范围"
            >
              {RANGE_OPTIONS.map(option => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </div>

          {analysisRange === 'custom' && (
            <div className="flex items-center gap-2 bg-white border border-slate-100 rounded-2xl px-3 py-2 shadow-2xs w-fit">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="text-xs font-bold text-slate-600 outline-hidden"
                title="自定义开始日期"
              />
              <span className="text-xs text-slate-300">至</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="text-xs font-bold text-slate-600 outline-hidden"
                title="自定义结束日期"
              />
            </div>
          )}
        </div>
      )}

      {/* KPI Stats Cards - Image 4 inspired row */}
      {activeSubTab !== 'weekly-report' && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="kpi-stat-cards">
        
        {/* Card 1: Completed Events Workload */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-2xs flex items-center justify-between">
          <div className="space-y-1 text-left">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{primaryKpi.label}</span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-sans font-black text-slate-800">{primaryKpi.value}</span>
              <span className="text-xs text-slate-400 font-medium">{primaryKpi.unit}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 font-medium">{primaryKpi.metaLabel}</span>
              <span className={`font-mono font-bold ${primaryKpi.positive ? 'text-emerald-500' : 'text-rose-500'}`}>
                {primaryKpi.metaValue}
              </span>
            </div>
          </div>
          <div className="p-4 bg-indigo-50 text-indigo-600 rounded-2xl">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Focused duration */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-2xs flex items-center justify-between">
          <div className="space-y-1 text-left">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{secondaryKpi.label}</span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-sans font-black text-slate-800">
                {secondaryKpi.value}
              </span>
              <span className="text-xs text-slate-400 font-medium">{secondaryKpi.unit}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 font-medium">{secondaryKpi.metaLabel}</span>
              <span className={`font-mono font-bold ${secondaryKpi.positive ? 'text-emerald-500' : 'text-rose-500'}`}>
                {secondaryKpi.metaValue}
              </span>
            </div>
          </div>
          <div className="p-4 bg-teal-50 text-teal-600 rounded-2xl">
            <Clock className="w-6 h-6" />
          </div>
        </div>

      </div>
      )}

      {/* Conditional Sub-View Rendering */}
      
      {/* 1. YESTERDAY SUMMARY VIEW */}
      {activeSubTab === 'yesterday' && (
        <div className="space-y-6 animate-in fade-in duration-200">

          {/* Area Line Chart: Last 8 Days Schedule Events Trend (Image 4 layout) */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-50 pb-3">
              <div className="text-left">
                <h3 className="text-xs font-bold text-slate-800">事件达成数趋势</h3>
                <p className="text-[10px] text-slate-400 font-medium">展示最近8天每日事件达成数变化</p>
              </div>
              <span className="text-[10px] bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold px-2 py-0.5 rounded-md">
                实时计算
              </span>
            </div>

            {/* Recharts Area Chart */}
            <div className="h-64 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis 
                    dataKey="name" 
                    tickLine={false} 
                    axisLine={false}
                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} 
                  />
                  <YAxis 
                    tickLine={false} 
                    axisLine={false}
                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} 
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      borderRadius: '16px', 
                      border: 'none', 
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: 'bold',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
                    }} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="volume" 
                    stroke="#6366f1" 
                    strokeWidth={2.5}
                    fillOpacity={1} 
                    fill="url(#colorVolume)" 
                    name="事件达成数"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                <div className="text-left">
                  <h3 className="text-xs font-bold text-slate-800">番茄专注时长</h3>
                  <p className="text-[10px] text-slate-400 font-medium">展示最近8天每日番茄专注时长趋势</p>
                </div>
                <span className="text-[10px] bg-teal-50 border border-teal-100 text-teal-600 font-bold px-2 py-0.5 rounded-md">
                  小时
                </span>
              </div>

              <div className="h-64 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        borderRadius: '16px',
                        border: 'none',
                        color: '#fff',
                        fontSize: '11px',
                        fontWeight: 'bold'
                      }}
                    />
                    <Bar dataKey="focusTime" name="专注时长 (小时)" fill="#14b8a6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                <div className="text-left">
                  <h3 className="text-xs font-bold text-slate-800">昨日番茄专注时间分布</h3>
                  <p className="text-[10px] text-slate-400 font-medium">按小时统计昨日番茄专注分钟数</p>
                </div>
                <span className="text-[10px] bg-cyan-50 border border-cyan-100 text-cyan-600 font-bold px-2 py-0.5 rounded-md">
                  24h
                </span>
              </div>

              <div className="h-64 w-full pt-2">
                {yesterdayPomodoroHourlyData.some(item => item.minutes > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={yesterdayPomodoroHourlyData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis
                        dataKey="name"
                        tickLine={false}
                        axisLine={false}
                        interval={2}
                        tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          borderRadius: '16px',
                          border: 'none',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: 'bold'
                        }}
                      />
                      <Bar dataKey="minutes" name="专注分钟" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                    昨日暂无番茄专注记录
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      )}

      {/* 2. EVENTS STATISTICS VIEW */}
      {activeSubTab === 'events' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-100 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                <div className="text-left">
                  <h3 className="text-xs font-bold text-slate-800">事件达成数和计划工作量趋势</h3>
                  <p className="text-[10px] text-slate-400 font-medium">计划工作量仅统计已完成和未完成事件，不包含已取消事件</p>
                </div>
                <span className="text-[10px] bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold px-2 py-0.5 rounded-md">
                  {selectedRangeLabel}
                </span>
              </div>

              <div className="h-72 w-full pt-2">
                {eventTrendData.some(item => item.achieved > 0 || item.workload > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eventTrendData} margin={{ top: 10, right: 16, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis
                        dataKey="name"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          borderRadius: '16px',
                          border: 'none',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: 'bold'
                        }}
                      />
                      <Legend 
                        verticalAlign="top"
                        height={28}
                        iconType="circle"
                        formatter={(value) => <span className="text-xs font-sans text-slate-500 font-bold">{value}</span>}
                      />
                      <Bar
                        dataKey="achieved"
                        name="事件达成数"
                        fill="#2563eb"
                        radius={[8, 8, 0, 0]}
                      />
                      <Bar
                        dataKey="workload"
                        name="计划工作量"
                        fill="#14b8a6"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                    选定时间暂无计划事件
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                <div className="text-left">
                  <h3 className="text-xs font-bold text-slate-800">事件完成率趋势</h3>
                  <p className="text-[10px] text-slate-400 font-medium">事件完成率 = 事件达成数 / 计划工作量</p>
                </div>
                <span className="text-[10px] bg-blue-50 border border-blue-100 text-blue-600 font-bold px-2 py-0.5 rounded-md">
                  %
                </span>
              </div>

              <div className="h-72 w-full pt-2">
                {eventTrendData.some(item => item.workload > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={eventTrendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis
                        dataKey="name"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          borderRadius: '16px',
                          border: 'none',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: 'bold'
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="completionRate"
                        name="事件完成率 (%)"
                        stroke="#2563eb"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                    选定时间暂无计划工作量
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* 3. POMODORO CONCENTRATION STATISTICS VIEW */}
      {activeSubTab === 'pomodoro' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* Pomodoro trend over time */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-50 pb-3">
              <div className="text-left">
                <h3 className="text-xs font-bold text-slate-800">专注时长趋势</h3>
                <p className="text-[10px] text-slate-400 font-medium">展示选定时间范围内的番茄专注时长变化</p>
              </div>
              <span className="text-[10px] bg-teal-50 border border-teal-100 text-teal-600 font-bold px-2 py-0.5 rounded-md">
                {selectedRangeLabel}
              </span>
            </div>

            <div className="h-64 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={rangePomodoroTrendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorFocus" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.02}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis 
                    dataKey="name" 
                    tickLine={false} 
                    axisLine={false}
                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} 
                  />
                  <YAxis 
                    tickLine={false} 
                    axisLine={false}
                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} 
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      borderRadius: '16px', 
                      border: 'none', 
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: 'bold'
                    }} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="focusTime" 
                    stroke="#14b8a6" 
                    strokeWidth={2.5}
                    fillOpacity={1} 
                    fill="url(#colorFocus)" 
                    name="专注时长 (小时)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-50 pb-3">
              <div className="text-left">
                <h3 className="text-xs font-bold text-slate-800">番茄专注时间分布</h3>
                <p className="text-[10px] text-slate-400 font-medium">统计选定时间内番茄记录在一天不同时段的投入分布</p>
              </div>
              <span className="text-[10px] bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold px-2 py-0.5 rounded-md">
                时段
              </span>
            </div>

            <div className="h-64 w-full pt-2">
              {rangePomodoroTimeDistribution.some(item => item.minutes > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rangePomodoroTimeDistribution} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                      interval={1}
                      tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        borderRadius: '16px',
                        border: 'none',
                        color: '#fff',
                        fontSize: '11px',
                        fontWeight: 'bold'
                      }}
                    />
                    <Bar dataKey="hours" name="专注时长 (小时)" fill="#6366f1" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                  暂无番茄专注记录
                </div>
              )}
            </div>
          </div>

        </div>
      )}

      {/* 4. WEEKLY REPORT SUMMARY VIEW */}
      {activeSubTab === 'weekly-report' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-2xs space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-50 pb-3 gap-2 text-left">
              <div>
                <h3 className="text-xs font-bold text-slate-800">本周自律执行报告</h3>
                <p className="text-[10px] text-slate-400 font-medium">统计对齐于周一日期：{weekReport.weekMonday} 至今的全部事件状态</p>
              </div>
              <span className="text-xs bg-indigo-50 border border-indigo-100 text-indigo-600 font-black px-3.5 py-1 rounded-full w-fit">
                本周事件完成率: {weekReport.rate}%
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="p-4 bg-slate-50/80 rounded-2xl text-center space-y-1">
                <span className="text-[10.5px] text-slate-400 font-bold block">本周事件总数</span>
                <span className="text-2xl font-mono font-black text-slate-700">{weekReport.total}</span>
              </div>
              <div className="p-4 bg-emerald-50/50 rounded-2xl text-center space-y-1">
                <span className="text-[10.5px] text-emerald-600/80 font-bold block">事件达成数</span>
                <span className="text-2xl font-mono font-black text-emerald-600">{weekReport.completed}</span>
              </div>
              <div className="p-4 bg-amber-50/50 rounded-2xl text-center space-y-1">
                <span className="text-[10.5px] text-amber-600/80 font-bold block">待执行事件</span>
                <span className="text-2xl font-mono font-black text-amber-600">{weekReport.pending}</span>
              </div>
              <div className="p-4 bg-teal-50/50 rounded-2xl text-center space-y-1">
                <span className="text-[10.5px] text-teal-600/80 font-bold block">本周番茄收成数</span>
                <span className="text-2xl font-mono font-black text-teal-600">{weekPomodoroCount}</span>
              </div>
              <div className="p-4 bg-indigo-50/50 rounded-2xl text-center space-y-1">
                <span className="text-[10.5px] text-indigo-600/80 font-bold block">本周番茄专注时长</span>
                <span className="text-2xl font-mono font-black text-indigo-600">{(weekPomodoroMinutes / 60).toFixed(1)}h</span>
              </div>
            </div>

            {/* Graphical simple horizontal progress bar */}
            <div className="space-y-1 text-left">
              <div className="flex justify-between text-[11px] font-bold text-slate-500">
                <span>本周事件完成率</span>
                <span>{weekReport.rate}%</span>
              </div>
              <div className="w-full bg-slate-100 h-3.5 rounded-full overflow-hidden">
                <div 
                  className="bg-indigo-600 h-full transition-all duration-500 rounded-full"
                  style={{ width: `${weekReport.rate}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400 leading-normal pt-1 font-medium">
                自律需要日积月累。事件完成率大于 80% 代表极高效率，50%-80% 代表状态平稳，若低于 50% 可能是规划过于紧凑，建议在下周适当给自己的计划事件减负留白。
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-6 border-t border-slate-50 pt-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-cyan-50/50 rounded-2xl text-center space-y-1">
                  <span className="text-[10.5px] text-cyan-600/80 font-bold block">日均番茄专注时长</span>
                  <span className="text-2xl font-mono font-black text-cyan-600">{weekDailyFocusHours}h</span>
                </div>
                <div className="p-4 bg-fuchsia-50/50 rounded-2xl text-center space-y-1">
                  <span className="text-[10.5px] text-fuchsia-600/80 font-bold block">最专注事件</span>
                  <span className="text-sm font-black text-fuchsia-600 line-clamp-2">
                    {weekFocusPieData[0]?.name || '暂无'}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50/50 rounded-2xl p-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="text-left">
                    <h4 className="text-xs font-bold text-slate-800">本周番茄专注占比</h4>
                    <p className="text-[10px] text-slate-400 font-medium">按关联事件统计番茄专注时长</p>
                  </div>
                  <span className="text-[10px] bg-white border border-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded-md">
                    总计 {formatMinutesDuration(weekPomodoroMinutes)}
                  </span>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-[0.95fr_1.05fr] gap-4 pt-4">
                  <div className="h-64">
                    {weekFocusPieData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={weekFocusPieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={84}
                            paddingAngle={3}
                            dataKey="value"
                            nameKey="name"
                          >
                            {weekFocusPieData.map((entry, index) => (
                              <Cell key={`week-focus-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value: number) => [formatMinutesDuration(Number(value)), '番茄专注时长']}
                            contentStyle={{
                              backgroundColor: '#1e293b',
                              borderRadius: '16px',
                              border: 'none',
                              color: '#fff',
                              fontSize: '11px',
                              fontWeight: 'bold'
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                        本周暂无番茄专注记录
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {weekFocusPieData.length > 0 ? (
                      weekFocusPieData.map((item, index) => (
                        <div key={item.name} className="flex items-center justify-between gap-3 rounded-xl bg-white/80 border border-slate-100 px-3 py-2">
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-700 truncate">{item.name}</div>
                              <div className="text-[10px] font-medium text-slate-400">{formatMinutesDuration(item.value)}</div>
                            </div>
                          </div>
                          <span className="text-xs font-black text-slate-500">{item.percent}%</span>
                        </div>
                      ))
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                        完成番茄后将生成事件专注占比
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
