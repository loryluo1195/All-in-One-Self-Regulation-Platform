// Separate from ambient sound: switching noise tracks must never cancel the bell.
export class FocusAlarm {
  private ctx?: AudioContext;
  private bell?: OscillatorNode;
  private due = 0;

  prepare() {
    try {
      if (!this.ctx || this.ctx.state === 'closed') this.ctx = new AudioContext();
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch { /* Desktop and in-app reminders remain available. */ }
  }

  cancel() {
    this.bell?.stop();
    this.bell = undefined;
  }

  schedule(deadline: number) {
    this.cancel();
    this.prepare();
    const ctx = this.ctx;
    if (!ctx) return;
    const at = ctx.currentTime + Math.max(0, deadline - Date.now()) / 1000;
    const bell = ctx.createOscillator();
    const gain = ctx.createGain();
    bell.frequency.value = 660;
    gain.gain.setValueAtTime(0.28, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 1.2);
    bell.connect(gain).connect(ctx.destination);
    bell.start(at);
    bell.stop(at + 1.3);
    this.due = at;
    this.bell = bell;
  }

  finish(eventName: string, minutes: number) {
    // The audio clock may have stopped while the computer slept.
    if (!this.bell || !this.ctx || this.ctx.currentTime + 0.08 < this.due) {
      this.schedule(Date.now());
    } else {
      this.prepare();
    }
    this.bell = undefined;
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('番茄专注完成！', {
          body: `${eventName} · ${minutes}分钟\n辛苦啦，休息一下吧！`
        });
      } catch { /* Some browsers only support service-worker notifications. */ }
    }
  }

  dispose() {
    this.cancel();
    void this.ctx?.close().catch(() => {});
    this.ctx = undefined;
  }
}
