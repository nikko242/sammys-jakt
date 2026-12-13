import * as THREE from 'three';
import { ANIMS } from '../characters/anims';
import { SpriteRig } from '../characters/spriteRig';
import { characterImage } from '../content/characters';
import { INTERLUDES } from '../content/interludes';
import { runInterlude } from '../interludes/runner';
import type { ActorAnim } from '../model';

const LABELS: Record<ActorAnim, string> = {
  idle: 'Väntar',
  sniff: 'Nosar',
  jump: 'Hoppar',
  run: 'Springer',
  spin: 'Snurrar',
  hide: 'Rädd',
  shake: 'Skakar',
  sleep: 'Sover',
};

/**
 * ?lab: prova Sammys animationer på datorn eller telefonen, utan AR.
 * Rutnätet visar hur bilden böjs; justera punkterna i src/characters/rigs.ts.
 */
export function labScreen(root: HTMLElement): () => void {
  // Startläge från adressen, t.ex. ?lab&anim=sleep&wire&nohat
  const q = new URLSearchParams(location.search);
  let anim: ActorAnim = (q.get('anim') as ActorAnim) in ANIMS ? (q.get('anim') as ActorAnim) : 'idle';
  root.innerHTML = `
    <section class="lab">
      <div class="lab-stage"></div>
      <div class="lab-controls">
        ${(Object.keys(ANIMS) as ActorAnim[])
          .map((a) => `<button class="pill" data-anim="${a}">${LABELS[a]}</button>`)
          .join('')}
        <label class="pill"><input type="checkbox" data-opt="jul" ${q.has('nohat') ? '' : 'checked'} /> Luva</label>
        <button class="pill" data-act="interlude">Mellanspel</button>
        <label class="pill"><input type="checkbox" data-opt="wire" ${q.has('wire') ? 'checked' : ''} /> Rutnät</label>
      </div>
      <div class="stage" hidden></div>
    </section>`;
  const stage = root.querySelector<HTMLElement>('.lab-stage')!;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 20);
  camera.position.set(0, 0.32, 1.25);
  camera.lookAt(0, 0.26, 0);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.2, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }),
  );
  shadow.scale.set(1, 1, 0.35);
  scene.add(shadow);

  let rig: SpriteRig | undefined;
  let loading = 0;
  const load = async (jul: boolean) => {
    const n = ++loading;
    const next = await SpriteRig.load(characterImage('sammy', 'sit', jul ? 'jul' : undefined), 'sammy/sit');
    if (n !== loading) return;
    if (rig) scene.remove(rig.mesh, rig.wire);
    rig = next;
    rig.play(anim);
    rig.showWire(root.querySelector<HTMLInputElement>('[data-opt="wire"]')!.checked);
    scene.add(rig.mesh, rig.wire);
  };
  void load(!q.has('nohat'));

  const resize = () => {
    const { width, height } = stage.getBoundingClientRect();
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Hela Sammy ska synas även på smal skärm.
    camera.position.z = Math.max(1.25, 1.0 / camera.aspect);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const setActive = () =>
    root.querySelectorAll<HTMLElement>('[data-anim]').forEach((b) => b.classList.toggle('on', b.dataset.anim === anim));
  setActive();
  // Mellanspel i tur och ordning (?lab&interlude=<nr> startar ett direkt).
  const stageEl = root.querySelector<HTMLElement>('.stage')!;
  let next = Number(q.get('interlude') ?? 0);
  let running: AbortController | undefined;
  const playInterlude = () => {
    if (running) return;
    running = new AbortController();
    const it = INTERLUDES[next++ % INTERLUDES.length];
    const jul = root.querySelector<HTMLInputElement>('[data-opt="jul"]')!.checked;
    void runInterlude(it, { stage: stageEl, addRewards: () => {}, skin: jul ? 'jul' : undefined, signal: running.signal })
      .catch(() => {})
      .finally(() => (running = undefined));
  };
  if (q.has('interlude')) playInterlude();

  root.onclick = (e) => {
    if ((e.target as Element).closest('[data-act="interlude"]')) playInterlude();
    const a = (e.target as Element).closest<HTMLElement>('[data-anim]')?.dataset.anim as ActorAnim | undefined;
    if (a) {
      anim = a;
      rig?.play(a);
      setActive();
    }
  };
  root.onchange = (e) => {
    const input = e.target as HTMLInputElement;
    if (input.dataset.opt === 'jul') void load(input.checked);
    if (input.dataset.opt === 'wire') rig?.showWire(input.checked);
  };

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = (now - last) / 1000;
    last = now;
    if (rig) {
      rig.update(dt);
      const s = 1 - 0.5 * Math.min(1, rig.lift / 0.12);
      shadow.scale.set(s, 1, 0.35 * s);
    }
    renderer.render(scene, camera);
  });

  return () => {
    running?.abort();
    renderer.setAnimationLoop(null);
    window.removeEventListener('resize', resize);
    renderer.dispose();
  };
}
