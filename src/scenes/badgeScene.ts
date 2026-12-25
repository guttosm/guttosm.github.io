import {
  AmbientLight,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Path,
  PlaneGeometry,
  PointLight,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import photoUrl from '../assets/badge-photo.webp';
import { profile } from '../data/profile';
import { AT_REST, AWAY, dropAt } from '../utils/drop';
import { swayAngle } from '../utils/sway';
import { clamp, createStage, CYAN, type CreateScene } from './stage';

/*
 * The staff pass on the contact page: it hangs from the top of its frame on a lanyard, drops in and sways like
 * its picture, turns towards the cursor, and can be pulled and let go. contact-badge.webp is this
 * scene at rest.
 */

/** Wide enough for the badge to swing all the way without being cut off. */
const FRAME = { width: 8.6, height: 7.6 };
/** The strap starts above the frame, so it seems to come from behind the header. */
const ANCHOR = 4.5;
const STRAP = 2.9;
const CARD = { width: 2.7, height: 3.75, depth: 0.14, radius: 0.24 };

/** The badge at rest is a pendulum: how fast it swings, and how fast that dies down. */
const SWING = { stiffness: 9, damping: 1.5 };
/** Held in the hand it follows the cursor closely instead. */
const HAND = { stiffness: 170, damping: 22 };
const FOLLOW = { stiffness: 40, damping: 9 };
const MAX_SWING = 0.4;
const MAX_STRETCH = 0.3;
/** The card turns a little as it falls, and nods when the strap catches it. */
const TUMBLE = { pitch: { value: -0.45, speed: 0 }, yaw: { value: 0.7, speed: 0 }, jerk: 3.5 };
/** The two straps: how wide and long, and how far each starts from the middle. They end inside the clamp. */
const STRAPS = { width: 0.3, length: STRAP - 0.3, apart: 0.42 };
/** From the clamp's group to the top of the card, the hole in the card (`top` is below the card's edge), and the ring. */
const CARD_TOP = 0.24;
const HOLE = { width: 0.5, height: 0.17, top: 0.13 };
const RING = { radius: 0.25, wire: 0.03 };

/** The paper pass inside the holder, and where it sits on the card. */
const PASS = { width: 2.36, height: 2.98, radius: 0.13, y: -0.2 };
/** Written in English on every version, like the job titles in the page titles. */
const ROLE = 'Software Engineer';
/** The round photo: `y` is its middle, from the top of the pass. */
const PHOTO = { radius: 0.62, y: 0.98 };

const PX = 400;

/** The front of a strap: twill, and a cyan line along each side. */
function weave(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const width = (canvas.width = 192);
  const height = (canvas.height = Math.round((width * STRAPS.length) / STRAPS.width));
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  context.fillStyle = '#1e1648';
  context.fillRect(0, 0, width, height);
  context.fillStyle = CYAN;
  context.fillRect(16, 0, 9, height);
  context.fillRect(width - 25, 0, 9, height);

  // Threads over everything
  context.lineWidth = 3;
  for (let y = -width; y < height; y += 8) {
    context.strokeStyle = 'rgb(20 4 70 / 0.3)';
    context.beginPath();
    context.moveTo(0, y + width);
    context.lineTo(width, y);
    context.stroke();
  }
  return canvas;
}

/** The printed side: nickname and role, as on a staff pass. The photo is a separate layer on top. */
function print(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const width = (canvas.width = PASS.width * PX);
  const height = (canvas.height = PASS.height * PX);
  const context = canvas.getContext('2d');
  if (!context) return canvas;

  context.beginPath();
  context.roundRect(0, 0, width, height, PASS.radius * PX);
  context.clip();
  const night = context.createLinearGradient(0, 0, 0, height);
  night.addColorStop(0, '#1a1147');
  night.addColorStop(1, '#0a0f24');
  context.fillStyle = night;
  context.fillRect(0, 0, width, height);
  const photo = [width / 2, PHOTO.y * PX] as const;
  const glow = context.createRadialGradient(...photo, 100, ...photo, 520);
  glow.addColorStop(0, 'rgb(34 228 245 / 0.45)');
  glow.addColorStop(1, 'transparent');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  context.fillStyle = CYAN;
  context.fillRect(width / 2 - 70, 2.46 * PX, 140, 9);

  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  /** One line in the middle, as large as fits. */
  const line = (text: string, y: number, size: number, weight: number, color: string) => {
    context.font = `${weight} ${size}px Sora, sans-serif`;
    const fitted = Math.min(size, (size * width * 0.86) / context.measureText(text).width);
    context.font = `${weight} ${fitted}px Sora, sans-serif`;
    context.fillStyle = color;
    context.fillText(text, width / 2, y * PX);
  };
  line(profile.nickname, 2.325, 250, 700, '#ffffff');
  line(ROLE, 2.71, 58, 600, '#9beff8');
  return canvas;
}

/** The photo has to be loaded before the scene is made. */
export const loadPhoto = async () => {
  const photo = new Image();
  photo.src = photoUrl;
  await photo.decode();
  return photo;
};

export const badgeScene = (photo: HTMLImageElement): CreateScene => (canvas, width, height, onChecked, hanging = () => AT_REST) => {
  const { scene, keep, gloss, slab, add, run } = createStage(canvas, width, height, onChecked);
  const metal = keep(new MeshPhysicalMaterial({ color: '#e2dafa', metalness: 0.45, roughness: 0.3 }));
  scene.environmentIntensity = 0.4;

  // Everything hangs from the anchor
  const swing = new Group();
  swing.position.y = ANCHOR;
  scene.add(swing);

  // Two woven straps that come together in the clamp. One lies over the other where they meet
  const woven = keep(new CanvasTexture(weave()));
  woven.colorSpace = SRGBColorSpace;
  woven.anisotropy = 8;
  const fabric = keep(new MeshPhysicalMaterial({ map: woven, transparent: true, roughness: 0.85, clearcoat: 0.05 }));
  const strapEdge = gloss('#120c30', 0.9);
  const straps = new Group();
  swing.add(straps);
  [-1, 1].forEach((side) => {
    const strap = new Group();
    strap.position.set(side * STRAPS.apart, 0, side * 0.03 - 0.02);
    strap.rotation.set(0, side * -0.3, Math.atan((side * -STRAPS.apart) / STRAPS.length), 'ZYX');
    straps.add(strap);
    add(strap, slab(STRAPS.width, STRAPS.length, 0.035, 0.01, 0.008), strapEdge).position.set(0, -STRAPS.length / 2, -0.036);
    add(strap, keep(new PlaneGeometry(STRAPS.width - 0.006, STRAPS.length)), fabric).position.set(0, -STRAPS.length / 2, 0.001);
  });

  const badge = new Group();
  swing.add(badge);
  // The clamp with its two rivets, and the swivel the ring hangs from
  const clasp = add(badge, slab(0.5, 0.3, 0.17, 0.06, 0.03), metal);
  clasp.position.set(0, 0.36, -0.085);
  [-0.14, 0.14].forEach((x) => {
    const rivet = add(badge, keep(new SphereGeometry(0.035, 20, 14)), metal);
    rivet.position.set(x, 0.36, 0.085);
    rivet.scale.z = 0.5;
  });
  const swivel = add(badge, keep(new CylinderGeometry(0.065, 0.085, 0.16, 28)), metal);
  swivel.position.y = 0.15;
  // Turned, so it goes through the hole: one side of it is in front of the card and the other behind
  const ring = add(badge, keep(new TorusGeometry(RING.radius, RING.wire, 16, 64)), metal);
  ring.position.y = -CARD_TOP - HOLE.top - 0.045 + RING.radius;
  ring.rotation.y = -Math.PI / 3;

  const card = new Group();
  card.position.y = -CARD_TOP - CARD.height / 2;
  badge.add(card);
  // A holder with a raised rim, and the paper pass set into it
  const corners = (w: number, h: number, r: number) =>
    new Shape()
      .absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false)
      .absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false)
      .absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false)
      .absarc(w / 2 - r, -h / 2 + r, r, Math.PI * 1.5, Math.PI * 2, false);
  const bevel = 0.03;
  const plate = corners(CARD.width - bevel * 2, CARD.height - bevel * 2, CARD.radius - bevel);
  // A real hole. The bevel makes it smaller again
  const hole = corners(HOLE.width + bevel * 2, HOLE.height + bevel * 2, HOLE.height / 2 + bevel - 0.001);
  plate.holes.push(new Path(hole.getPoints(16).map(({ x, y }) => new Vector2(x, y + CARD.height / 2 - HOLE.top - HOLE.height / 2))));
  const holder = add(
    card,
    keep(
      new ExtrudeGeometry(plate, {
        depth: CARD.depth - bevel * 2,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 5,
        curveSegments: 20,
      }),
    ),
    [gloss('#130c30'), gloss('#2a1d63')],
  );
  holder.position.z = -CARD.depth / 2 + bevel;
  const front = CARD.depth / 2;
  const map = keep(new CanvasTexture(print()));
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  // Unlit, so the dark print stays dark
  const face = add(
    card,
    keep(new PlaneGeometry(PASS.width, PASS.height)),
    keep(new MeshBasicMaterial({ map, transparent: true, toneMapped: false })),
  );
  face.castShadow = false;
  face.position.set(0, PASS.y, front + 0.004);
  const outline = corners(PASS.width + 0.11, PASS.height + 0.11, PASS.radius + 0.055);
  outline.holes.push(corners(PASS.width + 0.02, PASS.height + 0.02, PASS.radius + 0.01));
  const rim = keep(
    new ExtrudeGeometry(outline, { depth: 0.03, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 5, curveSegments: 14 }),
  );
  add(card, rim, gloss('#35267a')).position.set(0, PASS.y, front);
  // The photo in a cyan ring, over the glow in the print
  const portrait = new Group();
  portrait.position.set(0, PASS.y + PASS.height / 2 - PHOTO.y, front);
  card.add(portrait);
  add(portrait, slab(PHOTO.radius * 2 + 0.09, PHOTO.radius * 2 + 0.09, 0.07, PHOTO.radius + 0.045, 0.025), gloss(CYAN));
  const photoMap = keep(new Texture(photo));
  photoMap.colorSpace = SRGBColorSpace;
  photoMap.anisotropy = 8;
  photoMap.needsUpdate = true;
  // Unlit, so the lights don't tint the face. The same settings as the print, so they share a shader
  const picture = add(portrait, keep(new CircleGeometry(PHOTO.radius, 72)), keep(new MeshBasicMaterial({ map: photoMap, transparent: true, toneMapped: false })), false);
  picture.position.z = 0.074;

  const key = new DirectionalLight('#ffffff', 2.6);
  key.position.set(-2.5, 5, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 4;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -4, near: 1, far: 16 });
  const cyanRim = new PointLight(CYAN, 45, 14);
  cyanRim.position.set(-6, -1, 1.6);
  const pinkRim = new PointLight('#ff3fc0', 22, 9);
  pinkRim.position.set(3, 1.4, 1);
  scene.add(key, new AmbientLight('#b9a5ff', 0.9), cyanRim, pinkRim);

  const spring = (value = 0) => ({ value, speed: 0, target: 0 });
  type Spring = ReturnType<typeof spring>;
  const roll = spring();
  const stretch = spring();
  const yaw = spring();
  const pitch = spring();
  let held: { roll: number; reach: number } | null = null;
  let calm = 1;
  let hang = AT_REST;
  let clock = 0;
  /** How far the strap's start still is above its place, how long the strap is, and the angle it hangs at. */
  let lift = 0;
  let length = STRAP;
  let angle = 0;

  const release = () => {
    held = null;
    roll.target = stretch.target = 0;
  };

  const move = (item: Spring, { stiffness, damping }: { stiffness: number; damping: number }, dt: number) => {
    item.speed += ((item.target - item.value) * stiffness - item.speed * damping) * dt;
    item.value += item.speed * dt;
  };

  const update = (dt: number, now: number) => {
    const next = hanging();
    // While its speed is checked it stays in the pose of the picture, which can't tumble
    if (dt !== 0) {
      if (next !== hang && next.down && next.from === AWAY.from) {
        // A new fall starts with nothing left from the last time
        Object.assign(roll, spring());
        Object.assign(stretch, spring());
        calm = 1;
        Object.assign(pitch, TUMBLE.pitch);
        Object.assign(yaw, TUMBLE.yaw);
      }
      // The jerk as the strap catches it
      if (clock < next.swaysFrom && now >= next.swaysFrom) pitch.speed += TUMBLE.jerk;
    }
    if (!next.down) release();
    hang = next;
    clock = now;

    // In the hand it doesn't sway, and it picks that up again slowly
    calm += ((held ? 0 : 1) - calm) * (1 - Math.exp(-dt * (held ? 14 : 1.2)));

    // Small steps keep the stiff springs stable at low frame rates
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let step = 0; step < steps; step++) {
      move(roll, held ? HAND : SWING, dt / steps);
      move(stretch, held ? HAND : { stiffness: 220, damping: 13 }, dt / steps);
      move(yaw, FOLLOW, dt / steps);
      move(pitch, FOLLOW, dt / steps);
    }

    const drop = dropAt(hang, now) * FRAME.height;
    lift = Math.max(0, -drop);
    swing.position.y = ANCHOR + lift;
    // The sway is clockwise, and angles here are not
    angle = roll.value - (swayAngle(now - hang.swaysFrom) * calm * Math.PI) / 180;
    swing.rotation.z = angle;
    // Below its place, the strap gives
    length = STRAP + stretch.value + Math.max(0, drop);
    straps.scale.y = length / STRAP;
    badge.position.y = -length;
    // The card trails behind a fast swing
    badge.rotation.set(pitch.value, yaw.value - roll.speed * 0.22, -roll.speed * 0.05);
    return true;
  };

  // Where the cursor is, as seen from the start of the strap
  const reach = ({ u, v }: { u: number; v: number }) => {
    const x = (u * FRAME.width) / 2;
    const down = ANCHOR + lift + (v * FRAME.height) / 2;
    return { towards: Math.atan2(x, down), distance: Math.hypot(x, down) };
  };
  const onCard = (pointer: { u: number; v: number }) => {
    const { towards, distance } = reach(pointer);
    const top = length - 0.3;
    const across = distance * Math.sin(towards - angle);
    const along = distance * Math.cos(towards - angle);
    return hang.down && Math.abs(across) < CARD.width / 2 && along > top && along < top + 0.3 + CARD_TOP + CARD.height;
  };

  const stage = run(
    { ...FRAME, center: new Vector3(0, 0, 0), direction: new Vector3(0, 0, 1), distance: 18 },
    update,
  );
  return {
    ...stage,
    point(pointer) {
      yaw.target = clamp(pointer.x) * 0.5;
      pitch.target = clamp(pointer.y) * 0.2;
      if (held) {
        const { towards, distance } = reach(pointer);
        roll.target = clamp(towards + held.roll, MAX_SWING);
        stretch.target = clamp(distance + held.reach, MAX_STRETCH);
      }
      return onCard(pointer);
    },
    leave() {
      yaw.target = pitch.target = 0;
    },
    grab(pointer) {
      if (!onCard(pointer)) return false;
      // Keep the spot under the cursor where it was picked up
      const { towards, distance } = reach(pointer);
      // It starts from the angle it hangs at
      roll.value = angle;
      calm = 0;
      held = { roll: roll.value - towards, reach: stretch.value - distance };
      roll.target = roll.value;
      stretch.target = stretch.value;
      return true;
    },
    release,
    dispose() {
      key.dispose();
      stage.dispose();
    },
  };
};
