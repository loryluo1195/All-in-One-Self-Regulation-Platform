import { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { findOverlap, describeConflict } from '../pomodoroInterval';
import type { PomodoroSession } from '../types';
import { formatDate, getSessionDateString } from '../utils';

export default function ManualPomodoro({ events, selected, preset, sessions, today, onSave }: {
  events: string[];
  selected: string;
  preset: number;
  sessions: PomodoroSession[];
  today: string;
  onSave: (record: PomodoroSession) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [event, setEvent] = useState('');
  const [minutes, setMinutes] = useState(25);
  const [time, setTime] = useState('');
  const [day, setDay] = useState('');
  const [id, setId] = useState('');
  const left = Math.max(0, 3 - sessions.filter(s => s?.source === 'manual' && getSessionDateString(s) === today).length);

  function open() {
    const now = new Date();
    setEvent(events.includes(selected) ? selected : events[0]);
    setMinutes(preset);
    setDay(formatDate(now));
    setTime(now.toTimeString().slice(0, 5));
    setId('manual-' + crypto.randomUUID());
    setError('');
    dialog.current?.showModal();
  }

  const end = new Date(day + 'T' + time + ':00');
  const start = new Date(end.getTime() - minutes * 60000);
  const valid = Number.isFinite(end.getTime());
  const overlap = valid && findOverlap(sessions, end.getTime(), minutes);
  const warning = !valid ? '请选择完成时间' : formatDate(start) !== day ? '开始时间不能早于今天零点'
    : overlap ? describeConflict(overlap) : '';

  async function save() {
    if (pending.current || warning) return;
    if (day !== formatDate(new Date())) return setError('日期已变化，请重新打开补录窗口');
    if (!events.includes(event)) return setError('请重新选择今日事件');
    if (!time || !Number.isFinite(end.getTime()) || end.getTime() > Date.now() ||
        end.toTimeString().slice(0, 5) !== time) return setError('请选择今天已经过去的时间');
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await onSave({ id, eventName: event, durationMinutes: minutes, completedAt: end.toISOString(), source: 'manual' });
      dialog.current?.close();
    } catch (err) {
      setError(err instanceof Error && !(err instanceof TypeError || err instanceof DOMException)
        ? err.message : '未能确认补录，请检查网络后重试');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <div className="flex items-center gap-2 flex-wrap">
    <span className="text-xs text-slate-500">今日剩余 {left}/3 次</span>
    <button onClick={open} disabled={!left || !events.length || busy}
      className="inline-flex gap-1 items-center justify-center rounded-xl px-3 py-2 border border-orange-300 text-xs font-bold text-orange-800 bg-orange-50 hover:bg-orange-100 disabled:opacity-60 disabled:cursor-not-allowed">
      {left > 0 && <Plus size={15} />}{left ? '补番茄钟' : '今日补录次数已用完'}
    </button>
    <dialog ref={dialog} aria-label="补番茄钟" onCancel={e => { if (pending.current) e.preventDefault(); }}
      className="m-auto w-[min(92vw,440px)] max-h-[90dvh] rounded-3xl bg-white p-6 text-slate-800 shadow-xl backdrop:bg-slate-950/35">
      <form className="space-y-5 text-sm" onChange={() => setError('')} onSubmit={e => { e.preventDefault(); void save(); }}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">补番茄钟</h3>
          <button type="button" disabled={busy} aria-label="关闭" onClick={() => dialog.current?.close()}><X size={20}/></button>
        </div>
        <label className="block">关联事件
          <select value={event} disabled={busy} onChange={e => setEvent(e.target.value)} className="block mt-2 w-full rounded-xl border border-slate-200 p-3">
            {events.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <fieldset disabled={busy}><legend>专注时长</legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
            {[15,25,35,45].map(n => <button key={n} type="button" aria-pressed={minutes === n}
              className={`py-2 rounded-xl border ${minutes === n ? 'bg-orange-50 text-orange-800 border-orange-400 font-bold' : 'border-slate-200'}`}
              onClick={() => setMinutes(n)}>{n}分钟</button>)}
          </div>
        </fieldset>
        <label className="block">今日完成时间
          <input required type="time" disabled={busy} value={time} onChange={e => setTime(e.target.value)}
            className="block mt-2 w-full rounded-xl border border-slate-200 p-3"/>
        </label>
        <div aria-live="polite" className="space-y-2">
          {valid && <p className="text-slate-700 font-semibold">本次专注：{formatDate(start) !== day ? '昨天 ' : ''}{start.toTimeString().slice(0,5)} – {time}</p>}
          {(warning || error) && <p role="alert" className="text-red-700 break-words">{warning || error}</p>}
          <p className="text-slate-600">今日剩余补录次数：{left}/3</p>
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className="px-4 py-2">取消</button>
          <button disabled={busy || !left || !!warning} className="px-5 py-2 rounded-xl bg-[#ce6000] text-white font-bold disabled:opacity-60">{busy ? '保存中…' : '确认补录'}</button>
        </div>
      </form>
    </dialog>
  </div>;
}
