import {
  AmbientLight,
  CanvasTexture,
  Color,
  CurvePath,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LineCurve3,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NoToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  QuadraticBezierCurve3,
  Scene,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/*
 * The hero's server in real 3D, posed and framed like hero-server.webp so it can take the picture's
 * place. It turns towards the cursor, the units part when the cursor is over it, and events travel
 * along the cables and light up the unit they reach.
 */

const LAVENDER = '#a988f2';
const TILE = '#d6c0ff'; // lighter, because the tiles stand upright and catch less light
const VIOLET = '#6a2bec';
const PANEL = '#26087e';
const INK = '#4412a6';
const CYAN = '#22e4f5';

/** Size of the picture's frame in scene units, and the point at its centre. */
const FRAME = { width: 6.34, height: 4.75 };
const CENTER = new Vector3(-0.065, 0.88, 0.065);
const DISTANCE = 20;
const ELEVATION = Math.atan(1 / Math.SQRT2);

const UNIT = { height: 0.66, pitch: 0.87, bottom: 0.05 };
/** How far each unit lifts, bottom to top, when the cursor is over the server. */
const LIFT = [0, 0.13, 0.32];

/** Farthest the server turns towards the cursor, in radians. */
const TURN = { yaw: 0.38, pitch: 0.16 };

const EVENT_SECONDS = 1.5;
const EVENT_EVERY = 2.7;

const ICONS = {
  code: 'M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16',
  database: 'M5 6a7 2.6 0 0 0 14 0a7 2.6 0 0 0-14 0v12a7 2.6 0 0 0 14 0V6M5 10a7 2.6 0 0 0 14 0M5 14a7 2.6 0 0 0 14 0',
  cloud: 'M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
} as const;

function gearPath(): string {
  const teeth = 8;
  const points: string[] = [];
  for (let i = 0; i < teeth; i++) {
    [
      [-0.3, 7],
      [-0.19, 9.6],
      [0.19, 9.6],
      [0.3, 7],
    ].forEach(([offset, radius]) => {
      const angle = ((i + offset) / teeth) * Math.PI * 2;
      points.push(`${12 + Math.cos(angle) * radius} ${12 + Math.sin(angle) * radius}`);
    });
  }
  return `M${points.join('L')}ZM15 12a3 3 0 1 0-6 0a3 3 0 0 0 6 0Z`;
}

export interface ServerScene {
  /** Cursor position relative to the centre of the picture; 1 is half a screen away. */
  point(x: number, y: number, over: boolean): void;
  resize(width: number, height: number): void;
  setRunning(running: boolean): void;
  dispose(): void;
}

/** The first frames compile shaders, so only the ones after them count towards the speed check. */
const WARM_UP_FRAMES = 10;
const CHECKED_FRAMES = 40;
const SLOW_FRAME_MS = 45;

/**
 * Builds the scene on a canvas and draws its first frame. Throws when the browser can't run it, and
 * calls `onSlow` once if it turns out to run below about 22 frames a second.
 */
export function createServerScene(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  onSlow: () => void,
): ServerScene {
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
  const camera = new PerspectiveCamera(14, 1, 1, 60);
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

  const lavender = gloss(LAVENDER);
  const violet = gloss(VIOLET);
  const tileFace = gloss(TILE);
  const panel = keep(new MeshPhysicalMaterial({ color: PANEL, roughness: 0.8 }));
  const vent = gloss('#7d55e6');
  const glow = flat(CYAN);
  const halo = keep(new MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.13, depthWrite: false }));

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

  const add = (parent: Group, geometry: Mesh['geometry'], material: Material | Material[], shadows = true) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    parent.add(mesh);
    return mesh;
  };

  const iconGeometry = keep(new PlaneGeometry(1, 1));
  const icon = (parent: Group, path: string, size: number) => {
    const image = document.createElement('canvas');
    image.width = image.height = 256;
    const context = image.getContext('2d');
    if (context) {
      context.scale(256 / 24, 256 / 24);
      context.strokeStyle = INK;
      context.lineWidth = 1.7;
      context.lineCap = context.lineJoin = 'round';
      context.stroke(new Path2D(path));
    }
    const map = keep(new CanvasTexture(image));
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const mesh = add(
      parent,
      iconGeometry,
      keep(new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })),
      false,
    );
    mesh.scale.setScalar(size);
    return mesh;
  };

  // From the middle of the picture to the camera
  const direction = new Vector3(Math.cos(ELEVATION) / Math.SQRT2, Math.sin(ELEVATION), Math.cos(ELEVATION) / Math.SQRT2);

  // Everything turns around the middle of the picture
  const pivot = new Group();
  pivot.position.copy(CENTER);
  const model = new Group();
  model.position.copy(CENTER).negate();
  pivot.add(model);
  scene.add(pivot);

  // Plinth, with a line of light around its top edge
  const plinth = add(model, slab(2.78, 2.78, 0.36, 0.42, 0.06), [lavender, vent]);
  plinth.rotation.x = -Math.PI / 2;
  plinth.position.y = -0.36;
  const edge = add(model, slab(2.72, 2.72, 0.03, 0.4, 0.012), glow, false);
  edge.rotation.x = -Math.PI / 2;
  edge.position.y = -0.026;
  const plinthTop = add(model, slab(2.66, 2.66, 0.03, 0.38, 0.012), lavender);
  plinthTop.rotation.x = -Math.PI / 2;
  plinthTop.position.y = -0.018;

  // The three units
  const bodyGeometry = slab(2, 2, UNIT.height, 0.3, 0.055);
  const panelGeometry = slab(1.52, 0.46, 0.05, 0.08, 0.02);
  const ventGeometry = slab(0.58, 0.07, 0.04, 0.034, 0.014);
  const ledGeometry = keep(new SphereGeometry(0.048, 18, 12));
  const units = LIFT.map((_, index) => {
    const unit = new Group();
    const body = add(unit, bodyGeometry, [lavender, violet]);
    body.rotation.x = -Math.PI / 2;
    const front = add(unit, panelGeometry, panel);
    front.position.set(0, UNIT.height / 2, 0.98);
    [0.07, -0.07].forEach((y) => {
      const line = add(unit, ventGeometry, vent, false);
      line.position.set(-0.38, UNIT.height / 2 + y, 1.02);
    });
    const light = keep(new MeshBasicMaterial({ color: CYAN, toneMapped: false }));
    [0.3, 0.45, 0.6].forEach((x) => {
      const led = add(unit, ledGeometry, light, false);
      led.position.set(x, UNIT.height / 2, 1.035);
      led.scale.z = 0.45;
    });
    unit.position.y = UNIT.bottom + index * UNIT.pitch;
    model.add(unit);
    return { group: unit, light, flash: 0 };
  });
  const code = icon(units[2].group, ICONS.code, 1.05);
  // Lies flat and reads left to right on the screen
  code.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  code.position.y = UNIT.height + 0.004;

  // The services around it. Points are [s, y] on the plane that faces the camera, where x = s and z = -s
  const tileGeometry = slab(1, 1, 0.2, 0.25, 0.05);
  const at = ([s, y]: readonly [number, number]) => new Vector3(s, y, -s);
  const SERVICES = [
    { icon: ICONS.database, tile: [-1.46, 2.5], cable: [[-1.46, 2.1], [-1.46, 1.5], [-0.9, 1.2]], unit: 1 },
    { icon: ICONS.cloud, tile: [-1.66, 0.12], cable: [[-1.6, 0.25], [-1.2, 0.55], [-0.9, 0.55]], unit: 0 },
    { icon: gearPath(), tile: [1.58, 1.37], cable: [[1.4, 1.26], [1.1, 1.26], [1.1, 0.48], [0.9, 0.48]], unit: 0 },
  ] as const;

  const eventGeometry = keep(new SphereGeometry(0.06, 16, 12));
  const eventMaterial = flat('#e8feff');
  const cables = SERVICES.map((service, index) => {
    const tile = new Group();
    add(tile, tileGeometry, [tileFace, lavender]);
    icon(tile, service.icon, 0.66).position.z = 0.204;
    // Turned a little to the visitor, and moved straight towards them so its cable plugs in behind it
    tile.rotation.y = 0.3;
    tile.position.copy(at(service.tile)).addScaledVector(direction, 0.45);
    model.add(tile);

    // Straight runs joined by rounded bends
    const points = service.cable.map(at);
    const path = new CurvePath<Vector3>();
    let from = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      const corner = points[i];
      const bend = Math.min(0.24, corner.distanceTo(points[i - 1]) / 2, corner.distanceTo(points[i + 1]) / 2);
      const before = corner.clone().add(points[i - 1].clone().sub(corner).setLength(bend));
      const after = corner.clone().add(points[i + 1].clone().sub(corner).setLength(bend));
      path.add(new LineCurve3(from, before));
      path.add(new QuadraticBezierCurve3(before, corner, after));
      from = after;
    }
    path.add(new LineCurve3(from, points[points.length - 1]));
    add(model, keep(new TubeGeometry(path as never, 72, 0.03, 10)), glow, false);
    add(model, keep(new TubeGeometry(path as never, 72, 0.075, 12)), halo, false);

    const event = add(model, eventGeometry, eventMaterial, false);
    event.visible = false;
    return { path, event, unit: units[service.unit], offset: index * (EVENT_EVERY / SERVICES.length), arrived: true };
  });

  // Key light from the upper left, cyan and pink rims from the sides like the picture
  const key = new DirectionalLight('#ffffff', 2.4);
  key.position.set(-1.2, 8, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 16 });
  scene.add(key, new AmbientLight('#b9a5ff', 0.9));
  const cyanRim = new PointLight(CYAN, 12, 9);
  cyanRim.position.set(-3, 1.6, 0.6);
  const pinkRim = new PointLight('#ff3fc0', 20, 9);
  pinkRim.position.set(2.6, 2.6, -2.2);
  scene.add(cyanRim, pinkRim);

  camera.position.copy(CENTER).addScaledVector(direction, DISTANCE);
  camera.lookAt(CENTER);

  const target = { yaw: 0, pitch: 0, over: 0 };
  const pose = { yaw: 0, pitch: 0, over: 0 };
  const base = new Color(CYAN);
  const white = new Color('#ffffff');
  let running = false;
  let frame = 0;
  let last = 0;
  let time = 0;

  const draw = (dt: number) => {
    time += dt;
    const ease = 1 - Math.exp(-dt * 6);
    pose.yaw += (target.yaw - pose.yaw) * ease;
    pose.pitch += (target.pitch - pose.pitch) * ease;
    pose.over += (target.over - pose.over) * ease;

    // Yaw around the vertical, pitch around the screen's horizontal
    pivot.rotation.set(0, 0, 0);
    pivot.rotateOnWorldAxis(Y_AXIS, pose.yaw);
    pivot.rotateOnWorldAxis(SCREEN_X, pose.pitch);
    units.forEach((unit, index) => {
      unit.group.position.y = UNIT.bottom + index * UNIT.pitch + LIFT[index] * pose.over;
      unit.flash *= Math.exp(-dt * 3.5);
      unit.light.color.copy(base).lerp(white, unit.flash);
    });
    cables.forEach((cable) => {
      const progress = ((time + cable.offset) % EVENT_EVERY) / EVENT_SECONDS;
      const travelling = progress < 1;
      cable.event.visible = travelling;
      if (travelling) {
        cable.arrived = false;
        cable.path.getPointAt(progress, cable.event.position);
      } else if (!cable.arrived) {
        cable.arrived = true;
        cable.unit.flash = 1;
      }
    });
    renderer.render(scene, camera);
  };

  let frames = 0;
  let checkFrom = 0;

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    draw(Math.min(0.05, (now - last) / 1000));
    last = now;
    frames++;
    if (frames === WARM_UP_FRAMES) checkFrom = now;
    if (frames === WARM_UP_FRAMES + CHECKED_FRAMES && now - checkFrom > CHECKED_FRAMES * SLOW_FRAME_MS) onSlow();
  };

  const resize = (nextWidth: number, nextHeight: number) => {
    if (nextWidth === 0 || nextHeight === 0) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(nextWidth, nextHeight, false);
    // Fit the picture's frame inside the canvas, like object-fit: contain
    camera.aspect = nextWidth / nextHeight;
    const visible = Math.max(FRAME.height, FRAME.width / camera.aspect);
    camera.fov = (Math.atan(visible / 2 / DISTANCE) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    if (!running) draw(0);
  };
  resize(width, height);

  return {
    point(x, y, over) {
      const clamp = (value: number) => Math.max(-1, Math.min(1, value));
      target.yaw = clamp(x) * TURN.yaw;
      target.pitch = clamp(y) * TURN.pitch;
      target.over = over ? 1 : 0;
    },
    resize,
    setRunning(next) {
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
      key.dispose();
      renderer.dispose();
      // Browsers allow only a few live contexts, and the home page can be visited many times
      renderer.forceContextLoss();
    },
  };
}

const Y_AXIS = new Vector3(0, 1, 0);
const SCREEN_X = new Vector3(1, 0, -1).normalize();
