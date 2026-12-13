/**
 * Riggar för figurbilder: var huvud, öron, svans, ögon och mun sitter.
 * Alla mått är i källbildens pixlar (art/<figur>/<pose>.png, y nedåt), så att de
 * gäller både med och utan tomteluva. `npm run art` skriver var källbilden hamnar
 * i den färdiga bilden (<pose>.json).
 *
 * Lägg till en rigg när en ny pose genereras. Utan rigg står bilden still.
 * Testa med ?lab i adressen (rutnätet visar hur bilden böjs).
 */

export interface Pt {
  x: number;
  y: number;
}

export interface EarDef {
  /** Där örat sitter fast. Örat vrids runt den punkten. */
  pivot: Pt;
  /** Vilket håll som är "utåt" från ansiktet: -1 = vänster i bilden, 1 = höger. */
  side: -1 | 1;
  /** Örat följer helt utanför x0 (åt `side`-hållet) och inte alls innanför x1. */
  x: [full: number, none: number];
  /** Uppifrån: örat följer inte alls ovanför `top[0]`, helt nedanför `top[1]`. */
  top: [none: number, full: number];
  /** Nedtill: örat följer helt ovanför `bottom[0]` och inte alls nedanför `bottom[1]` (där kroppen börjar). */
  bottom: [full: number, none: number];
}

export interface RigDef {
  /** Halsen: huvudet vrids och sänks runt den punkten. */
  neck: Pt;
  /** Huvudet följer helt ovanför y0 och inte alls nedanför y1. */
  headBand: [full: number, none: number];
  ears: EarDef[];
  /** Svansen: fäste, spets och halva bredden. */
  tail: { base: Pt; tip: Pt; halfWidth: number };
  /** Ögon (ellips) som kan blinka. Ögonlocket hämtas från pälsen ovanför. */
  eyes: { x: number; y: number; rx: number; ry: number }[];
  /** Munnen/tungan som rör sig när figuren flåsar. */
  mouth: { x: number; y: number; r: number };
  /** Bröstet som andas. */
  chest: { x: number; y: number; r: number };
}

export const RIGS: Record<string, RigDef> = {
  'sammy/sit': {
    neck: { x: 720, y: 610 },
    headBand: [470, 640],
    ears: [
      { pivot: { x: 520, y: 190 }, side: -1, x: [500, 600], top: [260, 400], bottom: [610, 690] },
      { pivot: { x: 885, y: 150 }, side: 1, x: [905, 845], top: [210, 330], bottom: [540, 640] },
    ],
    tail: { base: { x: 320, y: 1100 }, tip: { x: 70, y: 1185 }, halfWidth: 80 },
    eyes: [
      { x: 612, y: 266, rx: 44, ry: 38 },
      { x: 791, y: 187, rx: 40, ry: 36 },
    ],
    mouth: { x: 790, y: 455, r: 60 },
    chest: { x: 690, y: 800, r: 260 },
  },
};
