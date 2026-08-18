/**
 * Helper utility for OS Notifications and Web Audio API alerts (USER-03)
 */

export function playTaskChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch (e) {
    // Ignore audio context errors if blocked by browser policy
  }
}

export function sendTaskNotification(title: string, body: string) {
  // Try native desktop app notification if available
  if ((window as any).__BIGCODE_DESKTOP__?.showNotification) {
    (window as any).__BIGCODE_DESKTOP__.showNotification(title, body);
    playTaskChime();
    return;
  }

  // Fallback to Web Notification API
  if ('Notification' in window) {
    if (Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/logo.png' });
      playTaskChime();
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then((perm) => {
        if (perm === 'granted') {
          new Notification(title, { body, icon: '/logo.png' });
          playTaskChime();
        }
      });
    }
  }
}
