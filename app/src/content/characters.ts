import { RIGS } from '../characters/rigs';
import type { ActorAnim, CharacterId, SoundId, VoiceStyle } from '../model';

export type Pose = 'sit' | 'happy' | 'sniff' | 'scared' | 'sleep';

export interface Character {
  id: CharacterId;
  name: string;
  /** Talsyntes som reserv när inspelad/genererad röst saknas. */
  voice: VoiceStyle;
  bark: SoundId;
  /** Bild per pose och eventuellt tema-skin (t.ex. tomteluva till jul). */
  image: (pose: Pose, skin?: string) => string;
  /** Har figuren en egen bild för posen? Annars visas en annan bild och animationen får visa känslan. */
  hasPose: (pose: Pose) => boolean;
  /** Rigg (src/characters/rigs.ts) för bilden av posen, om den kan animeras. */
  rig?: (pose: Pose) => string | undefined;
}

const base = import.meta.env.BASE_URL;
const SAMMY_SKINS = new Set(['jul']);

/**
 * Sammys poser som finns som AI-bild (art/sammy/<pose>.png → `npm run art` → .webp).
 * Saknas en pose används AI-bilden för "sit", så att stilen är densamma överallt.
 * Är listan tom används de SVG-ritade poserna (scripts/build-sammy.mjs).
 */
const SAMMY_ART = new Set<Pose>(['sit']);

export const CHARACTERS: Record<CharacterId, Character> = {
  sammy: {
    id: 'sammy',
    name: 'Sammy',
    voice: { pitch: 1.15, rate: 1.0 },
    bark: 'bark',
    image: (pose, skin) => {
      const s = skin && SAMMY_SKINS.has(skin) ? `-${skin}` : '';
      if (SAMMY_ART.size === 0) return `${base}characters/sammy/${pose}${s}.svg`;
      return `${base}characters/sammy/${SAMMY_ART.has(pose) ? pose : 'sit'}${s}.webp`;
    },
    hasPose: (pose) => SAMMY_ART.size === 0 || SAMMY_ART.has(pose),
    rig: (pose) => {
      if (SAMMY_ART.size === 0) return undefined;
      const art = SAMMY_ART.has(pose) ? pose : 'sit';
      return RIGS[`sammy/${art}`] ? `sammy/${art}` : undefined;
    },
  },
  ville: {
    id: 'ville',
    name: 'Ville',
    voice: { pitch: 0.8, rate: 1.1 },
    bark: 'barkVille',
    // Platshållare tills det finns foton på Ville.
    image: () => `${base}ville-placeholder.svg`,
    hasPose: (pose) => pose === 'sit',
  },
};

/** Riggen för figurens bild, eller undefined om bilden inte kan animeras. */
export function characterRig(id: CharacterId, pose: Pose = 'sit'): string | undefined {
  return CHARACTERS[id].rig?.(pose);
}

export function characterImage(id: CharacterId, pose: Pose = 'sit', skin?: string): string {
  return CHARACTERS[id].image(pose, skin);
}

/** Vilken pose (bild) som passar en animation. */
export const ANIM_POSE: Record<ActorAnim, Pose> = {
  idle: 'sit',
  sniff: 'sniff',
  jump: 'happy',
  run: 'happy',
  spin: 'happy',
  hide: 'scared',
  shake: 'scared',
  sleep: 'sleep',
};
