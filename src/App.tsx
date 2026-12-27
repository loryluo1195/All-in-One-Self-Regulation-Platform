/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { FocusAlarm } from './focusAlarm';
import { 
  Target, 
  Layers, 
  CalendarDays, 
  Download, 
  Upload, 
  Trash2, 
  Sparkles, 
  Clock, 
  LogIn, 
  LogOut, 
  User, 
  Lock, 
  RefreshCw, 
  Cloud, 
  CloudOff, 
  ShieldAlert,
  Database,
  Copy,
  Check,
  Timer,
  BarChart2,
  ChevronLeft
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AppPlannerData, MonthPlan, PomodoroSession, PomodoroTimerCommand, PomodoroTimerSnapshot, WeeklySchedule } from './types';
import { getMonday, formatDate, getDefaultHabits, getAnnualGoalsByYear, getLocalMonth, LEGACY_ANNUAL_YEAR } from './utils';

// Import subcomponents
import AnnualPlan from './components/AnnualPlan';
import MonthlyPlan from './components/MonthlyPlan';
import WeeklyPlan from './components/WeeklyPlan';
import PomodoroTimer from './components/PomodoroTimer';
import DataAnalysis from './components/DataAnalysis';
import ConfirmModal from './components/ConfirmModal';
import loginIllustration from '../参考图/登录页装饰插图.jpg';

// Keys for LocalStorage backup
const LOCAL_STORAGE_KEY = 'integration_planner_app_data_v1';
const AUTH_TOKEN_KEY = 'integration_planner_auth_token_v1';
const APP_SHELL_CLASS = 'w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10';
const PASSWORD_REQUIREMENT = '密码至少 8 位，且必须包含大写字母、小写字母和数字。';

const isPasswordValid = (password: string) => (
  password.length >= 8 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password)
);

const getCurrentWeekStartDate = () => formatDate(getMonday(new Date()));

// Initial empty planner data for new users and data reset.
const getInitialSeedData = (): AppPlannerData => {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;
  const selectedWeekStartDate = formatDate(getMonday(today));

  return {
    annualGoals: {},
    monthlyPlans: {
      [`month-${currentYear}-${currentMonth}`]: {
        year: currentYear,
        month: currentMonth,
        habits: getDefaultHabits(),
        checks: {},
        summary: ''
      }
    },
    weeklyPlans: {
      [`week-${selectedWeekStartDate}`]: {
        slots: {},
        goals: []
      }
    },
    currentYear,
    currentMonth,
    selectedWeekStartDate,
    pomodoros: []
  };
};

