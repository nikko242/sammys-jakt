import * as THREE from 'three';
import type { ActorAnim } from '../model';
import { ANIMS, NEUTRAL, type RigPose } from './anims';
import { RIGS, type RigDef, type Pt } from './rigs';

/** Var källbilden hamnar i den färdiga bilden (skrivs av `npm run art`). */
interface ArtMeta {
  source: { width: number; height: number };
  x: number;
  y: number;
  w: number;
  h: number;
}

const SEGMENTS = 40;
/** Hur snabbt delarna glider mot animationens värden (per sekund). */
const FOLLOW = 12;
const BLINK_S = 0.16;

/**
 * En platt figurbild som kan röra sig: bilden ligger på ett rutnät som böjs, så att
 * huvud, öron, svans, mun och ögon rör sig var för sig utan att bilden delas upp.
 * Fötterna står i origo och bilden är `heightM` hög. Utan rigg står bilden still.
 */
export class SpriteRig {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** Rutnätet, för felsökning (?lab). */
  readonly wire: THREE.LineSegments;
  readonly width: number;
  readonly height: number;
  /** Hur högt figuren har lyfts just nu (m), t.ex. för att krympa skuggan. */
  lift = 0;

  private anim: ActorAnim = 'idle';
  private animT = 0;
  private readonly pose: RigPose = { ...NEUTRAL };
  private wander = 0;
  private wanderTarget = 0;
  private wanderIn = 2;
  private blinkIn = 1.5;
  private blinkT = -1;
  private readonly uBlink = { value: 0 };
  /** Varje hörns läge i källbildens pixlar, och dess vikter (huvud, öron, svans …). */
  private readonly src: Float32Array;
  private readonly weights: Float32Array;
  private static readonly W = 6; // head, earL, earR, tail, mouth, chest

  static async load(imageUrl: string, rigKey?: string, heightM = 0.55): Promise<SpriteRig> {
    const texture = await new THREE.TextureLoader().loadAsync(imageUrl);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const rig = rigKey ? RIGS[rigKey] : undefined;
    let meta: ArtMeta | undefined;
    if (rig) {
      try {
        const res = await fetch(imageUrl.replace(/\.\w+$/, '.json'));
        if (res.ok) meta = (await res.json()) as ArtMeta;
      } catch {
        // Ingen metadata: bilden står still.
      }
    }
    return new SpriteRig(texture, heightM, rig && meta ? { rig, meta } : undefined);
  }

  private constructor(
    texture: THREE.Texture,
    heightM: number,
    private readonly rigged?: { rig: RigDef; meta: ArtMeta },
  ) {
    const img = texture.image as HTMLImageElement;
    this.height = heightM;
    this.width = (heightM * img.width) / img.height;
    const seg = rigged ? SEGMENTS : 1;
    const geometry = new THREE.PlaneGeometry(this.width, this.height, seg, seg);
    geometry.translate(0, heightM / 2, 0); // fötterna i origo

    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.05,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(geometry),
      new THREE.LineBasicMaterial({ color: 0x00aaff, transparent: true, opacity: 0.35 }),
    );
    this.wire.visible = false;

    const uv = geometry.attributes.uv;
    this.src = new Float32Array(uv.count * 2);
    this.weights = new Float32Array(uv.count * SpriteRig.W);
    if (!rigged) return;

    const { rig, meta } = rigged;
    for (let i = 0; i < uv.count; i++) {
      const p = this.toSource(uv.getX(i), 1 - uv.getY(i));
      this.src[i * 2] = p.x;
      this.src[i * 2 + 1] = p.y;
      const w = this.weights.subarray(i * SpriteRig.W, (i + 1) * SpriteRig.W);
      w[0] = ramp(p.y, rig.headBand[1], rig.headBand[0]);
      rig.ears.slice(0, 2).forEach((ear, e) => {
        w[1 + e] =
          ramp(p.x, ear.x[1], ear.x[0]) * ramp(p.y, ear.top[0], ear.top[1]) * ramp(p.y, ear.bottom[1], ear.bottom[0]);
      });
      w[3] = tailWeight(p, rig.tail);
      w[4] = 1 - ramp(dist(p, rig.mouth), 0, rig.mouth.r);
      w[5] = 1 - ramp(dist(p, rig.chest), 0, rig.chest.r);
    }

