import * as THREE from 'three';
import { Sammy } from './sammy';

export type ArPhase = 'searching' | 'ready' | 'placed';

/** Sammy ställs ut automatiskt när marken hittats stabilt på lagom avstånd. */
const AUTO_PLACE_MS = 700;
const AUTO_PLACE_MIN_M = 0.8;
const AUTO_PLACE_MAX_M = 4;

export interface ArOptions {
  /** Rot för DOM-overlayn under AR-sessionen. */
  overlay: HTMLElement;
  sammyUrl: string;
  onPhase: (phase: ArPhase) => void;
  onSammyTap?: () => void;
  onEnd: () => void;
}

export interface ArHandle {
  end: () => void;
  hop: () => void;
}

export async function isArSupported(): Promise<boolean> {
  try {
    return !!navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar'));
  } catch {
    return false;
  }
}

/** Måste anropas direkt från ett tryck (WebXR kräver användaraktivering). */
export async function startAr(opts: ArOptions): Promise<ArHandle> {
  const xr = navigator.xr;
  if (!xr) throw new Error('WebXR saknas i den här webbläsaren.');

  const sammyPromise = Sammy.create(opts.sammyUrl);
  const session = await xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay'],
    domOverlay: { root: opts.overlay },
  });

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

  const sammy = await sammyPromise;
  scene.add(sammy.object);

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

  const place = () => {
    sammy.placeAt(new THREE.Vector3().setFromMatrixPosition(reticle.matrix));
    reticle.visible = false;
    setPhase('placed');
  };

  // Tryck: på Sammy → callback, annars ställ Sammy där ringen är.
  const raycaster = new THREE.Raycaster();
  const rayMatrix = new THREE.Matrix4();
  session.addEventListener('select', (event) => {
    if (!sammy.placed) {
      if (reticle.visible) place();
      return;
    }
    const pose = event.frame.getPose(event.inputSource.targetRaySpace, refSpace);
    if (!pose) return;
    rayMatrix.fromArray(pose.transform.matrix);
    raycaster.set(
      new THREE.Vector3().setFromMatrixPosition(rayMatrix),
      new THREE.Vector3(0, 0, -1).transformDirection(rayMatrix),
    );
    if (sammy.isHitBy(raycaster)) opts.onSammyTap?.();
  });

  const cameraPosition = new THREE.Vector3();
  const hitPosition = new THREE.Vector3();
  let stableSince: number | null = null;
  const timer = new THREE.Timer();
  renderer.setAnimationLoop((time, frame) => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);

    if (frame) {
      const viewerPose = frame.getViewerPose(refSpace);
      if (viewerPose) {
        const p = viewerPose.transform.position;
        cameraPosition.set(p.x, p.y, p.z);
      }

      if (!sammy.placed) {
        const hitPose = frame.getHitTestResults(hitTestSource)[0]?.getPose(refSpace);
        reticle.visible = !!hitPose;
        if (hitPose) {
          reticle.matrix.fromArray(hitPose.transform.matrix);
          hitPosition.setFromMatrixPosition(reticle.matrix);
          const dx = hitPosition.x - cameraPosition.x;
          const dz = hitPosition.z - cameraPosition.z;
          const horizontal = Math.hypot(dx, dz);
          if (horizontal >= AUTO_PLACE_MIN_M && horizontal <= AUTO_PLACE_MAX_M) {
            stableSince ??= time;
            if (time - stableSince > AUTO_PLACE_MS) place();
          } else {
            stableSince = null;
          }
        } else {
          stableSince = null;
        }
        if (!sammy.placed) setPhase(hitPose ? 'ready' : 'searching');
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
    opts.onEnd();
  });

  return {
    end: () => void session.end().catch(() => undefined),
    hop: () => sammy.hop(),
  };
}
