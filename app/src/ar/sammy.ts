import * as THREE from 'three';
import { SpriteRig } from '../characters/spriteRig';
import type { ActorAnim } from '../model';

const APPEAR_S = 0.45;
const RUN_IN_S = 0.9;
const HOP_S = 0.6;
const HOP_HEIGHT_M = 0.25;

/**
 * Sammy som "pappfigur" (billboard): en plan bild som står på marken
 * och alltid vrider sig mot kameran runt Y-axeln. Med en rigg rör han sig
 * (huvud, öron, svans, blinkningar) enligt den animation som spelas.
 */
export class Sammy {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly rig: SpriteRig;
  private readonly shadow: THREE.Mesh;
  /** Där Sammy ska stå. Positionen glider dit (t.ex. när golvet justeras). */
  private readonly target = new THREE.Vector3();
  private readonly runFrom = new THREE.Vector3();
  private runT = -1;
  private appearT = 0;
  private hopT = -1;
  private time = 0;
  /** Animationen som gäller när ett hopp är klart. */
  private baseAnim: ActorAnim = 'idle';

  static async create(imageUrl: string, rigKey?: string, heightM = 0.55): Promise<Sammy> {
    return new Sammy(await SpriteRig.load(imageUrl, rigKey, heightM), heightM);
  }

  private constructor(rig: SpriteRig, heightM: number) {
    this.rig = rig;
    this.body.add(rig.mesh);

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(heightM * 0.35, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }),
    );
    this.shadow.position.y = 0.002;

    this.object.add(this.shadow, this.body);
    this.object.visible = false;
  }

  get placed(): boolean {
    return this.object.visible;
  }

  /** Ställ ut Sammy. Med runFrom springer han in från den punkten, annars "poppar" han upp. */
  placeAt(position: THREE.Vector3, runFrom?: THREE.Vector3): void {
    this.target.copy(position);
    this.object.visible = true;
    this.hopT = -1;
    if (runFrom) {
      this.runFrom.copy(runFrom);
      this.object.position.copy(runFrom);
      this.runT = 0;
      this.appearT = APPEAR_S;
    } else {
      this.object.position.copy(position);
      this.runT = -1;
      this.appearT = 0;
    }
  }

  /** Justera golvhöjden när den riktiga marken hittats. */
  setGroundY(y: number): void {
    this.target.y = y;
    this.runFrom.y = y;
  }

  hide(): void {
    this.object.visible = false;
  }

  hop(): void {
    if (this.hopT >= 0) return;
    this.hopT = 0;
    this.rig.play('jump');
  }

  /** Spela en animation (t.ex. 'sniff' eller 'sleep') tills nästa byte. */
  play(anim: ActorAnim): void {
    this.baseAnim = anim;
    if (this.hopT < 0) this.rig.play(anim);
  }

  isHitBy(raycaster: THREE.Raycaster): boolean {
    return this.placed && raycaster.intersectObject(this.rig.mesh).length > 0;
  }

  update(dt: number, cameraPosition: THREE.Vector3): void {
    if (!this.placed) return;
    this.time += dt;

    // Vänd framsidan (+Z) mot kameran, bara runt Y.
    const dx = cameraPosition.x - this.object.position.x;
    const dz = cameraPosition.z - this.object.position.z;
    this.object.rotation.y = Math.atan2(dx, dz);

    // Spring in, eller glid mjukt mot målet.
    let runBounce = 0;
    if (this.runT >= 0) {
      this.runT += dt;
      const p = Math.min(1, this.runT / RUN_IN_S);
      this.object.position.lerpVectors(this.runFrom, this.target, 1 - (1 - p) ** 2);
      runBounce = Math.abs(Math.sin(p * Math.PI * 5)) * 0.07 * (1 - p);
      if (p >= 1) this.runT = -1;
    } else {
      this.object.position.lerp(this.target, 1 - Math.exp(-dt * 6));
    }

    // "Pop" när han dyker upp.
    this.appearT += dt;
    const scale = this.appearT < APPEAR_S ? easeOutBack(this.appearT / APPEAR_S) : 1;
    this.body.scale.setScalar(scale);
    this.shadow.scale.setScalar(scale);

    // Andas lite när han står still.
    this.body.scale.y *= 1 + 0.02 * Math.sin(this.time * 3);

    // Hopp: parabel, skuggan krymper i luften.
    let y = runBounce;
    if (this.hopT >= 0) {
      this.hopT += dt;
      const p = this.hopT / HOP_S;
      if (p >= 1) {
        this.hopT = -1;
        this.rig.play(this.baseAnim);
      } else {
        y += 4 * HOP_HEIGHT_M * p * (1 - p);
      }
    }
    this.body.position.y = y;
    this.rig.update(dt);
    this.shadow.scale.multiplyScalar(1 - 0.5 * Math.min(1, (y + this.rig.lift) / HOP_HEIGHT_M));
  }
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
