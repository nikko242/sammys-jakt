import { CHARACTERS } from './content/characters';
import type { CharacterId, VoiceStyle } from './model';
import { voiceKey } from './voice/key';

/**
 * Sammys (och Villes) röst. Förgenererade ljudfiler (public/voice, se scripts/generate-voices.mjs)
 * används när de finns, annars telefonens talsyntes.
 */

const VOICE_DIR = `${import.meta.env.BASE_URL}voice/`;
let generated = new Set<string>();
/** Uppspelningshastighet per figur (från voices.json), t.ex. 1.2 = ljusare valpröst. */
let rates: Partial<Record<CharacterId, number>> = {};

void fetch(`${VOICE_DIR}manifest.json`)
  .then((r) => (r.ok ? r.json() : { keys: [] }))
  .then((m: { keys: string[]; rates?: Partial<Record<CharacterId, number>> }) => {
    generated = new Set(m.keys);
    rates = m.rates ?? {};
  })
  .catch(() => undefined);

const audio = new Audio();
audio.preload = 'auto';
let finishCurrent: (() => void) | null = null;

export function speak(text: string, who: CharacterId = 'sammy'): Promise<void> {
  stopSpeaking();
  const key = voiceKey(who, text);
  if (generated.has(key)) {
    return playFile(`${VOICE_DIR}${key}.mp3`, rates[who] ?? 1).catch(() => speakSynth(text, CHARACTERS[who].voice));
  }
  return speakSynth(text, CHARACTERS[who].voice);
}

export function stopSpeaking(): void {
  audio.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  finishCurrent?.();
  finishCurrent = null;
}

function playFile(url: string, rate: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      audio.onended = audio.onerror = null;
      if (finishCurrent === done) finishCurrent = null;
      resolve();
    };
    finishCurrent = done;
    audio.onended = done;
    audio.onerror = () => {
      finishCurrent = null;
      reject(new Error('Kunde inte spela ' + url));
    };
    audio.src = url;
    // Snabbare utan att behålla tonhöjden: ljusare röst (som en tecknad figur).
    audio.preservesPitch = false;
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    audio.play().catch((err) => {
      finishCurrent = null;
      reject(err);
    });
  });
}

// Talsyntes som reserv: välj den bästa svenska rösten i telefonen.

let svVoice: SpeechSynthesisVoice | undefined;

function pickVoice(): void {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('sv'));
  svVoice =
    voices.find((v) => /google/i.test(v.name) && v.localService) ??
    voices.find((v) => /google/i.test(v.name)) ??
    voices.find((v) => v.localService) ??
    voices[0];
}

if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener('voiceschanged', pickVoice);
}

function speakSynth(text: string, style: VoiceStyle): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'sv-SE';
    if (svVoice) utterance.voice = svVoice;
    utterance.pitch = style.pitch;
    utterance.rate = style.rate;
    const done = () => {
      if (finishCurrent === done) finishCurrent = null;
      resolve();
    };
    finishCurrent = done;
    utterance.onend = done;
    utterance.onerror = done;
    // Reserv om onend aldrig kommer.
    setTimeout(done, 1500 + text.length * 90);
    speechSynthesis.speak(utterance);
  });
}
