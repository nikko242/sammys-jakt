/** Platshållarröst för Sammy tills riktiga inspelningar finns. Löser när repliken är klar. */
export interface VoiceStyle {
  pitch: number;
  rate: number;
}

export const SAMMY_VOICE: VoiceStyle = { pitch: 1.3, rate: 1.05 };

export function speak(text: string, style: VoiceStyle = SAMMY_VOICE): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'sv-SE';
    const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('sv'));
    if (voice) utterance.voice = voice;
    utterance.pitch = style.pitch;
    utterance.rate = style.rate;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    // Reserv om onend aldrig kommer.
    setTimeout(resolve, 1500 + text.length * 90);
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
