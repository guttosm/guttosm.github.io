import {
  type BufferGeometry,
  ExtrudeGeometry,
  type Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NoToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Shape,
  type Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Hang } from '../utils/drop';

/** What the 3D pictures share: the look of the material, the frame, the loop and the clean-up. */

export const LAVENDER = '#a988f2';
export const VIOLET = '#6a2bec';
export const CYAN = '#22e4f5';

/** The cursor, seen from a picture. */
export interface Pointer {
  /** Distance from the picture's centre; 1 is half a screen away. */
  x: number;
  y: number;
  /** Position inside the picture, from -1 to 1. Down is positive. */
  u: number;
  v: number;
}

export interface PictureScene {
  /** Follows the cursor. Returns true when it is on something that can be grabbed. */
  point(pointer: Pointer): boolean;
  /** The cursor left the window. */
  leave(): void;
  grab?(pointer: Pointer): boolean;
  release?(): void;
  resize(width: number, height: number): void;
  setRunning(running: boolean): void;
  dispose(): void;
}

/** Builds a scene on a canvas and draws its first frame. Throws when the browser can't run it. */
export type CreateScene = (
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  /**
   * Called once, after the first frames: false if they ran below about 22 a second. Until then the scene
   * stays in the pose of its picture, so it can be tried out of sight and then take the picture's place.
   */
  onChecked: (smooth: boolean) => void,
  /** How its picture hangs right now, for a scene that drops and sways along. */
  hanging?: () => Hang,
) => PictureScene;

export const clamp = (value: number, limit = 1) => Math.max(-limit, Math.min(limit, value));

/** The first frames compile shaders, so only the ones after them count towards the speed check. */
const WARM_UP_FRAMES = 10;
const CHECKED_FRAMES = 40;
const SLOW_FRAME_MS = 45;

interface Framing {
  /** Size of the picture in scene units, fitted inside the canvas like object-fit: contain. */
  width: number;
  height: number;
  center: Vector3;
  /** Unit vector from the centre to the camera. */
  direction: Vector3;
  distance: number;
}

export function createStage(...[canvas, width, height, onChecked]: Parameters<CreateScene>) {
  // Software rendering would be slower than the picture is worth
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    failIfMajorPerformanceCaveat: true,
  });
  // Keeps the site's own purples instead of a film look
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(resource: T): T => {
    disposables.push(resource);
    return resource;
  };

  const room = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = keep(pmrem.fromScene(room, 0.04)).texture;
  scene.environmentIntensity = 0.3;
  room.dispose();
  pmrem.dispose();

  const gloss = (color: string, roughness = 0.35) =>
    keep(new MeshPhysicalMaterial({ color, roughness, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
  const flat = (color: string) => keep(new MeshBasicMaterial({ color, toneMapped: false }));

  /** A rounded slab lying in the x/y plane, `depth` thick, with softened edges. */
  const slab = (w: number, h: number, depth: number, radius: number, bevel: number) => {
    const x = w / 2 - bevel;
    const y = h / 2 - bevel;
    const r = Math.max(0.001, radius - bevel);
    const shape = new Shape()
      .moveTo(-x + r, -y)
      .lineTo(x - r, -y)
      .absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
      .lineTo(x, y - r)
      .absarc(x - r, y - r, r, 0, Math.PI / 2, false)
      .lineTo(-x + r, y)
      .absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
      .lineTo(-x, -y + r)
      .absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
    const geometry = new ExtrudeGeometry(shape, {
      depth: depth - bevel * 2,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 5,
      curveSegments: 14,
    });
    geometry.translate(0, 0, bevel);
    return keep(geometry);
  };

  const add = (parent: Group, geometry: BufferGeometry, material: Material | Material[], shadows = true) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    parent.add(mesh);
    return mesh;
  };

  /**
   * Frames the scene, draws it once and returns the controls for running it. `update` moves things by
   * `dt` seconds and returns false when nothing changed, so a still picture costs nothing to show. `now`
   * is the frame's own time, the one the browser's animations go by.
   */
  const run = (framing: Framing, update: (dt: number, now: number) => boolean) => {
    const camera = new PerspectiveCamera(14, 1, 1, framing.distance * 3);
    camera.position.copy(framing.center).addScaledVector(framing.direction, framing.distance);
    camera.lookAt(framing.center);

    let running = false;
    let frame = 0;
    let last = 0;
    let frames = 0;
    let checkFrom = 0;

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (frames < WARM_UP_FRAMES + CHECKED_FRAMES) {
        update(0, now);
        renderer.render(scene, camera);
        // Out of sight, the browser would put the work off until the scene is shown
        renderer.getContext().flush();
      } else if (update(Math.min(0.05, (now - last) / 1000), now)) renderer.render(scene, camera);
      last = now;
      frames++;
      if (frames === WARM_UP_FRAMES) checkFrom = now;
      if (frames === WARM_UP_FRAMES + CHECKED_FRAMES) onChecked(now - checkFrom <= CHECKED_FRAMES * SLOW_FRAME_MS);
    };

    const resize = (nextWidth: number, nextHeight: number) => {
      if (nextWidth === 0 || nextHeight === 0) return;
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
      renderer.setSize(nextWidth, nextHeight, false);
      camera.aspect = nextWidth / nextHeight;
      const visible = Math.max(framing.height, framing.width / camera.aspect);
      camera.fov = (Math.atan(visible / 2 / framing.distance) * 360) / Math.PI;
      camera.updateProjectionMatrix();
      // Resizing clears the canvas
      update(0, performance.now());
      renderer.render(scene, camera);
    };
    resize(width, height);

    return {
      resize,
      setRunning(next: boolean) {
        if (next === running) return;
        running = next;
        cancelAnimationFrame(frame);
        if (running) {
          // A pause would look like a slow frame
          if (frames < WARM_UP_FRAMES + CHECKED_FRAMES) frames = 0;
          last = performance.now();
          frame = requestAnimationFrame(loop);
        }
      },
      dispose() {
        cancelAnimationFrame(frame);
        disposables.forEach((resource) => resource.dispose());
        renderer.dispose();
        // Browsers allow only a few live contexts, and a page can be visited many times
        renderer.forceContextLoss();
      },
    };
  };

  return { scene, keep, gloss, flat, slab, add, run };
}
