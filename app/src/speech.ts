/** Platshållarröst för Sammy tills riktiga inspelningar finns. */
export function speak(text: string): void {
  if (!('speechSynthesis' in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'sv-SE';
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('sv'));
  if (voice) utterance.voice = voice;
  utterance.pitch = 1.3;
  utterance.rate = 1.05;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
