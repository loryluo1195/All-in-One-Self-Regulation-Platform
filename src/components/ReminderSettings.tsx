import { useEffect, useState } from 'react';
import { Bell, Sun } from 'lucide-react';

export default function ReminderSettings({ running }: { running: boolean }) {
  const [enabled, setEnabled] = useState(false);
  const [lockState, setLockState] = useState('');
  const [permission, setPermission] = useState(() => 'Notification' in window ? Notification.permission : 'unsupported');
  useEffect(() => {
    if (!enabled || !running) {
      setLockState('');
      return;
    }
    let lock: WakeLockSentinel | undefined;
    let cancelled = false;
    let requesting = false;
    async function acquire() {
      if (document.visibilityState !== 'visible' || requesting || (lock && !lock.released)) return;
      requesting = true;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) { await next.release(); return; }
        lock = next;
        setLockState('常亮中');
        next.addEventListener('release', () => {
          if (!cancelled && next === lock) setLockState('常亮已暂停');
        }, { once: true });
      } catch {
        if (!cancelled) setLockState('未能保持常亮');
      } finally {
        requesting = false;
      }
    }
    void acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release().catch(() => {});
    };
  }, [enabled, running]);

  return <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-600">
    <label className="flex items-center gap-1.5 cursor-pointer">
      <Sun size={15} />专注期间保持屏幕常亮
      <input type="checkbox" className="accent-orange-600" disabled={!navigator.wakeLock}
        checked={enabled} onChange={e => setEnabled(e.target.checked)} />
      {!navigator.wakeLock ? '不支持' : lockState}
    </label>
    <button className="flex items-center gap-1 font-semibold text-orange-800 disabled:text-slate-600"
      disabled={permission !== 'default'} onClick={async () => {
        try { setPermission(await Notification.requestPermission()); }
        catch { setPermission('unsupported'); }
      }}>
      <Bell size={15} />
      {permission === 'default' ? '开启桌面提醒' : permission === 'granted' ? '桌面提醒已开启'
        : permission === 'denied' ? '桌面提醒已被浏览器阻止' : '暂不支持桌面提醒'}
    </button>
  </div>;
}
