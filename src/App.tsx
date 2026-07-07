/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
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
  BarChart2
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AppPlannerData, AnnualGoals, MonthPlan, WeeklySchedule, PomodoroSession } from './types';
import { getMonday, formatDate, getDefaultHabits } from './utils';

// Import subcomponents
import AnnualPlan from './components/AnnualPlan';
import MonthlyPlan from './components/MonthlyPlan';
import WeeklyPlan from './components/WeeklyPlan';
import PomodoroTimer from './components/PomodoroTimer';
import DataAnalysis from './components/DataAnalysis';
import ConfirmModal from './components/ConfirmModal';

// Keys for LocalStorage backup
const LOCAL_STORAGE_KEY = 'integration_planner_app_data_v1';
const AUTH_TOKEN_KEY = 'integration_planner_auth_token_v1';

// Initial Mock Seed Data matching screenshots exactly
const getInitialSeedData = (): AppPlannerData => {
  const pivotYear = 2026;
  const pivotMonth = 3;
  const pivotMondayDateStr = '2026-03-02';

  const annualGoals: AnnualGoals = {
    1: '1月：固化日常自律习惯，完成行测一轮系统核心课',
    2: '2月：针对行测弱项模块（资料分析+数量关系）进行专项巩固',
    3: '3月突破行测真题段，申论大作文及题干归纳精讲精练',
    4: '4月：全真模拟整卷演练，申论和行测深度模考，冲刺湖北省考',
    5: '5月：回顾并精细剖析高频错题本，查漏补缺，保持高敏感状态',
    6: '6月：制定年中复盘与调整，确定下半年度冲刺策略',
    7: '7月：集中攻防申论时政材料与重点模块突围',
    8: '8月：启动全真纸质卷限时练习，加强体能与自律保障',
    9: '9月：国考全面启动，进入首轮疯狂刷题与巩固周期',
    10: '10月：针对性提纯解题方法与蒙题技巧，突击强项争取满分',
    11: '11月：参加国考全套演练，冲刺过高分段',
    12: '12月：冲刺阶段大复盘，沉着面对面试及笔试洗礼'
  };

  const defaultHabits = getDefaultHabits();

  const marchPlan: MonthPlan = {
    year: 2026,
    month: 3,
    habits: defaultHabits,
    checks: {},
    summary: ''
  };

  const marchWeeklySchedule: WeeklySchedule = {
    goals: [
      { id: 'wt-1', text: '湖北省考行测真题卷*5套', completed: true },
      { id: 'wt-2', text: '判断复盘-错题回顾+知识点背写', completed: true },
      { id: 'wt-3', text: '申论素材背诵（各类话题范文一篇）', completed: true },
      { id: 'wt-4', text: '申论刷题-饮冰对策小题+湖北省考真题卷*4套', completed: false }
    ],
    slots: {
      'day-0-slot-1': { text: '起床+早餐', status: 'completed' },
      'day-0-slot-2': { text: '背申论素材民生', status: 'completed' },
      'day-0-slot-3': { text: '判断错题复盘 (逻辑+分析)', status: 'completed' },
      'day-0-slot-4': { text: '判断错题复盘 (类比)', status: 'completed' },
      'day-0-slot-5': { text: '超格早自习刷题1', status: 'completed' },
      'day-0-slot-6': { text: '2020年湖北申论县级卷', status: 'completed' },
      'day-0-slot-7': { text: '申论复盘', status: 'completed' },
      'day-0-slot-8': { text: '申论复盘', status: 'completed' },
      'day-0-slot-9': { text: '大作文写作学习与积累', status: 'completed' },

      'day-1-slot-1': { text: '起床+早餐', status: 'completed' },
      'day-1-slot-2': { text: '背申论素材民生', status: 'completed' },
      'day-1-slot-3': { text: '2018湖北省考行测真题', status: 'completed' },
      'day-1-slot-4': { text: '行测真题复盘', status: 'completed' },
      'day-1-slot-5': { text: '超格早自习刷题2', status: 'completed' },
      'day-1-slot-6': { text: '饮冰对策题1', status: 'completed' },
      'day-1-slot-7': { text: '饮冰对策题1', status: 'completed' },
      'day-1-slot-8': { text: '饮冰对策题2', status: 'completed' },
      'day-1-slot-9': { text: '行测真题复盘', status: 'completed' },

      'day-2-slot-1': { text: '起床+早餐', status: 'completed' },
      'day-2-slot-2': { text: '背申论素材经济-新质生产力', status: 'completed' },
      'day-2-slot-3': { text: '2019湖北省考行测真题', status: 'completed' },
      'day-2-slot-4': { text: '行测真题复盘', status: 'completed' },
      'day-2-slot-5': { text: '超格早自习刷题3', status: 'completed' },
      'day-2-slot-6': { text: '2021年湖北申论县级卷', status: 'completed' },
      'day-2-slot-7': { text: '申论复盘', status: 'completed' },
      'day-2-slot-8': { text: '申论复盘', status: 'completed' },
      'day-2-slot-9': { text: '申论复盘订正', status: 'completed' },

      'day-3-slot-1': { text: '起床+早餐', status: 'completed' },
      'day-3-slot-2': { text: '背申论素材经济-区域协调发展', status: 'completed' },
      'day-3-slot-3': { text: '2020湖北省考行测真题', status: 'completed' },
      'day-3-slot-4': { text: '行测真题复盘', status: 'completed' },
      'day-3-slot-5': { text: '超格早自习刷题4', status: 'completed' },
      'day-3-slot-6': { text: '饮冰对策题2', status: 'completed' },
      'day-3-slot-7': { text: '行测真题复盘', status: 'completed' },
      'day-3-slot-8': { text: '大作文写作学习与训练', status: 'completed' },
      'day-3-slot-9': { text: '行测真题研读', status: 'completed' },

      'day-4-slot-1': { text: '起床+早餐', status: 'completed' },
      'day-4-slot-2': { text: '背申论素材开头结尾模板', status: 'completed' },
      'day-4-slot-3': { text: '2021湖北省考行测真题', status: 'completed' },
      'day-4-slot-4': { text: '行测真题复盘', status: 'completed' },
      'day-4-slot-5': { text: '超格早自习刷题5', status: 'completed' },
      'day-4-slot-6': { text: '2022年湖北申论市县卷', status: 'completed' },
      'day-4-slot-7': { text: '大作文写作学习与训练', status: 'completed' },
      'day-4-slot-8': { text: '大作文写作学习与训练', status: 'completed' },
      'day-4-slot-9': { text: '判断知识点背写', status: 'completed' },

      'day-5-slot-1': { text: '起床+早餐', status: 'completed' },
      'day-5-slot-2': { text: '背申论素材文化', status: 'completed' },
      'day-5-slot-3': { text: '2022湖北省考行测真题', status: 'completed' },
      'day-5-slot-4': { text: '行测真题复盘', status: 'completed' },
      'day-5-slot-5': { text: '超格早自习套卷1', status: 'completed' },
      'day-5-slot-6': { text: '大作文写作学习与研讨', status: 'completed' },
      'day-5-slot-7': { text: '大作文写作学习与研讨', status: 'completed' },
      'day-5-slot-8': { text: '大作文精写演练', status: 'completed' },
      'day-5-slot-9': { text: '行测真题复盘与订正', status: 'completed' },

      'day-6-slot-1': { text: '起床+早餐', status: 'completed' },
      'day-6-slot-2': { text: '通勤', status: 'pending' },
      'day-6-slot-3': { text: '粉笔线下模考行测', status: 'completed' },
      'day-6-slot-4': { text: '吃饭', status: 'pending' },
      'day-6-slot-5': { text: '午休', status: 'pending' },
      'day-6-slot-6': { text: '粉笔线下模考申论', status: 'completed' },
      'day-6-slot-7': { text: '通勤', status: 'pending' },
      'day-6-slot-8': { text: '行测模考复盘', status: 'completed' },
      'day-6-slot-9': { text: '超格早自习套卷2', status: 'completed' }
    }
  };

  return {
    annualGoals,
    monthlyPlans: {
      [`month-${pivotYear}-${pivotMonth}`]: marchPlan
    },
    weeklyPlans: {
      [`week-${pivotMondayDateStr}`]: marchWeeklySchedule
    },
    currentYear: pivotYear,
    currentMonth: pivotMonth,
    selectedWeekStartDate: pivotMondayDateStr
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
  const [plannerData, setPlannerData] = useState<AppPlannerData>(getInitialSeedData);
  const [activeTab, setActiveTab] = useState<'annual' | 'monthly' | 'weekly' | 'pomodoro' | 'analysis'>('annual');
  const [showNotification, setShowNotification] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Pomodoro preset trigger states
  const [pomoPresetEvent, setPomoPresetEvent] = useState<string | undefined>(undefined);
  const [pomoAutoStart, setPomoAutoStart] = useState<boolean>(false);

  const handleStartPomoFromHabit = (habitName: string) => {
    setPomoPresetEvent(habitName);
    setPomoAutoStart(true);
    setActiveTab('pomodoro');
    triggerToast(`🍅 已加载并启动自律习惯“${habitName}”的专属番茄钟！`);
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
          setPlannerData(data);
          setSyncStatus('synced');
        } else {
          // Fresh user - save the default seed data immediately to server
          const seed = getInitialSeedData();
          setPlannerData(seed);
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
  const savePlannerDataToServer = async (data: AppPlannerData, activeToken: string) => {
    try {
      setSyncStatus('saving');
      const response = await fetch('/api/planner', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${activeToken}`
        },
        body: JSON.stringify(data)
      });

      if (response.ok) {
        setSyncStatus('synced');
        // Keep a local copy in local storage as well for backup
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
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
  const triggerSave = (updatedData: AppPlannerData) => {
    setPlannerData(updatedData);
    if (token) {
      savePlannerDataToServer(updatedData, token);
    } else {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updatedData));
    }
  };

  // Auth actions
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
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

      if (authView === 'login') {
        localStorage.setItem(AUTH_TOKEN_KEY, resData.token);
        setToken(resData.token);
        setUser(resData.user);
        triggerToast('登录成功！欢迎回来！');
        // Fetch fresh data for logged in user
        await fetchPlannerData(resData.token);
      } else if (authView === 'register') {
        triggerToast('注册成功！请使用刚注册的账号进行登录。');
        setAuthView('login');
        setAuthPassword('');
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

  // 1. Annual Goals updater (Option B: Syncs with monthly core goals directly)
  const handleUpdateAnnualGoal = (month: number, text: string) => {
    const updated = {
      ...plannerData,
      annualGoals: {
        ...plannerData.annualGoals,
        [month]: text
      }
    };
    triggerSave(updated);
  };

  // Jump from Annual selection to Monthly selection
  const handleNavigateToMonth = (monthNum: number) => {
    const updated = {
      ...plannerData,
      currentMonth: monthNum
    };
    triggerSave(updated);
    setActiveTab('monthly');
  };

  // 2. Fetch or initialize Month Plan
  const getActiveMonthPlan = (): MonthPlan => {
    const key = `month-${plannerData.currentYear}-${plannerData.currentMonth}`;
    const plan = plannerData.monthlyPlans[key];
    if (plan) return plan;

    // Build standard empty layout
    return {
      year: plannerData.currentYear,
      month: plannerData.currentMonth,
      habits: getDefaultHabits(),
      checks: {},
      summary: ''
    };
  };

  const handleUpdateActiveMonthPlan = (updatedPlan: Partial<MonthPlan>) => {
    const key = `month-${plannerData.currentYear}-${plannerData.currentMonth}`;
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

  const handleUpdateMonthSummary = (summary: string) => {
    handleUpdateActiveMonthPlan({ summary });
  };

  // Month navigation changer
  const handleChangeMonth = (year: number, month: number) => {
    const updated = {
      ...plannerData,
      currentYear: year,
      currentMonth: month
    };
    triggerSave(updated);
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
  const handleAddPomodoro = (eventName: string, durationMinutes: number) => {
    const newSession: PomodoroSession = {
      id: `pomo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      eventName,
      durationMinutes,
      completedAt: new Date().toISOString()
    };

    const updatedPomodoros = [...(plannerData.pomodoros || []), newSession];
    const updated = {
      ...plannerData,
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
    triggerSave(fresh);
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
          triggerSave(parsed);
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
  const currentMonthGoal = plannerData.annualGoals[plannerData.currentMonth] || '';
  const activeWeeklyPlan = getActiveWeeklyPlan();

  // Show beautiful loading screen while verifying session
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white antialiased">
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
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 antialiased selection:bg-indigo-500 selection:text-white relative overflow-hidden">
        
        {/* Abstract beautiful backdrop lights */}
        <div className="absolute w-[500px] h-[500px] bg-indigo-600/10 blur-[120px] rounded-full -top-40 -left-20 pointer-events-none" />
        <div className="absolute w-[500px] h-[500px] bg-emerald-600/5 blur-[120px] rounded-full -bottom-40 -right-20 pointer-events-none" />

        <div className="w-full max-w-md relative z-10" id="auth-card-container">
          
          {/* Header branding */}
          <div className="text-center mb-8 flex flex-col items-center">
            <div className="p-3.5 bg-indigo-600 rounded-2xl shadow-xl shadow-indigo-600/20 mb-4 animate-pulse">
              <Clock className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-sans font-black tracking-tight text-white">一体化日程自律管理</h1>
            <p className="text-xs text-slate-400 mt-2 max-w-xs">
              欢迎访问一体化自律平台。请登录您的备考账号，以多端同步及安全保存您的年、月、周自律大计划。
            </p>
          </div>

          {/* Form Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
            
            {/* View switcher Tabs */}
            <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1.5 rounded-2xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthView('login');
                  setAuthError(null);
                  setAuthPassword('');
                  setAuthNewPassword('');
                }}
                className={`flex-1 py-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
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
                className={`flex-1 py-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                  authView === 'register'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/10'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                新建账号
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthView('change-password');
                  setAuthError(null);
                  setAuthPassword('');
                  setAuthNewPassword('');
                }}
                className={`flex-1 py-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                  authView === 'change-password'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/10'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                修改密码
              </button>
            </div>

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
                    className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-xl pl-10 pr-4 py-3 outline-hidden focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition-all font-sans"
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
                    placeholder={authView === 'change-password' ? '请输入当前旧密码' : '请输入安全密码'}
                    required
                    className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-xl pl-10 pr-4 py-3 outline-hidden focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition-all font-sans"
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
                      placeholder="请输入新密码"
                      required
                      minLength={4}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-xl pl-10 pr-4 py-3 outline-hidden focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition-all font-sans"
                    />
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs shadow-lg shadow-indigo-600/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-6"
              >
                {authSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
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
            </form>
          </div>

          {/* Prompt footer */}
          <p className="text-center text-[11px] text-slate-500 mt-6 font-mono">
            Secure Backend Connection • Verified SHA512 encryption
          </p>
        </div>
      </div>
    );
  }

  // LOGGED IN DASHBOARD VIEW
  return (
    <div className="min-h-screen bg-slate-50/70 pb-16 antialiased selection:bg-indigo-500 selection:text-white">
      
      {/* Dynamic Toast and notifications */}
      {showNotification && (
        <div className="fixed top-5 left-1/2 transform -translate-x-1/2 z-50 bg-slate-900 border border-slate-800 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-medium animate-fade-in">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>{showNotification}</span>
        </div>
      )}

      {/* Main Beautiful Header Navigation bar */}
      <header className="bg-slate-900 text-white relative shadow-lg" id="app-nav-header">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          
          {/* Logo Brand / Human Labels */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 rounded-xl" id="app-logo">
              <Clock className="w-6 h-6 text-white" strokeWidth={2} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-sans font-bold tracking-tight">一体化日程自律管理</h1>
                
                {/* Database Connection indicator */}
                {dbStatus && (
                  <button
                    onClick={() => setShowDbHelp(true)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-all font-bold ${
                      dbStatus.dbType === 'supabase'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-800/80 hover:bg-emerald-900/60'
                        : 'bg-amber-950 text-amber-300 border-amber-800/80 hover:bg-amber-900/60'
                    }`}
                    title="点击查看 Supabase 数据库连接配置说明"
                  >
                    <Database className="w-3 h-3" />
                    <span>{dbStatus.dbType === 'supabase' ? 'Supabase 已连通' : '本地 JSON 库'}</span>
                  </button>
                )}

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
        <div className="max-w-7xl mx-auto px-4 md:px-8 bg-slate-900" id="tabs-navigation-container">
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
                <span>一、年目标</span>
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
                <span>二、月自律打卡表</span>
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
                <span>三、周时间子计划</span>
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
                <span>四、番茄时间钟</span>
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
                <span>五、数据分析</span>
                {activeTab === 'analysis' && <div className="w-1.5 h-1.5 bg-sky-500 rounded-full animate-pulse" />}
              </div>
            </button>

          </div>
        </div>
      </header>

      {/* Main Sub-Body Content Grid Panel */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 mt-8">
        {activeTab === 'annual' && (
          <AnnualPlan
            annualGoals={plannerData.annualGoals}
            onChangeGoal={handleUpdateAnnualGoal}
            onNavigateToMonth={handleNavigateToMonth}
            year={plannerData.currentYear}
          />
        )}

        {activeTab === 'monthly' && (
          <MonthlyPlan
            monthPlan={activeMonthPlan}
            annualGoal={currentMonthGoal}
            onUpdateHabits={handleUpdateActiveMonthHabits}
            onToggleCheck={handleToggleMonthCheck}
            onUpdateSummary={handleUpdateMonthSummary}
            onChangeMonth={handleChangeMonth}
            year={plannerData.currentYear}
          />
        )}

        {activeTab === 'weekly' && (
          <WeeklyPlan
            weeklySchedule={activeWeeklyPlan}
            onUpdateSchedule={handleUpdateActiveWeeklySchedule}
            selectedWeekStartDate={plannerData.selectedWeekStartDate}
            onNavigateWeek={handleNavigateWeekSelection}
            onSelectDate={handleSelectArbitraryDate}
            monthPlans={plannerData.monthlyPlans}
            onToggleHabitCheck={handleToggleHabitCheckFromWeek}
          />
        )}

        {activeTab === 'pomodoro' && (
          <PomodoroTimer
            weeklySchedule={activeWeeklyPlan}
            pomodoros={plannerData.pomodoros || []}
            onAddPomodoro={handleAddPomodoro}
            onSwitchTab={setActiveTab}
            presetEventName={pomoPresetEvent}
            autoStart={pomoAutoStart}
            onClearPreset={() => {
              setPomoPresetEvent(undefined);
              setPomoAutoStart(false);
            }}
          />
        )}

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
                    在 Supabase 进入 <span className="text-slate-200">Project Settings {"->"} API</span>，获取您的 <span className="text-indigo-300">Project URL</span> 和 <span className="text-indigo-300">Anon Key</span>。
                  </li>
                  <li>
                    在 Google AI Studio 顶部的 <span className="text-slate-200">Settings</span> (或 Secrets 变量配置) 中配置以下两个环境变量，或在项目根目录 `.env` 中添加：
                    <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 mt-2 font-mono text-[10px] space-y-1 text-indigo-300 select-all">
                      <p>SUPABASE_URL = "您的 Supabase URL"</p>
                      <p>SUPABASE_ANON_KEY = "您的 Supabase Anon Key"</p>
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
