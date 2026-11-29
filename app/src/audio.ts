import type { SoundId } from './model';

let ctx: AudioContext | null = null;

/** Måste anropas från ett tryck innan ljud kan spelas. */
export function unlockAudio(): void {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

export function getAudioContext(): AudioContext | null {
  return ctx;
}

// Syntetiska platshållarljud. Byts mot inspelningar (t.ex. Sammys och Villes riktiga skall)
// genom att registrera en fil per SoundId i SOUND_FILES.

const SOUND_FILES: Partial<Record<SoundId, string>> = {};
const fileBuffers = new Map<SoundId, Promise<AudioBuffer>>();

const SYNTH: Record<SoundId, (ac: AudioContext, t: number, volume: number) => void> = {
  bark: (ac, t, v) => {
    woof(ac, t, v, 420);
    woof(ac, t + 0.2, v * 0.9, 420);
  },
  barkVille: (ac, t, v) => {
    woof(ac, t, v, 300);
    woof(ac, t + 0.16, v, 300);
    woof(ac, t + 0.32, v * 0.9, 300);
  },
  sniff: (ac, t, v) => {
    for (let n = 0; n < 3; n++) noiseBurst(ac, t + n * 0.13, 0.08, 1800, 0.25 * v, 'bandpass');
  },
  fart: (ac, t, v) => {
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.linearRampToValueAtTime(70, t + 0.7);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 28;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 35;
    lfo.connect(lfoGain).connect(osc.frequency);
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 450;
    const gain = envelope(ac, t, 0.05, 0.75, 0.7 * v);
    osc.connect(filter).connect(gain).connect(ac.destination);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.85);
    lfo.stop(t + 0.85);
    noiseBurst(ac, t, 0.7, 300, 0.25 * v, 'lowpass');
  },
  snore: (ac, t, v) => {
    for (let n = 0; n < 2; n++) noiseBurst(ac, t + n * 1.1, 0.8, 380, 0.5 * v, 'lowpass', 0.4);
  },
  whine: (ac, t, v) => {
    for (let n = 0; n < 2; n++) {
      const start = t + n * 0.45;
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(650, start);
      osc.frequency.exponentialRampToValueAtTime(1150, start + 0.35);
      const gain = envelope(ac, start, 0.04, 0.38, 0.25 * v);
      osc.connect(gain).connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.42);
    }
  },
  pop: (ac, t, v) => {
    const osc = ac.createOscillator();
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.09);
    const gain = envelope(ac, t, 0.005, 0.1, 0.4 * v);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  },
  tada: (ac, t, v) => {
    [523, 659, 784, 1047].forEach((freq, i) => {
      const start = t + i * 0.11;
      const osc = ac.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = envelope(ac, start, 0.01, i === 3 ? 0.6 : 0.2, 0.3 * v);
      osc.connect(gain).connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  },
};

/** Ungefärlig längd per ljud (ms), så att händelser kan vänta in dem. */
export const SOUND_MS: Record<SoundId, number> = {
  bark: 450, barkVille: 550, sniff: 400, fart: 900, snore: 2000, whine: 900, pop: 150, tada: 900,
};

export function playSound(id: SoundId, volume = 1): void {
  if (!ctx) return;
  const ac = ctx;
  const file = SOUND_FILES[id];
  if (!file) {
    SYNTH[id](ac, ac.currentTime, volume);
    return;
  }
  if (!fileBuffers.has(id)) {
    fileBuffers.set(id, fetch(file).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)));
  }
  void fileBuffers.get(id)!.then((buffer) => {
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(ac.destination);
    src.start();
  });
}

export const bark = (volume = 1) => playSound('bark', volume);
export const sniff = () => playSound('sniff');

function woof(ac: AudioContext, t: number, volume: number, pitch: number): void {
  const osc = ac.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(pitch, t);
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.36, t + 0.14);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1100;
  const gain = envelope(ac, t, 0.015, 0.16, 0.5 * volume);
  osc.connect(filter).connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.2);
}

function envelope(ac: AudioContext, t: number, attack: number, length: number, peak: number): GainNode {
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  return gain;
}

function noiseBurst(
  ac: AudioContext,
  t: number,
  length: number,
  freq: number,
  peak: number,
  type: BiquadFilterType,
  attack = 0.02,
): void {
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * length), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const gain = envelope(ac, t, attack, length, peak);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}