    // Blinkning: inom ögonen ersätts bilden av pälsen ovanför, som ett ögonlock.
    const eyes = [0, 1].map((i) => {
      const e = rig.eyes[i];
      if (!e) return new THREE.Vector4(0, 0, 0, 0);
      const f = this.toOutput(e);
      return new THREE.Vector4(
        f.x,
        1 - f.y,
        (e.rx / meta.source.width) * meta.w,
        (e.ry / meta.source.height) * meta.h,
      );
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uEyes = { value: eyes };
      shader.uniforms.uBlink = this.uBlink;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform vec4 uEyes[2];\nuniform float uBlink;\nvoid main() {')
        .replace('#include <map_fragment>', BLINK_FRAGMENT);
    };
    material.customProgramCacheKey = () => 'sprite-rig-blink';
  }

  get animation(): ActorAnim {
    return this.anim;
  }

  /** Byt animation. Delarna glider mjukt över till den nya. */
  play(anim: ActorAnim): void {
    if (anim === this.anim) return;
    this.anim = anim;
    this.animT = 0;
  }

  showWire(on: boolean): void {
    this.wire.visible = on;
  }

  update(dt: number): void {
    if (!this.rigged) return;
    dt = Math.min(dt, 0.1);
    this.animT += dt;

    // Slumpvärde som byter mål ibland, och blinkningar då och då.
    this.wanderIn -= dt;
    if (this.wanderIn <= 0) {
      this.wanderTarget = Math.random() < 0.3 ? 0 : Math.random() * 2 - 1;
      this.wanderIn = 2 + Math.random() * 3;
    }
    this.wander += (this.wanderTarget - this.wander) * (1 - Math.exp(-dt * 3));
    this.blinkIn -= dt;
    if (this.blinkIn <= 0 && this.blinkT < 0) {
      this.blinkT = 0;
      this.blinkIn = 2 + Math.random() * 4;
    }
    let autoBlink = 0;
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      autoBlink = Math.sin(Math.min(1, this.blinkT / BLINK_S) * Math.PI);
      if (this.blinkT >= BLINK_S) this.blinkT = -1;
    }

    const target = { ...NEUTRAL, ...ANIMS[this.anim]({ t: this.animT, wander: this.wander }) };
    const k = 1 - Math.exp(-dt * FOLLOW);
    for (const key of Object.keys(target) as (keyof RigPose)[]) {
      this.pose[key] += (target[key] - this.pose[key]) * k;
    }
    this.uBlink.value = Math.max(this.pose.blink, autoBlink);
    this.deform();
  }

