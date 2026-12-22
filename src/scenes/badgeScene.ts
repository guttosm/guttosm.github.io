import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  MeshPhysicalMaterial,
  PlaneGeometry,
  PointLight,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import { profile } from '../data/profile';
import { swayAngle } from '../utils/sway';
import { clamp, createStage, CYAN, LAVENDER, VIOLET, type CreateScene } from './stage';

/*
 * The staff pass on the contact page: it hangs from the top of the page on a strap, sways like its picture,
 * turns towards the cursor, and can be pulled and let go. contact-badge.webp is this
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
/** The paper pass inside the holder, and where it sits on the card. */
const PASS = { width: 2.36, height: 2.98, radius: 0.13, y: -0.2 };
/** Written in English on every version, like the job titles in the page titles. */
const ROLE = 'Software Engineer';
const HEADER = 0.92;
const FOOTER = 0.46;

const PX = 400;
const INK = '#2e0f78';

/** The printed side: name and role, as on a staff pass. The portrait on it is solid. */
function print(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const width = (canvas.width = PASS.width * PX);
  const height = (canvas.height = PASS.height * PX);
  const context = canvas.getContext('2d');
  if (!context) return canvas;

  context.beginPath();
  context.roundRect(0, 0, width, height, PASS.radius * PX);
  context.clip();
  context.fillStyle = '#f7f3ff';
  context.fillRect(0, 0, width, height);
  const band = context.createLinearGradient(0, 0, width, 0);
  band.addColorStop(0, '#7c3aed');
  band.addColorStop(1, '#4c1d95');
  context.fillStyle = band;
  context.fillRect(0, 0, width, HEADER * PX);
  context.fillRect(0, height - FOOTER * PX, width, FOOTER * PX);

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
  line(profile.initials, 0.3, 74, 700, '#ffffff');
  line(profile.firstName, 2.02, 172, 700, INK);
  line(profile.lastName, 2.33, 104, 600, '#6d28d9');
  line(ROLE, PASS.height - FOOTER / 2 + 0.05, 58, 600, '#ffffff');
  return canvas;
}

