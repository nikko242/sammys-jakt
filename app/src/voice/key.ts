import type { CharacterId } from '../model';

/**
 * Stabil nyckel för en replik (FNV-1a, 32 bit). Samma funktion används när ljudfilerna
 * genereras (scripts/generate-voices.mjs) och när appen letar upp dem.
 */
export function voiceKey(who: CharacterId, text: string): string {
  const input = `${who}|${text.trim().replace(/\s+/g, ' ')}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${who}-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}
