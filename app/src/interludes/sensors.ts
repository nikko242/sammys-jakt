import { getAudioContext } from '../audio';

/** Promise som avbryts med signalen. Städfunktionen körs i båda fallen. */
function abortable(signal: AbortSignal, setup: (resolve: () => void) => () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    let cleanup = () => {};
    const onAbort = () => {
      cleanup();
      reject(signal.reason);
    };
    cleanup = setup(() => {
      cleanup();
      signal.removeEventListener('abort', onAbort);
      resolve();
    });
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** Barnet trycker på elementet count gånger. */
export function waitForTaps(el: HTMLElement, count: number, signal: AbortSignal, onTap?: (n: number) => void): Promise<void> {
  return abortable(signal, (done) => {
    let n = 0;
    const handler = (e: PointerEvent) => {
      e.preventDefault();
      n++;
      onTap?.(n);
      if (n >= count) done();
    };
    el.addEventListener('pointerdown', handler);
    return () => el.removeEventListener('pointerdown', handler);
  });
}

/** Barnet skakar telefonen count gånger. */
export function waitForShakes(count: number, signal: AbortSignal, onShake?: (n: number) => void): Promise<void> {
  return abortable(signal, (done) => {
    let n = 0;
    let last = 0;
    const handler = (e: DeviceMotionEvent) => {
      const a = e.acceleration;
      let magnitude: number;
      if (a && a.x !== null && a.y !== null && a.z !== null) {
        magnitude = Math.hypot(a.x, a.y, a.z);
      } else {
        const g = e.accelerationIncludingGravity;
        if (!g || g.x === null || g.y === null || g.z === null) return;
        magnitude = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81);
      }
      const now = performance.now();
      if (magnitude > 14 && now - last > 350) {
        last = now;
        n++;
        onShake?.(n);
        if (n >= count) done();
      }
    };
    window.addEventListener('devicemotion', handler);
    return () => window.removeEventListener('devicemotion', handler);
  });
}

/**
 * Barnet blåser eller ropar i mikrofonen: ljudnivån ska vara hög en stund.
 * Avvisas om mikrofonen inte går att använda (då får den vuxna trycka "Klart").
 */
export async function waitForLoudness(kind: 'blow' | 'shout', signal: AbortSignal, onLevel?: (level: number) => void): Promise<void> {
  const ac = getAudioContext();
  if (!ac || !navigator.mediaDevices?.getUserMedia) throw new Error('Mikrofon saknas.');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const source = ac.createMediaStreamSource(stream);
  const analyser = ac.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const threshold = kind === 'blow' ? 0.18 : 0.25;
  const holdMs = kind === 'blow' ? 400 : 250;

  try {
    await abortable(signal, (done) => {
      let loudSince: number | null = null;
      const timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const s of samples) sum += s * s;
        const rms = Math.sqrt(sum / samples.length);
        onLevel?.(Math.min(1, rms / threshold));
        const now = performance.now();
        if (rms > threshold) {
          loudSince ??= now;
          if (now - loudSince > holdMs) done();
        } else {
          loudSince = null;
        }
      }, 50);
      return () => clearInterval(timer);
    });
  } finally {
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
  }
}

export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return abortable(signal, (done) => {
    const id = setTimeout(done, ms);
    return () => clearTimeout(id);
  });
}
