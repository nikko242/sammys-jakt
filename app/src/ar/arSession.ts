import * as THREE from 'three';
import type { ActorAnim } from '../model';
import { Sammy } from './sammy';

export type ArPhase = 'searching' | 'placed';

/** Sammy springer in så här snart kameran har en position. */
const INSTANT_PLACE_MS = 400;
/** Avstånd framför kameran där Sammy ställs. */
const PLACE_DISTANCE_M = 2;
/** Uppskattad telefonhöjd över marken när local-floor saknas. */
const ASSUMED_PHONE_HEIGHT_M = 1.3;
/** Hit-test-träffar som räknas som "marken vid Sammy". */
const GROUND_MIN_M = 0.6;
const GROUND_MAX_M = 5;

export interface ArOptions {
  /** Rot för DOM-overlayn under AR-sessionen. */
  overlay: HTMLElement;
  sammyUrl: string;
  /** Rigg för bilden (src/characters/rigs.ts), så att Sammy rör sig. */
  sammyRig?: string;
  onPhase: (phase: ArPhase) => void;
  onSammyTap?: () => void;
  onEnd: () => void;
}

export interface ArHandle {
  end: () => void;
  hop: () => void;
  play: (anim: ActorAnim) => void;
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

  const sammyPromise = Sammy.create(opts.sammyUrl, opts.sammyRig);
  const session = await xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay', 'local-floor'],
    domOverlay: { root: opts.overlay },
  });
  const enabled = (session as XRSession & { enabledFeatures?: readonly string[] }).enabledFeatures;
  const hasFloor = !!enabled?.includes('local-floor');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType(hasFloor ? 'local-floor' : 'local');
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 50);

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

  // Tryck på Sammy → callback.
  const raycaster = new THREE.Raycaster();
  const rayMatrix = new THREE.Matrix4();
  session.addEventListener('select', (event) => {
    if (!sammy.placed) return;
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
  const cameraMatrix = new THREE.Matrix4();
  const hitPosition = new THREE.Vector3();
  let firstPoseAt: number | null = null;
  let groundFound = false;

  /** Ställ Sammy 2 m framför kameran på uppskattat golv, inspringande från sidan. */
  const placeEstimated = () => {
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(cameraMatrix).setY(0);
    if (forward.lengthSq() < 1e-4) forward.set(0, 0, -1);
    forward.normalize();
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const groundY = hasFloor ? 0 : cameraPosition.y - ASSUMED_PHONE_HEIGHT_M;
    const spot = cameraPosition.clone().addScaledVector(forward, PLACE_DISTANCE_M).setY(groundY);
    const from = spot.clone().addScaledVector(right, 1.8);
    sammy.placeAt(spot, from);
    setPhase('placed');
  };

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((time, frame) => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);

    if (frame) {
      const viewerPose = frame.getViewerPose(refSpace);
      if (viewerPose) {
        cameraMatrix.fromArray(viewerPose.transform.matrix);
        cameraPosition.setFromMatrixPosition(cameraMatrix);
        firstPoseAt ??= time;
        if (!sammy.placed && time - firstPoseAt > INSTANT_PLACE_MS) placeEstimated();
      }

      // Justera golvhöjden när hit-test hittar riktig mark på rimligt avstånd.
      if (sammy.placed && !groundFound) {
        const hitPose = frame.getHitTestResults(hitTestSource)[0]?.getPose(refSpace);
        if (hitPose) {
          hitPosition.set(hitPose.transform.position.x, hitPose.transform.position.y, hitPose.transform.position.z);
          const horizontal = Math.hypot(hitPosition.x - cameraPosition.x, hitPosition.z - cameraPosition.z);
          if (horizontal >= GROUND_MIN_M && horizontal <= GROUND_MAX_M && hitPosition.y < cameraPosition.y - 0.3) {
            sammy.setGroundY(hitPosition.y);
            groundFound = true;
          }
        }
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
    play: (anim) => sammy.play(anim),
  };
}
