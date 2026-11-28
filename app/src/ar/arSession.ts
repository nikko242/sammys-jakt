import * as THREE from 'three';
import { Sammy } from './sammy';
import { pick, speak } from '../speech';

const GREETINGS = ['Voff! Hej, jag är Sammy!', 'Voff voff! Där är du ju!'];
const TAP_LINES = ['Voff!', 'Hihi, det kittlas!', 'Ska vi leta julklappar?', 'Voff voff!'];

export type ArPhase = 'searching' | 'ready' | 'placed';

export interface ArOptions {
  overlay: HTMLElement;
  sammyUrl: string;
  onPhase: (phase: ArPhase) => void;
  onEnd: () => void;
}

export interface ArHandle {
  end: () => void;
  moveSammy: () => void;
}

export async function isArSupported(): Promise<boolean> {
  return !!navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar'));
}

export async function startAr(opts: ArOptions): Promise<ArHandle> {
  const xr = navigator.xr;
  if (!xr) throw new Error('WebXR saknas i den här webbläsaren.');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 50);

  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.15, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  const sammy = await Sammy.create(opts.sammyUrl);
  scene.add(sammy.object);

  const session = await xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay'],
    domOverlay: { root: opts.overlay },
  });
  await renderer.xr.setSession(session);

  const refSpace = renderer.xr.getReferenceSpace();
  if (!refSpace) throw new Error('Kunde inte skapa referensrymd.');
  const viewerSpace = await session.requestReferenceSpace('viewer');
  const hitTestSource = await session.requestHitTestSource?.({ space: viewerSpace });
  if (!hitTestSource) throw new Error('Hit-test stöds inte.');

  let phase: ArPhase | null = null;
  const setPhase = (next: ArPhase) => {
    if (next !== phase) {
      phase = next;
      opts.onPhase(next);
    }
  };
  setPhase('searching');

  // Tryck: på Sammy → hopp, annars ställ Sammy där ringen är.
  const raycaster = new THREE.Raycaster();
  const rayMatrix = new THREE.Matrix4();
  session.addEventListener('select', (event) => {
    if (sammy.placed) {
      const pose = event.frame.getPose(event.inputSource.targetRaySpace, refSpace);
      if (pose) {
        rayMatrix.fromArray(pose.transform.matrix);
        const origin = new THREE.Vector3().setFromMatrixPosition(rayMatrix);
        const direction = new THREE.Vector3(0, 0, -1).transformDirection(rayMatrix);
        raycaster.set(origin, direction);
        if (sammy.isHitBy(raycaster)) {
          sammy.hop();
          speak(pick(TAP_LINES));
        }
      }
      return;
    }
    if (reticle.visible) {
      sammy.placeAt(new THREE.Vector3().setFromMatrixPosition(reticle.matrix));
      reticle.visible = false;
      setPhase('placed');
      speak(pick(GREETINGS));
    }
  });

  const cameraPosition = new THREE.Vector3();
  const timer = new THREE.Timer();
  renderer.setAnimationLoop((_time, frame) => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);

    if (frame) {
      const viewerPose = frame.getViewerPose(refSpace);
      if (viewerPose) {
        const p = viewerPose.transform.position;
        cameraPosition.set(p.x, p.y, p.z);
      }

      if (!sammy.placed) {
        const hit = frame.getHitTestResults(hitTestSource)[0];
        const hitPose = hit?.getPose(refSpace);
        reticle.visible = !!hitPose;
        if (hitPose) reticle.matrix.fromArray(hitPose.transform.matrix);
        setPhase(hitPose ? 'ready' : 'searching');
      }
    }

    sammy.update(dt, cameraPosition);
    renderer.render(scene, camera);
  });

  session.addEventListener('end', () => {
    renderer.setAnimationLoop(null);
    hitTestSource.cancel();
    renderer.domElement.remove();
    renderer.dispose();
    speechSynthesis?.cancel();
    opts.onEnd();
  });

  return {
    end: () => void session.end(),
    moveSammy: () => {
      sammy.hide();
      setPhase('searching');
    },
  };
}
