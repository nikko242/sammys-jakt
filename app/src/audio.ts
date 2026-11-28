let ctx: AudioContext | null = null;

/** Måste anropas från ett tryck innan ljud kan spelas. */
export function unlockAudio(): void {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

/** Syntetiskt "voff voff" tills riktiga ljud finns. */
export function bark(volume = 1): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  woof(ctx, t, volume);
  woof(ctx, t + 0.2, volume * 0.9);
}

function woof(ac: AudioContext, t: number, volume: number): void {
  const osc = ac.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(420, t);
  osc.frequency.exponentialRampToValueAtTime(150, t + 0.14);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1100;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.5 * volume), t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  osc.connect(filter).connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.2);
}

/** Tre korta nosningar. */
export function sniff(): void {
  if (!ctx) return;
  const ac = ctx;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.08), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  for (let n = 0; n < 3; n++) {
    const t = ac.currentTime + n * 0.13;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t);
  }
}
