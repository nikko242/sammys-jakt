import * as THREE from 'three';
import type { ActorAnim } from '../model';
import { SpriteRig } from './spriteRig';

/** Marginal runt figuren för lyft, lutning och svans (andel av höjden). */
const PAD_X = 0.12;
const PAD_TOP = 0.16;
const PAD_BOTTOM = 0.02;

/**
 * En riggad figur i en egen canvas, för vanliga skärmar (t.ex. mellanspelen).
 * Canvasen kan stylas och animeras med CSS som en bild. Kom ihåg dispose().
 */
export class RigView {
  readonly canvas = document.createElement('canvas');
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera();
  private readonly resizeObserver: ResizeObserver;
  private rig?: SpriteRig;
  private anim: ActorAnim = 'idle';
  private disposed = false;

  constructor(imageUrl: string, rigKey: string | undefined, alt: string) {
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', alt);
    this.canvas.style.aspectRatio = '0.8';
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);

    void SpriteRig.load(imageUrl, rigKey, 1).then((rig) => {
      if (this.disposed) return;
      this.rig = rig;
      rig.play(this.anim);
      this.scene.add(rig.mesh);
      const w = rig.width / 2 + PAD_X;
      Object.assign(this.camera, { left: -w, right: w, top: 1 + PAD_TOP, bottom: -PAD_BOTTOM, near: -10, far: 10 });
      this.camera.updateProjectionMatrix();
      this.canvas.style.aspectRatio = String((2 * w) / (1 + PAD_TOP + PAD_BOTTOM));
      this.resize();
    });

    let last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = (now - last) / 1000;
      last = now;
      if (!this.rig || this.canvas.hidden) return;
      this.rig.update(dt);
      this.renderer.render(this.scene, this.camera);
    });
  }

  play(anim: ActorAnim): void {
    this.anim = anim;
    this.rig?.play(anim);
  }

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.renderer.dispose();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (w > 0 && h > 0) this.renderer.setSize(w, h, false);
  }
}
