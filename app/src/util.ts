export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** data-act på närmaste element från klicket. */
export function actionOf(e: Event): string | undefined {
  return (e.target as Element | null)?.closest<HTMLElement>('[data-act]')?.dataset.act;
}

export function vibrate(pattern: number | number[]): void {
  navigator.vibrate?.(pattern);
}

let wakeLock: WakeLockSentinel | null = null;
let wantAwake = false;

/** Håll skärmen tänd under jakten. */
export async function keepAwake(on: boolean): Promise<void> {
  wantAwake = on;
  try {
    if (on && !wakeLock) {
      wakeLock = (await navigator.wakeLock?.request('screen')) ?? null;
      wakeLock?.addEventListener('release', () => (wakeLock = null));
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    // Wake Lock är en bekvämlighet, inget krav.
  }
}

globalThis.document?.addEventListener('visibilitychange', () => {
  if (wantAwake && document.visibilityState === 'visible') void keepAwake(true);
});
