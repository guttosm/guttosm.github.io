import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  Group,
  MeshPhysicalMaterial,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import { profile } from '../data/profile';
import { clamp, createStage, CYAN, LAVENDER, VIOLET, type CreateScene } from './stage';

/*
 * The access badge on the contact page: it hangs from the top of the page on a strap, swings in when
 * it appears, turns towards the cursor, and can be pulled and let go. contact-badge.webp is this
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
/** Seconds it hangs still while it fades in over the picture; moving then would show two badges. */
const FADE = 0.6;

const PX = 300;

/** The printed side. Only the name is on it, so it reads the same in every language. */
function print(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const width = (canvas.width = CARD.width * PX);
  const height = (canvas.height = CARD.height * PX);
  const context = canvas.getContext('2d');
  if (!context) return canvas;

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, '#8b5cf6');
  background.addColorStop(0.55, '#5b21b6');
  background.addColorStop(1, '#2e0f78');
  context.fillStyle = background;
  context.beginPath();
  context.roundRect(0, 0, width, height, (CARD.radius - 0.03) * PX);
  context.fill();

  const margin = 74;
  context.textBaseline = 'alphabetic';
  context.fillStyle = '#ffffff';
  context.font = '700 64px Sora, sans-serif';
  context.fillText(profile.initials, margin, 268);

  // Contactless mark
  context.strokeStyle = '#c4b5fd';
  context.lineWidth = 11;
  context.lineCap = 'round';
  [26, 54, 82].forEach((radius) => {
    context.beginPath();
    context.arc(width - margin - 88, 246, radius, -0.75, 0.75);
    context.stroke();
  });

  // The name fills the width of the card
  const fit = (text: string, limit: number) => {
    context.font = '700 100px Sora, sans-serif';
    return Math.min(limit, (100 * (width - margin * 2)) / context.measureText(text).width);
  };
  const size = Math.min(fit(profile.firstName, 170), fit(profile.lastName, 170));
  context.font = `700 ${size}px Sora, sans-serif`;
  context.fillStyle = '#ffffff';
  context.fillText(profile.firstName, margin - 6, height - margin - size * 1.05);
  context.fillStyle = '#c4b5fd';
  context.fillText(profile.lastName, margin - 6, height - margin);
  return canvas;
}

export const createBadgeScene: CreateScene = (...canvas) => {
  const { scene, keep, gloss, slab, add, run } = createStage(...canvas);
  const metal = keep(new MeshPhysicalMaterial({ color: '#e2dafa', metalness: 0.45, roughness: 0.3 }));
  scene.environmentIntensity = 0.45;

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
  const body = add(card, slab(CARD.width, CARD.height, CARD.depth, CARD.radius, 0.035), [gloss(VIOLET), gloss(LAVENDER)]);
  body.position.z = -CARD.depth / 2;
  const map = keep(new CanvasTexture(print()));
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const face = add(
    card,
    keep(new PlaneGeometry(CARD.width - 0.06, CARD.height - 0.06)),
    keep(
      new MeshPhysicalMaterial({ map, transparent: true, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    ),
    false,
  );
  face.position.z = CARD.depth / 2 + 0.004;
  // The slot the ring goes through, and the chip
  const slot = add(card, slab(0.62, 0.15, 0.02, 0.07, 0.005), gloss('#1b0a4d', 0.9), false);
  slot.position.set(0, CARD.height / 2 - 0.2, CARD.depth / 2);
  const chip = add(card, slab(0.56, 0.44, 0.05, 0.09, 0.02), metal);
  chip.position.set(-CARD.width / 2 + 0.53, 0.32, CARD.depth / 2 - 0.01);
  const contact = gloss('#6d5aa8', 0.6);
  [
    [0.018, 0.4, 0],
    [0.52, 0.018, 0.075],
    [0.52, 0.018, -0.075],
  ].forEach(([w, h, y]) => {
    const line = add(card, slab(w, h, 0.004, 0.008, 0.001), contact, false);
    line.position.set(chip.position.x, chip.position.y + y, CARD.depth / 2 + 0.039);
  });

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
  const springs = [roll, stretch, yaw, pitch];
  let held: { roll: number; reach: number } | null = null;
  let time = 0;
  let entered = false;

  const move = (item: Spring, { stiffness, damping }: { stiffness: number; damping: number }, dt: number) => {
    item.speed += ((item.target - item.value) * stiffness - item.speed * damping) * dt;
    item.value += item.speed * dt;
  };

  const update = (dt: number) => {
    time += dt;
    if (dt > 0 && time < FADE) return false;
    // Then a push, so it swings in
    if (dt > 0 && !entered) {
      entered = true;
      roll.speed = 0.85;
    }
    const still = springs.every(
      (item) => Math.abs(item.speed) < 0.0015 && Math.abs(item.target - item.value) < 0.0008,
    );
    if (still && dt > 0) return false;

    // Small steps keep the stiff springs stable at low frame rates
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let step = 0; step < steps; step++) {
      move(roll, held ? HAND : SWING, dt / steps);
      move(stretch, held ? HAND : { stiffness: 220, damping: 13 }, dt / steps);
      move(yaw, FOLLOW, dt / steps);
      move(pitch, FOLLOW, dt / steps);
    }

    swing.rotation.z = roll.value;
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
    const across = distance * Math.sin(angle - roll.value);
    const along = distance * Math.cos(angle - roll.value);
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
