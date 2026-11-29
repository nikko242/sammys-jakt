import type { Fix } from '../geo';
import { distanceM } from '../geo';
import type { Interlude, LatLon } from '../model';

const MIN_GAP_M = 35;
const MAX_GAP_M = 65;
/** Om man står och väntar länge (men har rört sig lite) kommer något ändå. */
const TIME_GAP_MS = 120_000;
const MAX_PER_LEG = 2;
/** Inga mellanspel när man nästan är framme. */
const QUIET_NEAR_TARGET_M = 25;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Bestämmer när ett mellanspel ska komma, utifrån gången sträcka och tid. */
export class InterludeScheduler {
  private walkedM = 0;
  private nextAtM = rand(MIN_GAP_M, MAX_GAP_M);
  private lastPos: LatLon | null = null;
  private lastAt = performance.now();
  private perLeg = 0;
  private readonly used = new Set<string>();

  constructor(private readonly pool: Interlude[]) {}

  /** Ny sträcka mot nästa mål. */
  startLeg(): void {
    this.perLeg = 0;
    this.walkedM = 0;
    this.nextAtM = rand(MIN_GAP_M, MAX_GAP_M);
    this.lastAt = performance.now();
    this.lastPos = null;
  }

  /** Anropas för varje GPS-position. Returnerar ett mellanspel om det är dags. */
  onFix(fix: Fix, distanceToTargetM: number, rewards: number): Interlude | null {
    if (!this.lastPos) {
      this.lastPos = fix.pos;
    } else {
      // Räkna bara förflyttningar större än GPS-bruset.
      const step = distanceM(this.lastPos, fix.pos);
      if (step > Math.max(3, fix.accuracyM * 0.6)) {
        this.walkedM += step;
        this.lastPos = fix.pos;
      }
    }

    if (this.perLeg >= MAX_PER_LEG || distanceToTargetM < QUIET_NEAR_TARGET_M) return null;
    const timeDue = performance.now() - this.lastAt > TIME_GAP_MS && this.walkedM > 10;
    if (this.walkedM < this.nextAtM && !timeDue) return null;
    return this.next(rewards);
  }

  /** Välj nästa mellanspel (används även av felsökningsknappen). */
  next(rewards: number): Interlude | null {
    const eligible = this.pool.filter((i) => (i.requires?.minRewards ?? 0) <= rewards);
    if (!eligible.length) return null;
    let fresh = eligible.filter((i) => !this.used.has(i.id));
    if (!fresh.length) {
      eligible.forEach((i) => this.used.delete(i.id));
      fresh = eligible;
    }
    const total = fresh.reduce((sum, i) => sum + (i.weight ?? 1), 0);
    let r = Math.random() * total;
    const chosen = fresh.find((i) => (r -= i.weight ?? 1) < 0) ?? fresh[0];

    this.used.add(chosen.id);
    this.perLeg++;
    this.walkedM = 0;
    this.nextAtM = rand(MIN_GAP_M, MAX_GAP_M);
    this.lastAt = performance.now();
    return chosen;
  }
}
