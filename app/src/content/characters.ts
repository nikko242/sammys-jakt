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
}

const base = import.meta.env.BASE_URL;
const SAMMY_SKINS = new Set(['jul']);

export const CHARACTERS: Record<CharacterId, Character> = {
  sammy: {
    id: 'sammy',
    name: 'Sammy',
    voice: { pitch: 1.15, rate: 1.0 },
    bark: 'bark',
    image: (pose, skin) => `${base}characters/sammy/${pose}${skin && SAMMY_SKINS.has(skin) ? `-${skin}` : ''}.svg`,
  },
  ville: {
    id: 'ville',
    name: 'Ville',
    voice: { pitch: 0.8, rate: 1.1 },
    bark: 'barkVille',
    // Platshållare tills det finns foton på Ville.
    image: () => `${base}ville-placeholder.svg`,
  },
};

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