  private deform(): void {
    const { rig, meta } = this.rigged!;
    const P = this.pose;
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const feet = { x: meta.source.width / 2, y: meta.source.height };
    const sq = Math.max(0.5, P.squash);
    const p = { x: 0, y: 0 };

    for (let i = 0; i < pos.count; i++) {
      p.x = this.src[i * 2];
      p.y = this.src[i * 2 + 1];
      const w = this.weights.subarray(i * SpriteRig.W, (i + 1) * SpriteRig.W);

      if (w[3] > 0) rotate(p, rig.tail.base, P.tail * w[3]);
      rig.ears.slice(0, 2).forEach((ear, e) => {
        const value = e === 0 ? P.earL : P.earR;
        if (w[1 + e] > 0) rotate(p, ear.pivot, -ear.side * value * w[1 + e]);
      });
      p.y += P.pant * 14 * w[4];
      if (w[0] > 0) {
        rotate(p, rig.neck, P.tilt * w[0]);
        p.y += P.headDown * w[0];
      }
      if (w[5] > 0) {
        const s = 1 + 0.018 * P.breathe * w[5];
        p.x = rig.chest.x + (p.x - rig.chest.x) * s;
        p.y = rig.chest.y + (p.y - rig.chest.y) * s;
      }
      // Hela kroppen, runt fötterna.
      rotate(p, feet, P.lean);
      p.y = feet.y - (feet.y - p.y) * sq;
      p.x = feet.x + (p.x - feet.x) / Math.sqrt(sq) + P.sway;
      p.y -= P.lift;

      const f = this.toOutput(p);
      pos.setXY(i, (f.x - 0.5) * this.width, (1 - f.y) * this.height);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeBoundingSphere();
    this.lift = (P.lift / meta.source.height) * meta.h * this.height;
    if (this.wire.visible) {
      this.wire.geometry.dispose();
      this.wire.geometry = new THREE.WireframeGeometry(this.mesh.geometry);
    }
  }

  /** Från andel av den färdiga bilden (x åt höger, y nedåt) till källbildens pixlar. */
  private toSource(fx: number, fy: number): Pt {
    const { meta } = this.rigged!;
    return {
      x: ((fx - meta.x) / meta.w) * meta.source.width,
      y: ((fy - meta.y) / meta.h) * meta.source.height,
    };
  }

  private toOutput(p: Pt): Pt {
    const { meta } = this.rigged!;
    return {
      x: meta.x + (p.x / meta.source.width) * meta.w,
      y: meta.y + (p.y / meta.source.height) * meta.h,
    };
  }
}

/** 0 vid `from`, 1 vid `to`, mjuk övergång emellan (åt vilket håll som helst). */
function ramp(v: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function rotate(p: Pt, c: Pt, angle: number): void {
  if (angle === 0) return;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  p.x = c.x + dx * cos - dy * sin;
  p.y = c.y + dx * sin + dy * cos;
}

/** Svansen följer mer ju längre ut mot spetsen, och inte alls långt vid sidan av den. */
function tailWeight(p: Pt, tail: RigDef['tail']): number {
  const ax = tail.tip.x - tail.base.x;
  const ay = tail.tip.y - tail.base.y;
  const len2 = ax * ax + ay * ay;
  const dx = p.x - tail.base.x;
  const dy = p.y - tail.base.y;
  const along = (dx * ax + dy * ay) / len2;
  if (along <= 0) return 0;
  const side = Math.abs(dx * ay - dy * ax) / Math.sqrt(len2);
  return ramp(along, 0, 0.45) * (1 - ramp(side, tail.halfWidth, tail.halfWidth * 1.6));
}

/**
 * Ersätter three.js map_fragment: ögonlocket är pälsen ovanför ögat, som dras ner
 * över ögat när uBlink går mot 1, med en mörk kant (fransar) i underkanten.
 */
const BLINK_FRAGMENT = /* glsl */ `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  if ( uBlink > 0.01 ) {
    for ( int i = 0; i < 2; i++ ) {
      vec4 e = uEyes[ i ];
      if ( e.z <= 0.0 ) continue;
      vec2 d = ( vMapUv - e.xy ) / e.zw;
      float r2 = dot( d, d );
      if ( r2 >= 1.0 ) continue;
      // Lockets kant: sveper uppifrån och ner och blir en båge (‿) när ögat är stängt.
      float lid = mix( 1.0, -0.55, uBlink ) + 0.5 * uBlink * d.x * d.x;
      float cover = max( smoothstep( lid - 0.08, lid + 0.08, d.y ), step( 0.97, uBlink ) );
      cover *= 1.0 - smoothstep( 0.75, 1.0, r2 );
      vec2 furUv = vec2( e.x + d.x * e.z, e.y + e.w * ( 1.3 + 0.3 * d.y ) );
      vec4 fur = texture2D( map, furUv );
      fur.rgb *= 0.92;
      sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, fur.rgb, cover );
      float lash = ( 1.0 - smoothstep( 0.0, 0.14, abs( d.y - lid ) ) ) * ( 1.0 - smoothstep( 0.55, 0.9, r2 ) );
      sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, vec3( 0.22, 0.11, 0.05 ), lash * min( 1.0, uBlink * 2.5 ) * 0.85 );
    }
  }
  diffuseColor *= sampledDiffuseColor;
#endif
`;
