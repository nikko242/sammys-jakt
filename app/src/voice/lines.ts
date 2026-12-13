import { CHALLENGES, WRONG_ANSWER } from '../content/challenges';
import { INTERLUDES } from '../content/interludes';
import { fillText, HINT_PHOTO_LINE, THEMES, TREASURES } from '../content/themes';
import type { ActorAnim, CharacterId } from '../model';
import { voiceKey } from './key';

export interface VoiceLine {
  key: string;
  who: CharacterId;
  text: string;
  /** Animationen när repliken sägs (mellanspel), för röstens känsla. */
  mood?: ActorAnim;
}

/** Alla repliker som appen kan säga, för att generera ljudfiler i förväg. */
export function collectLines(): VoiceLine[] {
  const lines = new Map<string, VoiceLine>();
  const add = (who: CharacterId, text: string, mood?: ActorAnim) => {
    const key = voiceKey(who, text);
    if (!lines.has(key)) lines.set(key, { key, who, text: text.trim(), mood });
  };

  for (const theme of THEMES) {
    const texts = [theme.intro, ...theme.arrive, ...theme.praise, theme.next, theme.treasureNear, theme.treasureFound];
    // Texter med {skatt} fylls i för varje skattyp.
    for (const treasure of Object.values(TREASURES)) {
      for (const text of texts) add('sammy', fillText(text, treasure));
    }
  }
  add('sammy', HINT_PHOTO_LINE);
  for (const c of CHALLENGES) add('sammy', c.line);
  for (const text of WRONG_ANSWER) add('sammy', text);
  for (const interlude of INTERLUDES) {
    for (const step of interlude.steps) {
      if (step.kind === 'say') add(step.who, step.text, step.anim);
      if (step.kind === 'interact') add('sammy', step.prompt);
    }
  }
  return [...lines.values()];
}
