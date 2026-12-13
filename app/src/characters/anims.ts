import type { ActorAnim } from '../model';

/**
 * En "pose" för riggen: hur mycket varje del är vriden eller flyttad just nu.
 * Vinklar i radianer (positivt = medurs i bilden), avstånd i källbildens pixlar.
 */
export interface RigPose {
  /** Huvudet lutar (positivt = toppen åt höger). */
  tilt: number;
  /** Huvudet sänks (px nedåt). */
  headDown: number;
  /** Öronen ut från ansiktet (positivt = utåt), vänster och höger var för sig. */
  earL: number;
  earR: number;
  /** Svansen (positivt = spetsen uppåt). */
  tail: number;
  /** Munnen öppen 0–1. */
  pant: number;
  /** Ögonen stängda 0–1. */
  blink: number;
  /** Bröstet andas, -1–1. */
  breathe: number;
  /** Hela kroppen: höjd (1 = normal) och bredd (bevarar ungefär volymen), med fötterna kvar. */
  squash: number;
  /** Hela kroppen: lyft (px uppåt) och sidled (px). */
  lift: number;
  sway: number;
  /** Hela kroppen lutar runt fötterna. */
  lean: number;
}

export const NEUTRAL: RigPose = {
  tilt: 0,
  headDown: 0,
  earL: 0,
  earR: 0,
  tail: 0,
  pant: 0,
  blink: 0,
  breathe: 0,
  squash: 1,
  lift: 0,
  sway: 0,
  lean: 0,
};

/** Det som en animation får veta: tid i animationen och några slumptal som byts då och då. */
export interface AnimContext {
  /** Sekunder sedan animationen började. */
  t: number;
  /** Mjukt slumpvärde -1–1 som byter mål med några sekunders mellanrum (t.ex. för att luta huvudet). */
  wander: number;
}

/** En animation ger de värden den vill styra. Resten glider mot NEUTRAL. Blinkningar läggs på automatiskt. */
export type Anim = (c: AnimContext) => Partial<RigPose>;

const wave = (t: number, hz: number, phase = 0) => Math.sin((t * hz + phase) * Math.PI * 2);
/** Studs som alltid är ≥ 0 (som ett skutt). */
const bounce = (t: number, hz: number) => Math.abs(wave(t, hz / 2));

export const ANIMS: Record<ActorAnim, Anim> = {
  // Sitter och väntar: viftar lugnt, flåsar lite, lutar huvudet ibland.
  idle: ({ t, wander }) => ({
    tail: 0.16 * wave(t, 1.6),
    pant: 0.35 + 0.35 * wave(t, 2.2),
    tilt: 0.1 * wander,
    earL: 0.04 * wave(t, 0.5) - 0.3 * 0.1 * wander,
    earR: 0.04 * wave(t, 0.5, 0.3) + 0.3 * 0.1 * wander,
    breathe: wave(t, 0.5),
  }),

  // Nosar: huvudet ner och små snabba nickar, svansen går.
  sniff: ({ t, wander }) => ({
    headDown: 45 + 10 * wave(t, 3.5),
    tilt: 0.06 + 0.04 * wander,
    tail: 0.22 * wave(t, 2.4),
    earL: -0.05 + 0.04 * wave(t, 3.5),
    earR: -0.05 + 0.04 * wave(t, 3.5, 0.2),
    pant: 0,
  }),

  // Glad: skuttar, viftar fort, öronen flaxar.
  jump: ({ t }) => {
    const b = bounce(t, 2.4);
    return {
      lift: 120 * b,
      squash: 1 + 0.08 * (b - 0.5),
      tail: 0.35 * wave(t, 4),
      earL: 0.18 * b - 0.05,
      earR: 0.18 * b - 0.05,
      tilt: 0.08 * wave(t, 1.2),
      pant: 0.9,
    };
  },

  // Springer/glad på stället: snabba småskutt.
  run: ({ t }) => {
    const b = bounce(t, 4);
    return {
      lift: 50 * b,
      squash: 1 + 0.06 * (b - 0.5),
      lean: 0.06,
      tail: 0.3 * wave(t, 4),
      earL: 0.15 * b,
      earR: 0.15 * b,
      pant: 1,
    };
  },

  // Jagar svansen: hela kroppen gungar, svansen piskar.
  spin: ({ t }) => ({
    lean: 0.18 * wave(t, 1.5),
    sway: 60 * wave(t, 1.5),
    tilt: -0.2 * wave(t, 1.5),
    tail: 0.45 * wave(t, 5),
    earL: 0.15 * wave(t, 1.5, 0.25),
    earR: -0.15 * wave(t, 1.5, 0.25),
    lift: 30 * bounce(t, 3),
    pant: 1,
  }),

  // Rädd: hukar, huvudet ner, öronen in, svansen ner, darrar.
  hide: ({ t }) => ({
    squash: 0.92,
    headDown: 40,
    tilt: -0.08,
    earL: -0.12,
    earR: -0.12,
    tail: -0.25,
    sway: 4 * wave(t, 11),
    blink: 0.25,
    pant: 0,
  }),

  // Skakar av sig: snabb vickning, öronen slänger.
  shake: ({ t }) => ({
    tilt: 0.16 * wave(t, 5),
    lean: 0.05 * wave(t, 5, 0.1),
    sway: 14 * wave(t, 5, 0.1),
    earL: 0.25 * wave(t, 5, 0.25),
    earR: -0.25 * wave(t, 5, 0.25),
    tail: 0.2 * wave(t, 5),
    blink: 0.6,
    pant: 0,
  }),

  // Sover: ögonen stängda, huvudet tungt, lugn andning.
  sleep: ({ t }) => ({
    blink: 1,
    headDown: 60 + 6 * wave(t, 0.25),
    tilt: 0.22,
    earL: -0.04,
    earR: 0.03,
    tail: -0.05,
    breathe: wave(t, 0.25),
    squash: 0.97 + 0.012 * wave(t, 0.25),
    pant: 0,
  }),
};
