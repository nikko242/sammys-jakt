import type { Hunt } from '../model';

export interface Nav {
  home(): void;
  create(): void;
  play(hunt: Hunt): void;
}

/** En skärm ritar sig i root och returnerar en städfunktion. */
export type Cleanup = () => void;