export const createBadgeScene: CreateScene = (canvas, width, height, onChecked, swayingSince) => {
  const { scene, keep, gloss, slab, add, run } = createStage(canvas, width, height, onChecked);
  const metal = keep(new MeshPhysicalMaterial({ color: '#e2dafa', metalness: 0.45, roughness: 0.3 }));
  scene.environmentIntensity = 0.4;

  // Everything hangs from the anchor
  const swing = new Group();
  swing.position.y = ANCHOR;
  scene.add(swing);

  const strap = add(swing, slab(0.4, STRAP, 0.05, 0.03, 0.01), gloss(VIOLET, 0.6));
  strap.position.set(0, -STRAP / 2, -0.03);
  const stripe = add(swing, slab(0.05, STRAP, 0.02, 0.01, 0.004), gloss(CYAN, 0.6), false);
  stripe.position.set(0, -STRAP / 2, 0.015);

  const badge = new Group();
  swing.add(badge);
  const buckle = add(badge, slab(0.54, 0.2, 0.12, 0.06, 0.03), metal);
  buckle.position.set(0, 0.02, -0.05);
  const ring = add(badge, keep(new TorusGeometry(0.18, 0.032, 12, 40)), metal);
  // In front of the card, with its lower end in the slot
  ring.position.set(0, -0.25, 0.1);

  const card = new Group();
  card.position.y = -0.24 - CARD.height / 2;
  badge.add(card);
  // A holder with a raised rim, and the paper pass set into it
  const holder = add(card, slab(CARD.width, CARD.height, CARD.depth, CARD.radius, 0.04), [gloss('#8257e6'), gloss(LAVENDER)]);
  holder.position.z = -CARD.depth / 2;
  const front = CARD.depth / 2;
  const map = keep(new CanvasTexture(print()));
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const face = add(
    card,
    keep(new PlaneGeometry(PASS.width, PASS.height)),
    keep(new MeshPhysicalMaterial({ map, transparent: true, roughness: 0.7, clearcoat: 0.25, clearcoatRoughness: 0.3 })),
  );
  face.castShadow = false;
  face.position.set(0, PASS.y, front + 0.004);
  const corners = (w: number, h: number, r: number) =>
    new Shape()
      .absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false)
      .absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false)
      .absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false)
      .absarc(w / 2 - r, -h / 2 + r, r, Math.PI * 1.5, Math.PI * 2, false);
  const outline = corners(PASS.width + 0.11, PASS.height + 0.11, PASS.radius + 0.055);
  outline.holes.push(corners(PASS.width + 0.02, PASS.height + 0.02, PASS.radius + 0.01));
  const rim = keep(
    new ExtrudeGeometry(outline, { depth: 0.03, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 5, curveSegments: 14 }),
  );
  add(card, rim, gloss('#b79cf7')).position.set(0, PASS.y, front);
  // The slot the ring goes through
  const slot = add(card, slab(0.62, 0.15, 0.02, 0.07, 0.005), gloss('#1b0a4d', 0.9), false);
  slot.position.set(0, CARD.height / 2 - 0.2, front);

  // The portrait: head and shoulders on a round plate, half over the header
  const portrait = new Group();
  portrait.position.set(0, PASS.y + PASS.height / 2 - HEADER - 0.06, front);
  card.add(portrait);
  const disc = (radius: number, depth: number, color: string, z: number) => {
    const mesh = add(portrait, slab(radius * 2, radius * 2, depth, radius, 0.025), gloss(color));
    mesh.position.z = z;
    return mesh;
  };
  disc(0.54, 0.07, '#ffffff', 0);
  disc(0.475, 0.05, '#cdb8ff', 0.035);
  const shoulders = new Shape().moveTo(-0.36, -0.25).bezierCurveTo(-0.33, 0.02, -0.16, 0.05, 0, 0.05);
  shoulders.bezierCurveTo(0.16, 0.05, 0.33, 0.02, 0.36, -0.25).absarc(0, 0, 0.438, -0.607, -Math.PI + 0.607, true);
  const bust = keep(
    new ExtrudeGeometry(shoulders, { depth: 0.07, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 5, curveSegments: 24 }),
  );
  add(portrait, bust, gloss(VIOLET)).position.z = 0.09;
  const head = add(portrait, keep(new SphereGeometry(0.185, 40, 28)), gloss('#8b5cf6'));
  head.position.set(0, 0.2, 0.14);
  head.scale.z = 0.6;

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
  const angleNow = () => {
    // The sway is clockwise, and angles here are not
    const sway = swayingSince === undefined ? 0 : -swayAngle(performance.now() - swayingSince) * calm;
    return roll.value + (sway * Math.PI) / 180;
  };

  const move = (item: Spring, { stiffness, damping }: { stiffness: number; damping: number }, dt: number) => {
    item.speed += ((item.target - item.value) * stiffness - item.speed * damping) * dt;
    item.value += item.speed * dt;
  };

  const update = (dt: number) => {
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

    swing.rotation.z = angleNow();
    const length = STRAP + stretch.value;
    strap.scale.y = stripe.scale.y = length / STRAP;
    strap.position.y = stripe.position.y = -length / 2;
    badge.position.y = -length;
    // The card trails behind a fast swing
    badge.rotation.set(pitch.value, yaw.value - roll.speed * 0.22, -roll.speed * 0.05);
    return true;
  };

  // Where the cursor is, as seen from the anchor
  const reach = ({ u, v }: { u: number; v: number }) => {
    const x = (u * FRAME.width) / 2;
    const down = ANCHOR + (v * FRAME.height) / 2;
    return { x, down, angle: Math.atan2(x, down), distance: Math.hypot(x, down) };
  };
  const onCard = (pointer: { u: number; v: number }) => {
    const { angle, distance } = reach(pointer);
    const top = STRAP + stretch.value;
    const across = distance * Math.sin(angle - angleNow());
    const along = distance * Math.cos(angle - angleNow());
    return Math.abs(across) < CARD.width / 2 && along > top && along < top + 0.24 + CARD.height;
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
        const { angle, distance } = reach(pointer);
        roll.target = clamp(angle + held.roll, MAX_SWING);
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
      const { angle, distance } = reach(pointer);
      // It starts from the angle it hangs at
      roll.value = angleNow();
      calm = 0;
      held = { roll: roll.value - angle, reach: stretch.value - distance };
      roll.target = roll.value;
      stretch.target = stretch.value;
      return true;
    },
    release() {
      held = null;
      roll.target = stretch.target = 0;
    },
    dispose() {
      key.dispose();
      stage.dispose();
    },
  };
};
