import * as THREE from 'three';

const APPEAR_S = 0.45;
const HOP_S = 0.6;
const HOP_HEIGHT_M = 0.25;

/**
 * Sammy som "pappfigur" (billboard): en plan bild som står på marken
 * och alltid vrider sig mot kameran runt Y-axeln.
 */
export class Sammy {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly sprite: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private appearT = 0;
  private hopT = -1;
  private time = 0;

  static async create(imageUrl: string, heightM = 0.55): Promise<Sammy> {
    const texture = await new THREE.TextureLoader().loadAsync(imageUrl);
    texture.colorSpace = THREE.SRGBColorSpace;
    const img = texture.image as HTMLImageElement;
    return new Sammy(texture, heightM, img.width / img.height);
  }

  private constructor(texture: THREE.Texture, heightM: number, aspect: number) {
    const geometry = new THREE.PlaneGeometry(heightM * aspect, heightM);
    geometry.translate(0, heightM / 2, 0); // fötterna i origo
    this.sprite = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide }),
    );
    this.body.add(this.sprite);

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

  placeAt(position: THREE.Vector3): void {
    this.object.position.copy(position);
    this.object.visible = true;
    this.appearT = 0;
    this.hopT = -1;
  }

  hide(): void {
    this.object.visible = false;
  }

  hop(): void {
    if (this.hopT < 0) this.hopT = 0;
  }

  isHitBy(raycaster: THREE.Raycaster): boolean {
    return this.placed && raycaster.intersectObject(this.sprite).length > 0;
  }

  update(dt: number, cameraPosition: THREE.Vector3): void {
    if (!this.placed) return;
    this.time += dt;

    // Vänd framsidan (+Z) mot kameran, bara runt Y.
    const dx = cameraPosition.x - this.object.position.x;
    const dz = cameraPosition.z - this.object.position.z;
    this.object.rotation.y = Math.atan2(dx, dz);

    // "Pop" när han dyker upp.
    this.appearT += dt;
    const scale = this.appearT < APPEAR_S ? easeOutBack(this.appearT / APPEAR_S) : 1;
    this.body.scale.setScalar(scale);
    this.shadow.scale.setScalar(scale);

    // Andas lite när han står still.
    this.body.scale.y *= 1 + 0.02 * Math.sin(this.time * 3);

    // Hopp: parabel, skuggan krymper i luften.
    let y = 0;
    if (this.hopT >= 0) {
      this.hopT += dt;
      const p = this.hopT / HOP_S;
      if (p >= 1) {
        this.hopT = -1;
      } else {
        y = 4 * HOP_HEIGHT_M * p * (1 - p);
      }
    }
    this.body.position.y = y;
    this.shadow.scale.multiplyScalar(1 - 0.5 * (y / HOP_HEIGHT_M));
  }
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