export default function App() {
  // Auth state
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(AUTH_TOKEN_KEY));
  const [user, setUser] = useState<{ id: string; username: string } | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Auth screen state ('login' | 'register' | 'change-password')
  const [authView, setAuthView] = useState<'login' | 'register' | 'change-password'>('login');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authNewPassword, setAuthNewPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // App state
  const [plannerData, renderPlanner] = useState<AppPlannerData>(getInitialSeedData);
  const latestPlanner = useRef(plannerData);
  const setPlannerData = (data: AppPlannerData) => {
    latestPlanner.current = data;
    renderPlanner(data);
  };
  const [alarm] = useState(() => new FocusAlarm());
  // Serialize full saves and manual appends, including a countdown ending mid-request.
  const writes = useRef(Promise.resolve());
  const enqueue = (write: () => Promise<void>) => {
    const result = writes.current.then(write);
    writes.current = result.catch(() => {});
    return result;
  };
  const [annualYear, setAnnualYear] = useState(() => getLocalMonth().year);
  const [monthlyView, setMonthlyView] = useState(() => getLocalMonth());
  const [activeTab, setActiveTab] = useState<'annual' | 'monthly' | 'weekly' | 'pomodoro' | 'analysis'>('annual');
  const [showNotification, setShowNotification] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Pomodoro preset trigger states
  const [pomoPresetEvent, setPomoPresetEvent] = useState<string | undefined>(undefined);
  const [pomoAutoStart, setPomoAutoStart] = useState<boolean>(false);
  const [pomoPresetMinutes, setPomoPresetMinutes] = useState(25);
  const [pomoTimerSnapshot, setPomoTimerSnapshot] = useState<PomodoroTimerSnapshot>({
    eventName: '',
    presetMinutes: 25,
    timeLeftSeconds: 25 * 60,
    isActive: false,
    isPaused: false
  });
  const [pomoTimerCommand, setPomoTimerCommand] = useState<{ id: number; action: PomodoroTimerCommand } | undefined>();

  const handleStartPomoFromHabit = (habitName: string) => {
    alarm.prepare();
    setPomoPresetEvent(habitName);
    setPomoAutoStart(true);
    triggerToast(`🍅 已加载并启动自律习惯“${habitName}”的专属番茄钟！`);
  };

  const handlePomodoroCommand = (action: PomodoroTimerCommand) => {
    if (action !== 'reset') alarm.prepare();
    setPomoTimerCommand(previous => ({
      id: (previous?.id || 0) + 1,
      action
    }));
  };

  // Sync state
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'error' | 'offline'>('synced');

  // DB configuration status state
  const [dbStatus, setDbStatus] = useState<{
    isConfigured: boolean;
    dbType: 'supabase' | 'local-file';
    supabaseUrl: string | null;
    error: string | null;
    setupSql: string;
  } | null>(null);
  const [showDbHelp, setShowDbHelp] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Fetch DB Connection status
  const fetchDbStatus = async () => {
    try {
      const response = await fetch('/api/db-status');
      if (response.ok) {
        const data = await response.json();
        setDbStatus(data);
      }
    } catch (err) {
      console.error('Failed to fetch DB status:', err);
    }
  };

  useEffect(() => {
    fetchDbStatus();
  }, []);

  const triggerToast = (msg: string) => {
    setShowNotification(msg);
    setTimeout(() => {
      setShowNotification(null);
    }, 3000);
  };

  // 1. Authenticate user on boot
  useEffect(() => {
    const verifySession = async () => {
      if (!token) {
        setIsAuthLoading(false);
        return;
      }

      try {
        const response = await fetch('/api/auth/me', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (response.ok) {
          const userData = await response.json();
          setUser(userData);
          // Now fetch their planner data
          await fetchPlannerData(token);
        } else {
          // Token expired or invalid
          handleLogoutLocal();
        }
      } catch (err) {
        console.error('Session verify failed:', err);
        setSyncStatus('offline');
      } finally {
        setIsAuthLoading(false);
      }
    };

    verifySession();
  }, [token]);

  // Fetch planner data from backend
  const fetchPlannerData = async (activeToken: string) => {
    try {
      const response = await fetch('/api/planner', {
        headers: {
          'Authorization': `Bearer ${activeToken}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        // If data is empty or default message
        if (data && data.annualGoals) {
          setPlannerData({
            ...data,
            selectedWeekStartDate: getCurrentWeekStartDate()
          });
          setSyncStatus('synced');
        } else {
          // Fresh user - save the default seed data immediately to server
          const seed = getInitialSeedData();
          setPlannerData(seed);
          setActiveTab('annual');
          await savePlannerDataToServer(seed, activeToken);
        }
      }
    } catch (err) {
      console.error('Failed to fetch planner data from server:', err);
      // Fallback to local storage if network is offline
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (stored) {
        try {
          setPlannerData(JSON.parse(stored));
        } catch (_) {}
      }
      setSyncStatus('offline');
    }
  };

  // Save planner data to backend
  const mergeSessions = (records: PomodoroSession[]) => {
    const current = latestPlanner.current;
    const sessions = current.pomodoros ?? [];
    const ids = new Set(sessions.map(s => s?.id));
    const additions = records.filter(m => !ids.has(m.id));
    if (additions.length) setPlannerData({ ...current, pomodoros: [...sessions, ...additions] });
    try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(latestPlanner.current)); } catch { /* server saved */ }
  };
  const savePlannerDataToServer = async (data: AppPlannerData, activeToken: string, preserve = false) => {
    try {
      setSyncStatus('saving');
      const response = await fetch('/api/planner', {
        method: 'POST',
        headers: {
          ...(preserve ? { 'X-Preserve-Pomodoros': '1' } : {}),
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${activeToken}`
        },
        body: JSON.stringify(data)
      });

      if (response.ok) {
        setSyncStatus('synced');
        const { missing } = await response.json();
        if (localStorage.getItem(AUTH_TOKEN_KEY) === activeToken && latestPlanner.current === data) {
          mergeSessions(missing ?? []);
        }
      } else {
        setSyncStatus('error');
      }
    } catch (err) {
      console.error('Failed to save planner data:', err);
      setSyncStatus('offline');
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
    }
  };

  // Sync state triggers server save
  const triggerSave = (updatedData: AppPlannerData, replace = false) => {
    setPlannerData(updatedData);
    if (token) {
      enqueue(async () => {
        if (localStorage.getItem(AUTH_TOKEN_KEY) === token) {
          await savePlannerDataToServer(updatedData, token, !replace);
        }
      });
    } else {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updatedData));
    }
  };

  // Auth actions
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const passwordToValidate = authView === 'register'
      ? authPassword
      : authView === 'change-password'
        ? authNewPassword
        : null;
    if (passwordToValidate !== null && !isPasswordValid(passwordToValidate)) {
      setAuthError(PASSWORD_REQUIREMENT);
      return;
    }

    setAuthSubmitting(true);

    const endpoint = authView === 'login'
      ? '/api/auth/login'
      : authView === 'register'
        ? '/api/auth/register'
        : '/api/auth/change-password';

    try {
      const payload = authView === 'change-password'
        ? {
            username: authUsername,
            currentPassword: authPassword,
            newPassword: authNewPassword
          }
        : {
            username: authUsername,
            password: authPassword
          };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const resData = await response.json();

      if (!response.ok) {
        throw new Error(resData.error || '请求失败，请稍后重试');
      }

      if (authView === 'login' || authView === 'register') {
        if (!resData.token || !resData.user) {
          throw new Error('认证响应不完整，请稍后重试');
        }

        localStorage.setItem(AUTH_TOKEN_KEY, resData.token);
        const today = getLocalMonth();
        setMonthlyView(today);
        setAnnualYear(today.year);
        setToken(resData.token);
        setUser(resData.user);
        if (authView === 'register') {
          setActiveTab('annual');
          triggerToast('注册成功！已为你自动登录。');
        } else {
          triggerToast('登录成功！欢迎回来！');
        }
        // Fetch fresh data for logged in user
        await fetchPlannerData(resData.token);
      } else {
        triggerToast('密码修改成功，请使用新密码重新登录。');
        setAuthView('login');
        setAuthPassword('');
        setAuthNewPassword('');
      }
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogoutLocal = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
    setUser(null);
    setPlannerData(getInitialSeedData());
    const today = getLocalMonth();
    setMonthlyView(today);
    setAnnualYear(today.year);
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
      } catch (_) {}
    }
    handleLogoutLocal();
    triggerToast('已安全退出登录');
  };

  const annualGoalsByYear = getAnnualGoalsByYear(plannerData);

  const handleUpdateAnnualGoal = (month: number, text: string) => {
    const goals = { ...annualGoalsByYear[annualYear], [month]: text };
    triggerSave({
      ...plannerData,
      annualGoals: annualYear === LEGACY_ANNUAL_YEAR ? goals : plannerData.annualGoals,
      annualGoalsByYear: { ...annualGoalsByYear, [annualYear]: goals }
    });
  };

  const handleNavigateToMonth = (year: number, month: number) => {
    setMonthlyView({ year, month });
    setActiveTab('monthly');
  };

  // 2. Fetch or initialize Month Plan
  const getActiveMonthPlan = (): MonthPlan => {
    const key = `month-${monthlyView.year}-${monthlyView.month}`;
    const plan = plannerData.monthlyPlans[key];
    if (plan) return plan;

    // Build standard empty layout
    return {
      ...monthlyView,
      habits: getDefaultHabits(),
      checks: {},
      summary: ''
    };
  };

  const handleUpdateActiveMonthPlan = (updatedPlan: Partial<MonthPlan>) => {
    const key = `month-${monthlyView.year}-${monthlyView.month}`;
    const base = getActiveMonthPlan();
    
    const updated = {
      ...plannerData,
      monthlyPlans: {
        ...plannerData.monthlyPlans,
        [key]: {
          ...base,
          ...updatedPlan
        } as MonthPlan
      }
    };
    triggerSave(updated);
  };

  // Habits updating
  const handleUpdateActiveMonthHabits = (habits: any[]) => {
    handleUpdateActiveMonthPlan({ habits });
    triggerToast('月度打卡习惯项更新成功！');
  };

  // Toggling checks internally
  const handleToggleMonthCheck = (habitId: string, dayNum: number) => {
    const currentPlan = getActiveMonthPlan();
    const checkKey = `${habitId}-day-${dayNum}`;
    const isChecked = !!currentPlan.checks[checkKey];

    const updatedChecks = {
      ...currentPlan.checks,
      [checkKey]: !isChecked
    };

    handleUpdateActiveMonthPlan({ checks: updatedChecks });
  };

  const handleResetMonthChecks = () => {
    handleUpdateActiveMonthPlan({ checks: {} });
  };

  const handleUpdateMonthSummary = (summary: string) => {
    handleUpdateActiveMonthPlan({ summary });
  };

  // Month navigation changer
  const handleChangeMonth = (year: number, month: number) => {
    setMonthlyView({ year, month });
  };

  // 3. Weekly Schedule Fetch or Initiation
  const getActiveWeeklyPlan = (): WeeklySchedule => {
    const key = `week-${plannerData.selectedWeekStartDate}`;
    const plan = plannerData.weeklyPlans[key];
    if (plan) return plan;

    return {
      slots: {},
      goals: []
    };
  };

  const handleUpdateActiveWeeklySchedule = (updatedSchedule: WeeklySchedule) => {
    const key = `week-${plannerData.selectedWeekStartDate}`;
    const updated = {
      ...plannerData,
      weeklyPlans: {
        ...plannerData.weeklyPlans,
        [key]: updatedSchedule
      }
    };
    triggerSave(updated);
  };

  const handleCopyCurrentWeekToNextWeek = () => {
    const sourceSchedule = getActiveWeeklyPlan();
    const currentDate = new Date(plannerData.selectedWeekStartDate + 'T12:00:00');
    currentDate.setDate(currentDate.getDate() + 7);
    const nextWeekStartDate = formatDate(getMonday(currentDate));
    const nextWeekKey = `week-${nextWeekStartDate}`;
    const existingNextWeek = plannerData.weeklyPlans[nextWeekKey];
    const hasExistingNextWeekContent = !!existingNextWeek && (
      (existingNextWeek.goals || []).length > 0 ||
      !!existingNextWeek.timeSlots ||
      (Object.values(existingNextWeek.slots || {}) as Array<WeeklySchedule['slots'][string]>).some(cell => {
        const text = (cell?.text || '').trim();
        return !!text || cell?.status === 'completed' || cell?.status === 'cancelled';
      })
    );

    if (
      hasExistingNextWeekContent &&
      !window.confirm('下一周已有计划内容，是否覆盖为当前周模板？')
    ) {
      return;
    }

    const copiedSlots: WeeklySchedule['slots'] = {};
    Object.entries(sourceSchedule.slots || {}).forEach(([key, cell]) => {
      copiedSlots[key] = {
        text: cell.text,
        status: 'pending'
      };
    });

    const copiedSchedule: WeeklySchedule = {
      slots: copiedSlots,
      goals: (sourceSchedule.goals || []).map(goal => ({
        ...goal,
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        completed: false
      }))
    };

    if (sourceSchedule.timeSlots) {
      copiedSchedule.timeSlots = sourceSchedule.timeSlots.map(slot => ({ ...slot }));
    }

    const updated = {
      ...plannerData,
      weeklyPlans: {
        ...plannerData.weeklyPlans,
        [nextWeekKey]: copiedSchedule
      }
    };
    triggerSave(updated);
    triggerToast(`已将本周计划复制到下一周：${nextWeekStartDate}`);
  };

  // Week navigation calculator
  const handleNavigateWeekSelection = (daysOffset: number) => {
    const currentDate = new Date(plannerData.selectedWeekStartDate + 'T12:00:00'); // avoid timezone shifts
    currentDate.setDate(currentDate.getDate() + daysOffset);
    const monday = getMonday(currentDate);
    const dateStr = formatDate(monday);

    const updated = {
      ...plannerData,
      selectedWeekStartDate: dateStr
    };
    triggerSave(updated);
  };

  // Picker date snaps to nearest Monday
  const handleSelectArbitraryDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T12:00:00');
    const monday = getMonday(d);
    const mondayStr = formatDate(monday);

    const updated = {
      ...plannerData,
      selectedWeekStartDate: mondayStr
    };
    triggerSave(updated);
    triggerToast(`周计划表已对齐到当周周一：${mondayStr}`);
  };

  // Option A Habit check synchronizer inside week cards
  const handleToggleHabitCheckFromWeek = (monthKey: string, habitId: string, dayNum: number) => {
    const mPlan = plannerData.monthlyPlans[monthKey] || {
      year: parseInt(monthKey.split('-')[1]),
      month: parseInt(monthKey.split('-')[2]),
      habits: getDefaultHabits(),
      checks: {},
      summary: ''
    };

    const key = `${habitId}-day-${dayNum}`;
    const isChecked = !!mPlan.checks[key];

    const updatedChecks = {
      ...mPlan.checks,
      [key]: !isChecked
    };

    const updated = {
      ...plannerData,
      monthlyPlans: {
        ...plannerData.monthlyPlans,
        [monthKey]: {
          ...mPlan,
          checks: updatedChecks
        }
      }
    };
    triggerSave(updated);
    triggerToast(`习惯打卡状态已即时同步至月度图表！`);
  };

  // Add a completed pomodoro session log
  const handleManual = (session: PomodoroSession) => enqueue(async () => {
    if (!token || localStorage.getItem(AUTH_TOKEN_KEY) !== token) throw new Error('请重新登录');
    const response = await fetch('/api/planner', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...session, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      signal: AbortSignal.timeout(15000)
    });
    const result = await response.json();
    if (localStorage.getItem(AUTH_TOKEN_KEY) !== token) return;
    if (Array.isArray(result.manual)) {
      mergeSessions(result.manual);
    }
    if (!response.ok || !result.manual?.some((m: PomodoroSession) => m.id === session.id)) {
      throw new Error(result.error || '未确认保存，请重试');
    }
    triggerToast(`已补录 1 个番茄钟（${session.durationMinutes}分钟）`);
  });

  const handleAddPomodoro = (eventName: string, durationMinutes: number, endedAt: number) => {
    const newSession: PomodoroSession = {
      id: `pomo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      eventName,
      durationMinutes,
      completedAt: new Date(endedAt).toISOString()
    };

    const updatedPomodoros = [...(latestPlanner.current.pomodoros || []), newSession];
    const updated = {
      ...latestPlanner.current,
      pomodoros: updatedPomodoros
    };

    triggerSave(updated);
    triggerToast(`恭喜！成功攻克一个番茄钟（${durationMinutes}分钟）并同步云端数据分析！`);
  };

  // 4. Reset & Backup utilities
  const handleResetAllData = () => {
    setShowResetConfirm(true);
  };

  const executeResetAllData = () => {
    const fresh = getInitialSeedData();
    triggerSave(fresh, true);
    setAnnualYear(fresh.currentYear);
    setMonthlyView({ year: fresh.currentYear, month: fresh.currentMonth });
    setActiveTab('weekly');
    triggerToast('所有日程数据已全部恢复至默认模板状态！');
  };

  // Exports data of planner as json download
  const handleExportJSON = () => {
    try {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(plannerData, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute('download', `一体化自律计划表backup-${formatDate(new Date())}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      triggerToast('计划表数据备份成功！');
    } catch (e) {
      alert('备份导出失败');
    }
  };

  // Imports backing json file
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    const files = e.target.files;
    if (!files || files.length === 0) return;

    fileReader.onload = (event) => {
      try {
        const resultStr = event.target?.result as string;
        const parsed = JSON.parse(resultStr);

        if (parsed.annualGoals && parsed.monthlyPlans && parsed.weeklyPlans) {
          triggerSave(parsed, true);
          triggerToast('备份配置已成功还原导入并覆盖本地存储！');
        } else {
          alert('导入文件格式有误，请确认是用本网站导出的备份。');
        }
      } catch (err) {
        alert('解析JSON失败，请检查文件格式是否完好。');
      }
    };
    fileReader.readAsText(files[0]);
  };

  const activeMonthPlan = getActiveMonthPlan();
  const currentMonthGoal = annualGoalsByYear[monthlyView.year]?.[monthlyView.month] || '';
  const activeWeeklyPlan = getActiveWeeklyPlan();

  // Show beautiful loading screen while verifying session
  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-white antialiased auth-loading-screen">
        <div className="flex flex-col items-center gap-4">
          <div className="p-4 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-500/20 animate-spin">
            <RefreshCw className="w-8 h-8 text-white" />
          </div>
          <p className="text-sm font-sans tracking-wider text-slate-400 font-medium">正在连接安全后端数据库...</p>
        </div>
      </div>
    );
  }

  // If user is not logged in, show the Auth Page (Login & Register website style!)
  if (!user) {
    return (
      <div className="min-h-screen antialiased selection:bg-orange-500 selection:text-white" id="auth-page">
        <div className="min-h-screen w-full flex items-stretch">
          <div className="grid w-full grid-cols-1 lg:grid-cols-2 items-stretch">
            <section className="text-white text-center space-y-8" id="auth-visual-panel">
              <div className="space-y-3 max-w-xl mx-auto">
                <img
                  src={loginIllustration}
                  alt="书本、绿植与热饮组成的自律学习场景"
                  className="w-full object-cover"
                  id="auth-visual-image"
                />
                <h1 className="text-4xl font-sans font-black tracking-tight leading-tight">
                  自律即自由
                </h1>
                <p className="text-sm text-amber-100/90 font-semibold tracking-wide">
                  一站式目标与日程管理平台
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl">
                <div className="border border-white/10 bg-white/[0.03] rounded-2xl p-4">
                  <p className="text-2xl font-black text-white">年</p>
                  <p className="text-[11px] text-slate-500 font-bold mt-1">目标拆解</p>
                </div>
                <div className="border border-white/10 bg-white/[0.03] rounded-2xl p-4">
                  <p className="text-2xl font-black text-white">月</p>
                  <p className="text-[11px] text-slate-500 font-bold mt-1">习惯打卡</p>
                </div>
                <div className="border border-white/10 bg-white/[0.03] rounded-2xl p-4">
                  <p className="text-2xl font-black text-white">周</p>
                  <p className="text-[11px] text-slate-500 font-bold mt-1">日程执行</p>
                </div>
                <div className="border border-white/10 bg-white/[0.03] rounded-2xl p-4">
                  <p className="text-2xl font-black text-white">番茄</p>
                  <p className="text-[11px] text-slate-500 font-bold mt-1">专注复盘</p>
                </div>
              </div>
              <p className="text-xs text-amber-300/80 italic tracking-wider">每一次坚持，都在靠近目标</p>
            </section>

            <div className="w-full" id="auth-form-panel">
              <div className="w-full max-w-md" id="auth-card-container">
                <div className="auth-brand-badge">
                  <span className="auth-brand-icon"><Clock className="w-5 h-5" /></span>
                  <span>自律管理</span>
                  <em>V2.0</em>
                </div>
                <div className="mb-6 text-left">
                  <h2 className="text-2xl font-sans font-black tracking-tight text-slate-800">
                    {authView === 'change-password' ? '修改账号密码' : '欢迎回来，行动派'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-2">
                    {authView === 'change-password'
                      ? '验证旧密码后设置新的登录密码。'
                      : '登录你的专属自律空间，继续向目标前进。'}
                  </p>
                </div>

              {/* Form Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-7 lg:p-8 shadow-2xl relative overflow-hidden">
                
                {/* View switcher Tabs */}
                {authView !== 'change-password' ? (
                  <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1.5 rounded-2xl mb-7">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthView('login');
                        setAuthError(null);
                        setAuthPassword('');
                        setAuthNewPassword('');
                      }}
                      className={`flex-1 py-3 text-sm font-semibold rounded-xl transition-all cursor-pointer ${
                        authView === 'login'
                          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/10'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      用户登录
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthView('register');
                        setAuthError(null);
                        setAuthPassword('');
                        setAuthNewPassword('');
                      }}
                      className={`flex-1 py-3 text-sm font-semibold rounded-xl transition-all cursor-pointer ${
                        authView === 'register'
                          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/10'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      新建账号
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthView('login');
                      setAuthError(null);
                      setAuthPassword('');
                      setAuthNewPassword('');
                    }}
                    className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    返回用户登录
                  </button>
                )}

                {/* Error banner */}
                {authError && (
                  <div className="mb-5 bg-rose-500/10 border border-rose-500/20 text-rose-300 p-3.5 rounded-2xl text-xs flex items-start gap-2.5 animate-in fade-in slide-in-from-top-1 duration-150">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  {/* Username Input */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">登录用户名</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={authUsername}
                        onChange={(e) => setAuthUsername(e.target.value)}
                        placeholder="请输入用户名"
                        required
                        className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-sm rounded-xl pl-10 pr-4 py-3.5 outline-hidden focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition-all font-sans"
                      />
                    </div>
                  </div>

                  {/* Password Input */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">
                      {authView === 'change-password' ? '当前旧密码' : '安全登录密码'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder={authView === 'change-password' ? '请输入当前旧密码' : '至少 8 位，含大小写字母和数字'}
                        required
                        className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-sm rounded-xl pl-10 pr-4 py-3.5 outline-hidden focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition-all font-sans"
                      />
                    </div>
                  </div>

                  {authView === 'change-password' && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">新的登录密码</label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          value={authNewPassword}
                          onChange={(e) => setAuthNewPassword(e.target.value)}
                          placeholder="至少 8 位，含大小写字母和数字"
                          required
                          minLength={8}
                          className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-sm rounded-xl pl-10 pr-4 py-3.5 outline-hidden focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition-all font-sans"
                        />
                      </div>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-sm shadow-lg shadow-indigo-600/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-6"
                  >
                    {authSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>正在进行身份认证...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        <span>
                          {authView === 'login'
                            ? '立即安全登录'
                            : authView === 'register'
                              ? '创建新账号并加入'
                              : '确认修改密码'}
                        </span>
                      </>
                    )}
                  </button>

                  {authView === 'login' && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthView('change-password');
                          setAuthError(null);
                          setAuthPassword('');
                          setAuthNewPassword('');
                        }}
                        className="text-xs font-bold text-slate-500 hover:text-indigo-300 transition-colors cursor-pointer"
                      >
                        修改密码
                      </button>
                    </div>
                  )}
                </form>
              </div>

              {/* Prompt footer */}
                <p className="text-center text-[11px] text-slate-400 mt-6">
                  数据加密 · 云端同步 · 隐私安全
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LOGGED IN DASHBOARD VIEW
  return (
    <div className="min-h-screen pb-16 antialiased selection:bg-orange-500 selection:text-white" id="dashboard-shell">
      
      {/* Dynamic Toast and notifications */}
      {showNotification && (
        <div className="fixed top-5 left-1/2 transform -translate-x-1/2 z-50 bg-slate-900 border border-slate-800 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-medium animate-fade-in">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>{showNotification}</span>
        </div>
      )}

      {/* Main Beautiful Header Navigation bar */}
      <header className="bg-slate-900 text-white relative shadow-lg" id="app-nav-header">
        <div className={`${APP_SHELL_CLASS} py-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between`}>
          
          {/* Logo Brand / Human Labels */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 rounded-xl" id="app-logo">
              <Clock className="w-6 h-6 text-white" strokeWidth={2} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-sans font-bold tracking-tight">自律管理</h1>
                
                {/* Real-time Cloud Synced indicator */}
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700/50">
                  {syncStatus === 'synced' && (
                    <>
                      <Cloud className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400 font-bold">云端已同步</span>
                    </>
                  )}
                  {syncStatus === 'saving' && (
                    <>
                      <RefreshCw className="w-3 h-3 text-indigo-400 animate-spin" />
                      <span className="text-indigo-400">同步至数据库...</span>
                    </>
                  )}
                  {syncStatus === 'offline' && (
                    <>
                      <CloudOff className="w-3 h-3 text-amber-400" />
                      <span className="text-amber-400">离线保存中</span>
                    </>
                  )}
                  {syncStatus === 'error' && (
                    <>
                      <ShieldAlert className="w-3 h-3 text-rose-400 animate-pulse" />
                      <span className="text-rose-400">同步失败</span>
                    </>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-400 font-normal mt-0.5">
                当前登录用户：<span className="text-indigo-300 font-semibold">{user.username}</span> 的专属云端自律规划空间
              </p>
            </div>
          </div>

          {/* Actions & Session controls */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Download Backup */}
            <button
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-750 border border-slate-700/60 font-medium px-3.5 py-2 rounded-xl transition-all cursor-pointer text-slate-200"
              title="导出当前所有备份数据"
              id="export-data"
            >
              <Download className="w-3.5 h-3.5 text-indigo-400" />
              <span>导出备份</span>
            </button>

            {/* Upload Backup */}
            <label
              className="inline-flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-750 border border-slate-700/60 font-medium px-3.5 py-2 rounded-xl transition-all cursor-pointer text-slate-200"
              title="导入本地备份JSON文件"
              id="import-container"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>导入备份</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImportJSON}
                className="hidden"
                id="import-file"
              />
            </label>

            {/* Clear Database Reset */}
            <button
              onClick={handleResetAllData}
              className="inline-flex items-center gap-1.5 text-xs bg-slate-800/60 hover:bg-rose-950/40 border border-rose-950/30 hover:border-rose-900/40 text-rose-300 font-medium px-3.5 py-2 rounded-xl transition-all cursor-pointer"
              title="恢复初始数据"
              id="reset-db"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>清空并重置模板</span>
            </button>

            {/* Logout button */}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs bg-indigo-950/50 hover:bg-indigo-900 border border-indigo-900 text-indigo-200 hover:text-white font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer shadow-md"
              title="安全退出当前账号"
              id="btn-logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>退出登录</span>
            </button>
          </div>
        </div>

        {/* Tab Row Design */}
        <div className={`${APP_SHELL_CLASS} bg-slate-900`} id="tabs-navigation-container">
          <div className="flex border-t border-slate-800/80 gap-1 pt-1 overflow-x-auto">
            
            {/* tab 1: Annual */}
            <button
              onClick={() => setActiveTab('annual')}
              className={`py-3 px-5 text-sm font-medium border-b-2 font-sans transition-all cursor-pointer rounded-t-lg shrink-0 ${
                activeTab === 'annual'
                  ? 'border-rose-500 text-white bg-rose-500/10'
                  : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
              id="tab-btn-annual"
            >
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4" />
                <span>年目标</span>
                {activeTab === 'annual' && <div className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse" />}
              </div>
            </button>

            {/* tab 2: Monthly */}
            <button
              onClick={() => setActiveTab('monthly')}
              className={`py-3 px-5 text-sm font-medium border-b-2 font-sans transition-all cursor-pointer rounded-t-lg shrink-0 ${
                activeTab === 'monthly'
                  ? 'border-emerald-500 text-white bg-emerald-500/10'
                  : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
              id="tab-btn-monthly"
            >
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4" />
                <span>月打卡</span>
                {activeTab === 'monthly' && <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />}
              </div>
            </button>

            {/* tab 3: Weekly */}
            <button
              onClick={() => setActiveTab('weekly')}
              className={`py-3 px-5 text-sm font-medium border-b-2 font-sans transition-all cursor-pointer rounded-t-lg shrink-0 ${
                activeTab === 'weekly'
                  ? 'border-indigo-500 text-white bg-indigo-500/10'
                  : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
              id="tab-btn-weekly"
            >
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4" />
                <span>周计划</span>
                {activeTab === 'weekly' && <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />}
              </div>
            </button>

            {/* tab 4: Pomodoro */}
            <button
              onClick={() => setActiveTab('pomodoro')}
              className={`py-3 px-5 text-sm font-medium border-b-2 font-sans transition-all cursor-pointer rounded-t-lg shrink-0 ${
                activeTab === 'pomodoro'
                  ? 'border-teal-500 text-white bg-teal-500/10'
                  : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
              id="tab-btn-pomodoro"
            >
              <div className="flex items-center gap-2">
                <Timer className="w-4 h-4 animate-spin-slow" />
                <span>番茄钟</span>
                {activeTab === 'pomodoro' && <div className="w-1.5 h-1.5 bg-teal-500 rounded-full animate-pulse" />}
              </div>
            </button>

            {/* tab 5: Analysis */}
            <button
              onClick={() => setActiveTab('analysis')}
              className={`py-3 px-5 text-sm font-medium border-b-2 font-sans transition-all cursor-pointer rounded-t-lg shrink-0 ${
                activeTab === 'analysis'
                  ? 'border-sky-500 text-white bg-sky-500/10'
                  : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
              id="tab-btn-analysis"
            >
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4" />
                <span>数据分析</span>
                {activeTab === 'analysis' && <div className="w-1.5 h-1.5 bg-sky-500 rounded-full animate-pulse" />}
              </div>
            </button>

          </div>
        </div>
      </header>

      {/* Main Sub-Body Content Grid Panel */}
      <main className={`${APP_SHELL_CLASS} mt-8`} id="app-main-content">
        {activeTab === 'annual' && (
          <React.Fragment key={annualYear}>
            <AnnualPlan
              annualGoalsByYear={annualGoalsByYear}
              onChangeGoal={handleUpdateAnnualGoal}
              onNavigateToMonth={handleNavigateToMonth}
              year={annualYear}
              onChangeYear={setAnnualYear}
            />
          </React.Fragment>
        )}

        {activeTab === 'monthly' && (
          <React.Fragment key={`${monthlyView.year}-${monthlyView.month}`}>
            <MonthlyPlan
              monthPlan={activeMonthPlan}
              annualGoal={currentMonthGoal}
              onUpdateHabits={handleUpdateActiveMonthHabits}
              onToggleCheck={handleToggleMonthCheck}
              onResetChecks={handleResetMonthChecks}
              onUpdateSummary={handleUpdateMonthSummary}
              onChangeMonth={handleChangeMonth}
              year={monthlyView.year}
              availableYears={[
                ...Object.keys(annualGoalsByYear).map(Number),
                ...Object.values<MonthPlan>(plannerData.monthlyPlans).map(plan => plan.year)
              ]}
            />
          </React.Fragment>
        )}

        <div className={activeTab === 'weekly' ? 'block' : 'hidden'} aria-hidden={activeTab !== 'weekly'}>
          <WeeklyPlan
            weeklySchedule={activeWeeklyPlan}
            onUpdateSchedule={handleUpdateActiveWeeklySchedule}
            selectedWeekStartDate={plannerData.selectedWeekStartDate}
            onNavigateWeek={handleNavigateWeekSelection}
            onSelectDate={handleSelectArbitraryDate}
            onCopyToNextWeek={handleCopyCurrentWeekToNextWeek}
            onStartPomodoroTask={handleStartPomoFromHabit}
            pomodoros={plannerData.pomodoros}
            pomodoroTimer={pomoTimerSnapshot}
            onPomodoroCommand={handlePomodoroCommand}
            monthPlans={plannerData.monthlyPlans}
            onToggleHabitCheck={handleToggleHabitCheckFromWeek}
          />
        </div>

        <div className={activeTab === 'pomodoro' ? 'block' : 'hidden'} aria-hidden={activeTab !== 'pomodoro'}>
          <PomodoroTimer
            weeklyPlans={plannerData.weeklyPlans}
            alarm={alarm}
            onManual={handleManual}
            pomodoros={plannerData.pomodoros || []}
            onAddPomodoro={handleAddPomodoro}
            onSwitchTab={setActiveTab}
            presetEventName={pomoPresetEvent}
            autoStart={pomoAutoStart}
            requestedPresetMinutes={pomoPresetMinutes}
            timerCommand={pomoTimerCommand}
            onTimerStateChange={setPomoTimerSnapshot}
            onPresetChange={setPomoPresetMinutes}
            onClearPreset={() => {
              setPomoPresetEvent(undefined);
              setPomoAutoStart(false);
            }}
          />
        </div>

        {activeTab === 'analysis' && (
          <DataAnalysis
            plannerData={plannerData}
          />
        )}
      </main>

      {/* Global Reset Confirm Modal */}
      <ConfirmModal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={executeResetAllData}
        title="确认重置所有数据？"
        message="警告：此操作将永久抹除所有年度目标、月份计划、每周细化内容以及所有的每日打卡格子状态，并重新加载空白复习备考框架。此操作不可恢复，您确认继续吗？"
        confirmText="确认彻底重置"
        cancelText="取消"
        variant="danger"
      />

      {/* Supabase Database Connection & Setup Guide Modal */}
      {showDbHelp && dbStatus && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-600/10 text-emerald-400 rounded-xl">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Supabase 数据库配置中心</h3>
                  <p className="text-[11px] text-slate-400">管理并连接您的自备 PostgreSQL 云端数据库</p>
                </div>
              </div>
              <button
                onClick={() => setShowDbHelp(false)}
                className="text-slate-400 hover:text-white text-xs px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 transition-all cursor-pointer"
              >
                关闭
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-slate-300 text-xs leading-relaxed">
              
              {/* Current Status Banner */}
              <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
                dbStatus.dbType === 'supabase'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/5 border-amber-500/15 text-amber-300'
              }`}>
                <Database className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    当前状态：{dbStatus.dbType === 'supabase' ? '🎉 Supabase 已连通并接管' : '⚙️ 本地 JSON 备用库正在运行'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {dbStatus.dbType === 'supabase'
                      ? `已连通至 Supabase。当前加密连接：${dbStatus.supabaseUrl}`
                      : '未检测到有效的环境变量凭证。网站已自动切换为内置 JSON 文件数据库，数据在本地容器内进行持久化，可正常登录与打卡。'}
                  </p>
                </div>
              </div>

              {/* Step-by-step connection guide */}
              <div className="space-y-3">
                <h4 className="font-bold text-white text-xs border-l-2 border-indigo-500 pl-2">如何连接您专属的 Supabase 数据库？</h4>
                <ol className="list-decimal list-inside space-y-2 text-slate-400 pl-1">
                  <li>
                    访问 <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline inline-flex items-center gap-0.5">Supabase 官网</a> 注册并创建一个新项目。
                  </li>
                  <li>
                    在 Supabase 左侧导航进入 <span className="text-slate-200">SQL Editor</span>，点击 <span className="text-slate-200">New Query</span>。
                  </li>
                  <li>
                    复制下方的 SQL 建表代码，粘贴到编辑器中并点击右下角 <span className="text-slate-200 font-bold">Run</span> 运行。
                  </li>
                  <li>
                    在 Supabase 进入 <span className="text-slate-200">Project Settings {"->"} API</span>，获取您的 <span className="text-indigo-300">Project URL</span> 和 <span className="text-indigo-300">service_role key</span>。
                  </li>
                  <li>
                    在部署平台的 <span className="text-slate-200">Environment Variables</span> 中配置以下两个环境变量，或在项目根目录 `.env.local` 中添加：
                    <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 mt-2 font-mono text-[10px] space-y-1 text-indigo-300 select-all">
                      <p>SUPABASE_URL = "您的 Supabase URL"</p>
                      <p>SUPABASE_SERVICE_ROLE_KEY = "您的 Supabase service_role key"</p>
                    </div>
                  </li>
                </ol>
              </div>

              {/* SQL Schema Copy Area */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-white text-xs">Supabase 初始化建表 SQL 语句</h4>
                  <button
                    onClick={() => {
                      if (dbStatus?.setupSql) {
                        navigator.clipboard.writeText(dbStatus.setupSql);
                        setCopiedSql(true);
                        setTimeout(() => setCopiedSql(false), 2000);
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[10px] px-2.5 py-1 bg-slate-800 hover:bg-slate-750 hover:text-white rounded-lg transition-all cursor-pointer text-slate-300"
                  >
                    {copiedSql ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400">已复制 SQL</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>复制 SQL 代码</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="relative">
                  <pre className="bg-slate-950 border border-slate-800 text-slate-300 rounded-2xl p-4 font-mono text-[10px] overflow-x-auto max-h-48 whitespace-pre-wrap select-all">
                    {dbStatus.setupSql}
                  </pre>
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end gap-2">
              <button
                onClick={() => setShowDbHelp(false)}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs shadow-lg shadow-indigo-600/10 cursor-pointer transition-all"
              >
                我知道了，已完成建表
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
