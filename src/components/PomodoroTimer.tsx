import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  HelpCircle, 
  Volume2, 
  VolumeX,
  Compass, 
  CheckCircle2, 
  ChevronRight,
  TrendingUp,
  Award,
  Zap
} from 'lucide-react';
import { PomodoroSession, PomodoroTimerCommand, PomodoroTimerSnapshot, WeeklySchedule } from '../types';
import { formatDate, getMonday, getSessionDateString } from '../utils';
import type { FocusAlarm } from '../focusAlarm';
import ManualPomodoro from './ManualPomodoro';
import ReminderSettings from './ReminderSettings';

const SHOW_DEBUG_ACCELERATION = import.meta.env.DEV || import.meta.env.MODE === 'planner-test';

interface PomodoroTimerProps {
  weeklyPlans: Record<string, WeeklySchedule>;
  alarm: FocusAlarm;
  onManual: (session: PomodoroSession) => Promise<void>;
  pomodoros: PomodoroSession[];
  onAddPomodoro: (eventName: string, durationMinutes: number, endedAt: number) => void;
  onSwitchTab: (tab: 'annual' | 'monthly' | 'weekly' | 'pomodoro' | 'analysis') => void;
  presetEventName?: string;
  autoStart?: boolean;
  requestedPresetMinutes?: number;
  timerCommand?: { id: number; action: PomodoroTimerCommand };
  onTimerStateChange?: (snapshot: PomodoroTimerSnapshot) => void;
  onPresetChange?: (minutes: number) => void;
  onClearPreset?: () => void;
}

