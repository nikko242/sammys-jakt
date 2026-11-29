import type { CharacterId, SoundId } from '../model';
import type { VoiceStyle } from '../speech';

export interface Character {
  id: CharacterId;
  name: string;
  image: string;
  voice: VoiceStyle;
  bark: SoundId;
}

const base = import.meta.env.BASE_URL;

export const CHARACTERS: Record<CharacterId, Character> = {
  sammy: {
    id: 'sammy',
    name: 'Sammy',
    image: `${base}sammy-placeholder.svg`,
    voice: { pitch: 1.3, rate: 1.05 },
    bark: 'bark',
  },
  ville: {
    id: 'ville',
    name: 'Ville',
    image: `${base}ville-placeholder.svg`,
    voice: { pitch: 0.75, rate: 1.2 },
    bark: 'barkVille',
  },
};