// Web Audio API Synthesizer for fully functional offline sounds!
class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private sourceNode: AudioWorkletNode | ScriptProcessorNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private tickingInterval: any = null;

  start(type: 'white-noise' | 'rain' | 'forest' | 'ticking' | 'none') {
    this.stop();
    if (type === 'none') return;

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.setValueAtTime(0.15, this.ctx.currentTime);

      if (type === 'white-noise' || type === 'rain' || type === 'forest') {
        const bufferSize = 2 * this.ctx.sampleRate;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }

        const whiteNoise = this.ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        this.filterNode = this.ctx.createBiquadFilter();

        if (type === 'white-noise') {
          this.filterNode.type = 'lowpass';
          this.filterNode.frequency.setValueAtTime(1000, this.ctx.currentTime);
          whiteNoise.connect(this.filterNode);
        } else if (type === 'rain') {
          // Rain is bandpass filtered white noise with randomized gain fluctuations
          this.filterNode.type = 'bandpass';
          this.filterNode.frequency.setValueAtTime(1200, this.ctx.currentTime);
          this.filterNode.Q.setValueAtTime(1.5, this.ctx.currentTime);
          whiteNoise.connect(this.filterNode);

          // Add rapid micro-amplitude oscillations for raindrops
          const rainGainNode = this.gainNode;
          const interval = setInterval(() => {
            if (this.ctx && rainGainNode) {
              const r = 0.08 + Math.random() * 0.12;
              rainGainNode.gain.exponentialRampToValueAtTime(r, this.ctx.currentTime + 0.1);
            } else {
              clearInterval(interval);
            }
          }, 150);
        } else if (type === 'forest') {
          // Forest wind is deeper, with slow sweeping filters
          this.filterNode.type = 'lowpass';
          this.filterNode.frequency.setValueAtTime(300, this.ctx.currentTime);
          whiteNoise.connect(this.filterNode);

          const windGainNode = this.gainNode;
          const interval = setInterval(() => {
            if (this.ctx && this.filterNode && windGainNode) {
              const freq = 180 + Math.random() * 250;
              this.filterNode.frequency.exponentialRampToValueAtTime(freq, this.ctx.currentTime + 1.2);
              const vol = 0.1 + Math.random() * 0.1;
              windGainNode.gain.linearRampToValueAtTime(vol, this.ctx.currentTime + 1.0);
            } else {
              clearInterval(interval);
            }
          }, 1200);
        }

        this.filterNode.connect(this.gainNode);
        this.gainNode.connect(this.ctx.destination);
        whiteNoise.start();
        (this as any).audioSource = whiteNoise;
      } else if (type === 'ticking') {
        // Ticking generates a wood-block style click every 1 second
        let nextTickTime = this.ctx.currentTime;
        const playTick = () => {
          if (!this.ctx || !this.gainNode) return;
          const osc = this.ctx.createOscillator();
          const clickGain = this.ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(800, nextTickTime);

          clickGain.gain.setValueAtTime(0.2, nextTickTime);
          clickGain.gain.exponentialRampToValueAtTime(0.001, nextTickTime + 0.04);

          osc.connect(clickGain);
          clickGain.connect(this.ctx.destination);
          osc.start(nextTickTime);
          osc.stop(nextTickTime + 0.05);

          nextTickTime += 1.0;
        };

        playTick();
        this.tickingInterval = setInterval(playTick, 1000);
      }
    } catch (e) {
      console.error('AudioContext failed to start', e);
    }
  }

  stop() {
    if (this.tickingInterval) {
      clearInterval(this.tickingInterval);
      this.tickingInterval = null;
    }
    if ((this as any).audioSource) {
      try {
        (this as any).audioSource.stop();
      } catch (e) {}
      (this as any).audioSource = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export default function PomodoroTimer({
  weeklyPlans, alarm, onManual,
  pomodoros,
  onAddPomodoro,
  onSwitchTab,
  presetEventName,
  autoStart,
  requestedPresetMinutes,
  timerCommand,
  onTimerStateChange,
  onPresetChange,
  onClearPreset
}: PomodoroTimerProps) {
  // Preset focusing event lists extracted from WeeklyPlan
  const [showEventDropdown, setShowEventDropdown] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<string>('备考复习');

  // Timer states
  const [duration, setDuration] = useState<number>(25 * 60); // default 25 mins
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [timerEndsAt, setTimerEndsAt] = useState<number | null>(null);
  const [presetMinutes, setPresetMinutes] = useState<number>(25);
  const pausedRemainingMs = useRef(0);

  // Sound sound effects
  const [soundType, setSoundType] = useState<'none' | 'white-noise' | 'rain' | 'forest' | 'ticking'>('none');
  const synthRef = useRef<SoundSynthesizer | null>(null);

  // Dialog & History view states
  const [showHistory, setShowHistory] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const [todayStr, setTodayStr] = useState(() => formatDate(new Date()));
  useEffect(() => {
    let timeout: number;
    function updateDate() {
      window.clearTimeout(timeout);
      const now = new Date();
      setTodayStr(formatDate(now));
      const tomorrow = new Date(now);
      tomorrow.setHours(24, 0, 0, 0);
      timeout = window.setTimeout(updateDate, tomorrow.getTime() - now.getTime() + 50);
    }
    updateDate();
    document.addEventListener('visibilitychange', updateDate);
    window.addEventListener('focus', updateDate);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', updateDate);
      window.removeEventListener('focus', updateDate);
      alarm.dispose();
    };
  }, [alarm]);
  const today = new Date(todayStr + 'T12:00:00');
  const todayDayIndex = (today.getDay() + 6) % 7;
  const weeklySchedule = weeklyPlans['week-' + formatDate(getMonday(today))];

  const todayEvents = useMemo(() => {
    if (todayDayIndex < 0 || !weeklySchedule?.slots) {
      return [];
    }

    const list: string[] = [];
    Object.entries(weeklySchedule.slots).forEach(([key, slot]) => {
      if (!key.startsWith(`day-${todayDayIndex}-slot-`)) return;
      const text = slot?.text?.trim();
      if (text && !list.includes(text)) {
        list.push(text);
      }
    });
    return list;
  }, [todayDayIndex, weeklySchedule]);

  const canStartTimer = todayEvents.length > 0;

  // Sync preset event name and auto start
  useEffect(() => {
    if (presetEventName) {
      if (todayEvents.includes(presetEventName)) {
        setSelectedEvent(presetEventName);
      }
      if (autoStart) {
        if (todayEvents.includes(presetEventName)) {
          const minutes = requestedPresetMinutes ?? presetMinutes;
          setIsActive(true);
          setIsPaused(false);
          setPresetMinutes(minutes);
          setDuration(minutes * 60);
          setTimeLeft(minutes * 60);
          setTimerEndsAt(Date.now() + minutes * 60 * 1000);
        }
      }
      if (onClearPreset) {
        onClearPreset();
      }
    }
  }, [presetEventName, autoStart, onClearPreset, requestedPresetMinutes, todayEvents]);

  useEffect(() => {
    if (isActive) return;
    if (todayEvents.length === 0) {
      setSelectedEvent('今日暂无周计划事件');
      return;
    }

    if (!todayEvents.includes(selectedEvent)) {
      setSelectedEvent(todayEvents[0]);
    }
  }, [selectedEvent, todayEvents, isActive]);

  // Initialize synth
  useEffect(() => {
    synthRef.current = new SoundSynthesizer();
    return () => {
      if (synthRef.current) {
        synthRef.current.stop();
      }
    };
  }, []);

  const complete = useRef<(deadline: number) => void>(() => {});
  useEffect(() => {
    complete.current = handleTimerComplete;
  });
  useEffect(() => {
    if (!isActive || isPaused || timerEndsAt === null) return;
    let finished = false;
    alarm.schedule(timerEndsAt);
    const syncRemaining = () => {
      if (finished) return;
      const remaining = Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) {
        finished = true;
        complete.current(timerEndsAt);
      }
    };
    const timer = window.setInterval(syncRemaining, 1000);
    document.addEventListener('visibilitychange', syncRemaining);
    window.addEventListener('pageshow', syncRemaining);
    window.addEventListener('focus', syncRemaining);
    syncRemaining();
    return () => {
      finished = true;
      alarm.cancel();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncRemaining);
      window.removeEventListener('pageshow', syncRemaining);
      window.removeEventListener('focus', syncRemaining);
    };
  }, [alarm, isActive, isPaused, timerEndsAt]);

  // Sync synthesized sounds when active state or sound type changes
  useEffect(() => {
    if (synthRef.current) {
      if (isActive && !isPaused) {
        synthRef.current.start(soundType);
      } else {
        synthRef.current.stop();
      }
    }
  }, [isActive, isPaused, soundType]);

  // Compile list of events for today's column in the current weekly schedule
  const getWeeklyEventsList = () => {
    return todayEvents;
  };

  const handleTimerComplete = (deadline: number) => {
    setIsActive(false);
    setIsPaused(false);
    setTimerEndsAt(null);
    if (synthRef.current) {
      synthRef.current.stop();
    }

    const minutes = Math.round(duration / 60);
    onAddPomodoro(selectedEvent, minutes, deadline);
    alarm.finish(selectedEvent, minutes);

    // Reset clock
    setTimeLeft(duration);
  };

  const startTimer = () => {
    if (!canStartTimer) return;
    alarm.prepare();
    setTimerEndsAt(Date.now() + timeLeft * 1000);
    setIsActive(true);
    setIsPaused(false);
  };

  const pauseTimer = () => {
    if (timerEndsAt === null) return;
    pausedRemainingMs.current = Math.max(0, timerEndsAt - Date.now());
    if (pausedRemainingMs.current === 0) return;
    setTimeLeft(Math.ceil(pausedRemainingMs.current / 1000));
    setIsPaused(true);
    setTimerEndsAt(null);
  };

  const resumeTimer = () => {
    alarm.prepare();
    setTimerEndsAt(Date.now() + pausedRemainingMs.current);
    setIsPaused(false);
  };

  const resetTimer = () => {
    setIsActive(false);
    setIsPaused(false);
    setTimerEndsAt(null);
    setTimeLeft(duration);
    if (synthRef.current) {
      synthRef.current.stop();
    }
  };

  const changePreset = (mins: number) => {
    if (mins === presetMinutes) return;
    const nextDuration = mins * 60;
    if (isActive) {
      const now = Date.now();
      const remainingMs = isPaused ? pausedRemainingMs.current : (timerEndsAt ?? now) - now;
      const adjustedMs = remainingMs + (nextDuration - duration) * 1000;
      // Recheck against the deadline in case the screen is between ticks.
      if (remainingMs <= 0 || adjustedMs <= 0) return;
      setTimeLeft(Math.ceil(adjustedMs / 1000));
      if (isPaused) pausedRemainingMs.current = adjustedMs;
      else setTimerEndsAt(now + adjustedMs);
    } else {
      setTimeLeft(nextDuration);
    }
    setPresetMinutes(mins);
    setDuration(nextDuration);
    onPresetChange?.(mins);
  };

  useEffect(() => {
    if (!timerCommand) return;

    if (timerCommand.action === 'reset') {
      resetTimer();
      return;
    }

    if (!isActive) {
      startTimer();
    } else if (isPaused) {
      resumeTimer();
    } else {
      pauseTimer();
    }
  }, [timerCommand?.id]);

  useEffect(() => {
    onTimerStateChange?.({
      eventName: selectedEvent,
      presetMinutes,
      timeLeftSeconds: timeLeft,
      isActive,
      isPaused
    });
  }, [isActive, isPaused, onTimerStateChange, presetMinutes, selectedEvent, timeLeft]);

  // Skip feature for testing and demonstration
  const handleDebugSkip = () => {
    setIsActive(true);
    setIsPaused(false);
    setTimeLeft(3);
    setTimerEndsAt(Date.now() + 3000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };
  const elapsedSeconds = isActive ? duration - timeLeft : 0;

  // Dial tick rendering helpers
  const totalTicks = 60;
  const radius = 135; // outer radius for ticks positioning
  
  // Calculate today's completed count

  const todayPomodoroCount = pomodoros.filter(p => getSessionDateString(p) === todayStr).length;

  return (
    <div className="space-y-6 w-full" id="pomodoro-focus-panel">
      <div className="grid grid-cols-1 gap-6 items-start" id="pomodoro-content-grid">
      
      {/* Top Banner Bar - Header with visual identity from Image 3 */}
      <div className="bg-gradient-to-r from-teal-700 to-emerald-800 text-white p-6 rounded-3xl shadow-lg relative overflow-hidden flex items-center justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.1),transparent)] pointer-events-none" />
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-sans font-black tracking-tight flex items-center gap-1.5">
              <span>番茄专注</span>
            </h2>
            <button 
              onClick={() => setShowHelp(true)}
              className="p-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors"
              title="了解番茄工作法"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-teal-100/80 mt-1 font-medium">沉浸专注时间，让每一分钟都有迹可循</p>
        </div>
        <div className="text-right">
          <span className="text-[10px] font-mono font-bold tracking-wider bg-teal-900/40 border border-teal-500/30 px-3 py-1 rounded-full text-teal-200">
            高效自律引擎
          </span>
        </div>
      </div>

      <div className="bg-white px-4 py-6 sm:p-8 rounded-3xl border border-slate-100 shadow-xs flex flex-col items-center justify-center relative" id="pomodoro-clock-dial-panel">
        <div className="w-full max-w-lg mb-5 relative z-20" id="event-selector-card">
          <span className="text-sm font-bold text-slate-700 block mb-2">本次专注事件</span>
          <button
            onClick={() => setShowEventDropdown(!showEventDropdown)}
            className="w-full flex items-center justify-between py-2.5 px-4 bg-slate-50 hover:bg-slate-100/80 active:bg-slate-100 border border-slate-200/50 rounded-2xl text-left transition-all text-xs text-slate-700 font-bold"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 shrink-0 rounded-full bg-teal-500 animate-pulse" />
              <span className="truncate" title={selectedEvent}>{selectedEvent}</span>
            </div>
            <span className="text-indigo-500 shrink-0 text-[11px] font-medium hover:underline">{canStartTimer ? '切换事件' : '暂无可选'}</span>
          </button>
          {!canStartTimer && <p className="text-xs text-slate-500 mt-2">请先在周计划中填写今天的任务。</p>}
        {showEventDropdown && (
          <div className="absolute inset-x-0 top-full bg-white border border-slate-200/80 rounded-2xl shadow-xl z-40 max-h-56 overflow-y-auto p-2.5 space-y-1">
            <div className="text-[10px] font-bold text-slate-400 px-3.5 py-1.5 border-b border-slate-50">今日周计划内备考/打卡事件</div>
            {getWeeklyEventsList().length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-slate-400 text-center">
                今天的周计划格子还没有填写任务。
              </div>
            ) : getWeeklyEventsList().map((item, index) => (
              <button
                key={index}
                onClick={() => {
                  setSelectedEvent(item);
                  setShowEventDropdown(false);
                }}
                className={`w-full text-left px-3.5 py-2 rounded-xl text-xs flex items-center gap-2 transition-all hover:bg-indigo-50/50 ${
                  selectedEvent === item ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-600 font-medium'
                }`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${selectedEvent === item ? 'bg-indigo-500' : 'bg-slate-350'}`} />
                <span className="truncate">{item}</span>
              </button>
            ))}
          </div>
        )}
        </div>

        
        {/* Preset selections */}
        <div className="flex gap-1 bg-slate-100 p-1 rounded-2xl mb-8 w-fit z-10 relative">
          {[15, 25, 35, 45].map(mins => {
            const tooShort = isActive && mins * 60 <= elapsedSeconds;
            return (
              <button
                key={mins}
                onClick={() => changePreset(mins)}
                aria-pressed={presetMinutes === mins}
                disabled={tooShort}
                title={tooShort ? `已专注 ${formatTime(elapsedSeconds)}，请选择更长的时长` : undefined}
                className={`px-4 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:cursor-not-allowed ${
                  presetMinutes === mins
                    ? 'bg-white text-teal-750 shadow-xs'
                    : 'text-slate-400 hover:text-slate-600 disabled:opacity-50'
                }`}
              >
                {mins}分钟
              </button>
            );
          })}
        </div>

        {/* Circular Dial Wrapper */}
        <div className="relative w-72 h-72 flex items-center justify-center mb-8" id="clock-circle-container">
          {/* Circular SVG ticking dial background */}
          <svg className="absolute inset-0 w-full h-full transform -rotate-90 pointer-events-none">
            {/* Smooth glowing circular ring background */}
            <circle
              cx="144"
              cy="144"
              r="125"
              className="stroke-slate-100 fill-none"
              strokeWidth="3"
            />
            {/* Running active colored ring progress */}
            <circle
              cx="144"
              cy="144"
              r="125"
              className="stroke-teal-500 fill-none transition-all duration-300"
              strokeWidth="5"
              strokeDasharray={2 * Math.PI * 125}
              strokeDashoffset={2 * Math.PI * 125 * (1 - timeLeft / duration)}
              strokeLinecap="round"
            />
          </svg>

          {/* Clock Ticks inside the Dial */}
          <div className="absolute inset-0 pointer-events-none">
            {Array.from({ length: totalTicks }).map((_, i) => {
              const rotation = i * (360 / totalTicks);
              const isAccent = i % 5 === 0;
              const fraction = timeLeft / duration;
              const tickThreshold = fraction * totalTicks;
              const isFilled = i <= tickThreshold;

              return (
                <div
                  key={i}
                  className="absolute top-1/2 left-1/2 w-[2px] origin-bottom transition-all duration-300"
                  style={{
                    height: isAccent ? '12px' : '6px',
                    transform: `translate(-50%, -100%) rotate(${rotation}deg) translate(0, -${radius}px)`,
                    backgroundColor: isFilled 
                      ? (isAccent ? '#0d9488' : '#2dd4bf') 
                      : '#f1f5f9'
                  }}
                />
              );
            })}
          </div>

          {/* Time Countdown and Labels inside Center of Clock */}
          <div className="flex flex-col items-center justify-center z-10 bg-white rounded-full w-56 h-56 shadow-inner border border-slate-50/50">
            <span className="text-5xl font-sans font-black text-slate-700 tracking-tight select-none">
              {formatTime(timeLeft)}
            </span>
            <div className="flex items-center gap-1.5 mt-2">
              <span className={`w-2 h-2 rounded-full ${isActive && !isPaused ? 'bg-teal-500 animate-ping' : 'bg-slate-350'}`} />
              <span className="text-[11px] font-sans font-bold tracking-wider text-slate-400 uppercase">
                {isActive ? (isPaused ? '专注已暂停' : '专注沉浸中') : '准备就绪'}
              </span>
            </div>
          </div>
        </div>

        {/* Action button controls */}
        <div className="flex flex-col items-center gap-4 w-full max-w-lg">
          <div className="flex items-center justify-center gap-3.5 w-full">
            {/* Reset button */}
            <button
              onClick={resetTimer}
              className="p-3.5 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700 rounded-full border border-slate-200/50 transition-all cursor-pointer active:scale-95 shadow-2xs"
              title="重置专注倒计时"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            {/* Play/Pause Main button */}
            {!isActive ? (
              <button
                onClick={startTimer}
                disabled={!canStartTimer}
                className={`flex-1 py-4 text-white font-bold rounded-2xl shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-sm ${
                  canStartTimer
                    ? 'bg-teal-600 hover:bg-teal-500 shadow-teal-600/10 cursor-pointer'
                    : 'bg-slate-300 shadow-slate-200 cursor-not-allowed'
                }`}
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{canStartTimer ? '开始专注' : '先填写今日周计划'}</span>
              </button>
            ) : isPaused ? (
              <button
                onClick={resumeTimer}
                className="flex-1 py-4 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-2xl shadow-lg shadow-teal-600/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>继续专注</span>
              </button>
            ) : (
              <button
                onClick={pauseTimer}
                className="flex-1 py-4 bg-amber-500 hover:bg-amber-450 text-white font-bold rounded-2xl shadow-lg shadow-amber-500/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
              >
                <Pause className="w-4 h-4 fill-white" />
                <span>暂停专注</span>
              </button>
            )}

            {/* Sound Selector Trigger Button */}
            <button
              onClick={() => {
                const types: ('none' | 'white-noise' | 'rain' | 'forest' | 'ticking')[] = ['none', 'white-noise', 'rain', 'forest', 'ticking'];
                const nextIndex = (types.indexOf(soundType) + 1) % types.length;
                setSoundType(types[nextIndex]);
              }}
              className="p-3.5 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700 rounded-full border border-slate-200/50 transition-all cursor-pointer active:scale-95 shadow-2xs"
              title="切换自律白噪音背景声"
            >
              {soundType === 'none' ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5 text-teal-600 animate-pulse" />}
            </button>
          </div>

          {/* Sound Type Selection Pill indicator */}
          <div className="flex flex-nowrap items-center justify-center gap-1 w-full max-w-full overflow-x-auto pb-1" id="sound-selector-row">
            <span className="text-[10px] text-slate-400 font-bold font-sans shrink-0">🔊 背景白噪音：</span>
            {[
              { id: 'none', label: '无音效' },
              { id: 'white-noise', label: '白噪音' },
              { id: 'rain', label: '下雨声' },
              { id: 'forest', label: '森林风' },
              { id: 'ticking', label: '钟表滴答' }
            ].map(sound => (
              <button
                key={sound.id}
                onClick={() => setSoundType(sound.id as any)}
                className={`text-[10px] font-bold px-2 py-1 rounded-md border transition-all cursor-pointer shrink-0 ${
                  soundType === sound.id
                    ? 'sound-option-active'
                    : 'sound-option-inactive bg-transparent border-transparent text-slate-400 hover:text-slate-500'
                }`}
              >
                {sound.label}
              </button>
            ))}
          </div>

          <ReminderSettings running={isActive && !isPaused} />
          <section aria-label="今日专注记录" className="w-full border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-700">
                <Award className="w-4 h-4 text-amber-600" />今日已完成 {todayPomodoroCount} 个番茄
              </h3>
              <button onClick={() => onSwitchTab('analysis')} className="inline-flex items-center gap-1 text-xs text-orange-800 hover:underline">
                查看专注统计 <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <ManualPomodoro events={todayEvents} selected={selectedEvent} preset={presetMinutes}
              sessions={pomodoros} today={todayStr} onSave={onManual} />
          </section>

          {SHOW_DEBUG_ACCELERATION && <div className="pt-2 border-t border-dashed border-slate-100 w-full flex justify-center">
            <button
              onClick={handleDebugSkip}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 hover:bg-indigo-100/80 text-indigo-600 border border-indigo-100/50 rounded-lg text-[10px] font-sans font-bold transition-all cursor-pointer hover:scale-[1.01]"
              title="将测试番茄的剩余时间设为 3 秒"
            >
              <Zap className="w-3 h-3 text-indigo-500 fill-indigo-500/20" />
              <span>调试加速：3秒完成此番茄</span>
            </button>
          </div>}
        </div>
      </div>

      </div>

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white border border-slate-100 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-left">
            <h3 className="text-sm font-sans font-bold text-slate-800 border-l-3 border-teal-500 pl-2">为什么要使用番茄专注钟？</h3>
            <div className="text-xs text-slate-500 space-y-2.5 leading-relaxed font-medium">
              <p>🍅 <b>抗干扰利器：</b>备考公考/研究生时容易分心。使用番茄工作法强制划分出25分钟的“无干扰绝对时间”，极大地提高了专注力。</p>
              <p>📅 <b>周计划联动：</b>时钟直接读取您的周计划日程。每一个完成的专注记录，都可以计入昨日/本周的“数据分析”中，让每一滴汗水都有复盘依据。</p>
              <p>🎧 <b>专注白噪音：</b>我们提供了实时合成的白噪音、雨声、林海风声和经典滴答声，无流量无缓存负荷，带上耳机即可轻松隔绝环境杂音。</p>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowHelp(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer transition-all"
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
