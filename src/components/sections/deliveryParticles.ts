/*
 * The file becomes its result by way of a mist. It turns into thousands of fine grains as it passes the beam. They
 * drift over on slow currents, take the colour of what they are going to be, and hang where it belongs. Once the
 * whole file has passed, the mist clears and the real component is behind it. The component is not clipped, which
 * would redraw a large picture on every frame: the canvas lies over it and hides whatever has not cleared yet.
 * How the grains travel and in which order it clears is the formation; every step of the pipeline has its own.
 */

/** Share of the step in which the file passes the beam. */
export const SCAN_START = 0.08;
export const SCAN_END = 0.46;
/** From here the mist clears: never before the file is through. */
export const FORM_AT = 0.48;
const OPEN_SPAN = 0.15;
const OPEN_TIME = 0.08;
const FORMED_AT = FORM_AT + OPEN_SPAN + OPEN_TIME;
/** When the finished component checks off its four parts. */
export const REVEAL = [0.73, 0.78, 0.83, 0.88] as const;

/** The shortest time a grain is on its way, and how much longer others take */
const FLIGHT = [0.15, 0.17] as const;
/** The result is read, and clears, in places of about this size in px */
const PLACE = 5;
const GRAINS = 26000;
const GRAINS_PER_PLACE = 4;
/** Out of every clump of grains, the first few stay together and look like sand: solid, and lighter or darker */
const CLUMP = 18;
const SAND = 7;
const isSand = (index: number) => index % CLUMP < SAND;
/** The haze around the grains is worked out on a coarse grid, with cells of this size in px */
const HAZE = 8;

export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const smooth = (value: number) => value * value * (3 - 2 * value);
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const easeOut = (value: number) => 1 - (1 - value) ** 3;

/** How much of the file is through the beam: eased, so it does not jerk as it meets and leaves it. */
export function scanAt(progress: number) {
  const time = clamp((progress - SCAN_START) / (SCAN_END - SCAN_START));
  return mix(time, smooth(time), 0.6);
}

/** The progress at which a given share of the file is through. */
function progressAt(scan: number) {
  let low = SCAN_START;
  let high = SCAN_END;
  for (let i = 0; i < 14; i++) {
    const middle = (low + high) / 2;
    if (scanAt(middle) < scan) low = middle;
    else high = middle;
  }
  return high;
}

type Rgb = readonly [number, number, number];
interface Formation {
  /** What clears first, by its place in the result (0 to 1 each way) */
  order: (x: number, y: number) => number;
  /** How far along a grain is, by its age (0 to 1) */
  travel: (age: number) => number;
  /** How far off the straight way it is, in px. `phase` is a random angle, `birth` when it left */
  strayX?: (age: number, phase: number, birth: number) => number;
  strayY?: (age: number, phase: number, birth: number) => number;
  /** When a place clears (0 to 1), by its turn (0 to 1); evenly without it */
  pace?: (turn: number) => number;
  /** Leaves the beam level with its place, instead of from the code */
  level?: boolean;
}

const FORMATIONS = {
  /** Billows up, then settles from the ground up */
  settle: {
    order: (x, y) => 1 - y + x * 0.25,
    travel: smooth,
    strayY: (age, phase) => -Math.sin(age * Math.PI) * (40 + phase * 12),
  },
  /** Swirls over and clears from the bottom of the flask outwards */
  swirl: {
    order: (x, y) => Math.hypot(x - 0.2, (y - 0.75) * 0.8),
    travel: smooth,
    strayX: (age, phase) => Math.cos(phase + age * 5) * 30 * Math.sin(age * Math.PI),
    strayY: (age, phase) => Math.sin(phase + age * 5) * 44 * Math.sin(age * Math.PI),
  },
  /** Rolls out of the beam in banks, one under the other, as an image is built in layers */
  layers: {
    level: true,
    order: (x, y) => Math.floor(y * 7) / 7 + (1 - x) * 0.12,
    travel: easeOut,
  },
  /** Streams over in a ribbon and clears in three waves, as a canary takes over: 20%, 60%, then everything */
  waves: {
    order: (x, y) => x + Math.sin(y * Math.PI * 2) * 0.07,
    pace: (turn) => {
      if (turn < 0.2) return turn;
      return turn < 0.6 ? 0.36 + (turn - 0.2) * 0.6 : 0.76 + (turn - 0.6) * 0.6;
    },
    travel: smooth,
    strayY: (age, _, birth) => Math.sin(age * Math.PI * 2 + birth * 12) * Math.sin(age * Math.PI) * 58,
  },
  /** Fans out wide, then comes together from all sides, as signals do in one place */
  gather: {
    order: (x, y) => Math.hypot(x - 0.18, (y - 0.5) * 0.8),
    travel: smooth,
    strayX: (age, phase) => Math.cos(phase) * 60 * Math.sin(age * Math.PI),
    strayY: (age, phase) => Math.sin(phase) * 130 * Math.sin(age * Math.PI),
  },
} satisfies Record<string, Formation>;

export type FormationName = keyof typeof FORMATIONS;

let probe: CanvasRenderingContext2D | null | undefined;
/** Any CSS colour as numbers; null when it is not a plain visible colour. */
function toRgb(color: string): Rgb | null {
  probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  if (!probe || !color || color === 'none' || color.startsWith('url(')) return null;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return a < 40 ? null : [r, g, b];
}

/** Parts that only light up once the result is there. */
const LATER = 'defs, clipPath, .flask-level, .flask-light, .flask-fumes, .flask-shadow, .architecture';
const SHAPES = 'path, rect, circle, ellipse, polyline';

interface Stage {
  stage: HTMLElement;
  card: HTMLElement;
  beam: HTMLElement;
  output: HTMLElement;
  vertical: boolean;
}

/** One entry per grain in each list. */
interface Grains {
  count: number;
  /** Where it leaves the beam and where it belongs */
  fromX: Float32Array;
  fromY: Float32Array;
  toX: Float32Array;
  toY: Float32Array;
  birth: Float32Array;
  dock: Float32Array;
  open: Float32Array;
  phase: Float32Array;
  /** Red, green and blue of its place */
  color: Uint8Array;
}

/** A canvas that is written pixel by pixel. */
interface Layer {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  image: ImageData;
}

export interface Build {
  formation: Formation;
  grains: Grains;
  /** The light of the beam, the colour every grain starts with */
  light: Rgb;
  /** When each place of the result clears, row by row */
  opens: Float32Array;
  /** One pixel for each place: how far it has cleared */
  mask: Layer;
  /** One pixel for each CSS pixel of the stage */
  dust: Layer;
  haze: Layer;
  /** Red, green, blue and amount for each pixel of the haze, and a second list to blur it into */
  grids: readonly [Float32Array, Float32Array];
  /** The box of the result, and the background that hides it */
  cover: { x: number; y: number; width: number; height: number; color: string };
}

function createLayer(width: number, height: number): Layer | undefined {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, width), height: Math.max(1, height) });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return context ? { canvas, context, image: context.createImageData(canvas.width, canvas.height) } : undefined;
}

/** Reads the file and the hidden result off the page, and plans the way of every grain. */
export function planBuild(name: FormationName, { stage, card, beam, output, vertical }: Stage): Build | undefined {
  const formation: Formation = FORMATIONS[name];
  const origin = stage.getBoundingClientRect();
  const area = output.getBoundingClientRect();
  const corner = { x: area.left - origin.left, y: area.top - origin.top };
  const columns = Math.max(1, Math.round(area.width / PLACE));
  const rows = Math.max(1, Math.round(area.height / PLACE));
  const width = area.width / columns;
  const height = area.height / rows;
  const theme = getComputedStyle(stage);
  const token = (name: string): Rgb => toRgb(theme.getPropertyValue(name).trim()) ?? [167, 139, 250];
  const [light, second] = [token('--purple'), token('--cyan')];
  // Full colours are too heavy for a mist on the light theme
  const pale = document.documentElement.dataset.theme === 'light' ? 0.2 : 0;
  const misty = ([r, g, b]: Rgb): Rgb => [mix(r, 255, pale), mix(g, 255, pale), mix(b, 255, pale)];
  const known = new Map<string, Rgb | null>();
  const colorOf = (value: string) => {
    if (!known.has(value)) known.set(value, toRgb(value));
    return known.get(value) ?? null;
  };

  // Grains have the colour of what they turn into; places without one stay empty
  const places: (Rgb | undefined)[] = Array(columns * rows);
  const cover = (box: DOMRect, color: Rgb, inside?: (x: number, y: number) => boolean) => {
    const left = Math.max(0, Math.floor((box.left - area.left - 1) / width));
    const right = Math.min(columns - 1, Math.floor((box.right - area.left + 1) / width));
    const top = Math.max(0, Math.floor((box.top - area.top - 1) / height));
    const bottom = Math.min(rows - 1, Math.floor((box.bottom - area.top + 1) / height));
    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        const [x, y] = [area.left + column * width, area.top + row * height];
        if (inside && !inside(x + width / 2, y + height / 2)) continue;
        places[row * columns + column] = color;
      }
    }
  };
  const pictures = Array.from(output.querySelectorAll('img')).filter((image) => image.getClientRects().length > 0);
  if (pictures.length > 0) {
    // One pixel for each place: what the pictures show there, on average
    const sample = Object.assign(document.createElement('canvas'), { width: columns, height: rows }).getContext('2d');
    if (sample) {
      sample.imageSmoothingQuality = 'high';
      for (const picture of pictures.filter(({ naturalWidth }) => naturalWidth > 0)) {
        const box = picture.getBoundingClientRect();
        sample.drawImage(picture, (box.left - area.left) / width, (box.top - area.top) / height, box.width / width, box.height / height);
      }
      const { data } = sample.getImageData(0, 0, columns, rows);
      for (let index = 0; index < places.length; index++) {
        const [r, g, b, a] = data.subarray(index * 4, index * 4 + 4);
        if (a > 50) places[index] = [r, g, b];
      }
    }
  } else {
    const base = token('--line');
    const lifted = (channel: 0 | 1 | 2) => Math.round(mix(base[channel], light[channel], 0.3));
    cover(area, [lifted(0), lifted(1), lifted(2)]);
  }
  for (const box of output.querySelectorAll('.delivery-row, .delivery-pods span')) {
    cover(box.getBoundingClientRect(), colorOf(getComputedStyle(box).getPropertyValue('--accent').trim()) ?? second);
  }
  for (const shape of output.querySelectorAll<SVGGeometryElement>(SHAPES)) {
    if (shape.closest(LATER)) continue;
    const box = shape.getBoundingClientRect();
    const style = getComputedStyle(shape);
    const color = colorOf(style.fill) ?? colorOf(style.stroke) ?? (box.left - area.left < 60 ? light : second);
    if (box.width < width * 2.5 && box.height < height * 2.5) {
      cover(box, color);
      continue;
    }
    const matrix = shape.getScreenCTM()?.inverse();
    if (matrix) cover(box, color, (x, y) => shape.isPointInFill(new DOMPoint(x, y).matrixTransform(matrix)));
  }
  // Every place has its turn to clear, also the empty ones
  const slots = Array.from(places, (color, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const order = formation.order((column + 0.5) / columns, (row + 0.5) / rows) + Math.random() * 0.1;
    return { index, row, column, order, color };
  }).sort((a, b) => a.order - b.order);
  const opens = new Float32Array(slots.length);
  slots.forEach(({ index }, position) => {
    const turn = position / slots.length;
    opens[index] = FORM_AT + (formation.pace?.(turn) ?? turn) * OPEN_SPAN;
  });
  const filled = slots.filter(({ color }) => color);

  const mask = createLayer(columns, rows);
  const dust = createLayer(stage.clientWidth, stage.clientHeight);
  const haze = createLayer(Math.ceil(stage.clientWidth / HAZE) + 1, Math.ceil(stage.clientHeight / HAZE) + 1);
  if (!mask || !dust || !haze) return undefined;

  // Grains leave from the words of the file, some from the card around them
  const cardBox = card.getBoundingClientRect();
  const range = document.createRange();
  const code = card.querySelector('pre')?.firstChild;
  const words = code
    ? Array.from((code.textContent ?? '').matchAll(/\S+/g), (word) => {
        range.setStart(code, word.index);
        range.setEnd(code, word.index + word[0].length);
        return range.getBoundingClientRect();
      })
    : [];
  const beamAt = vertical ? beam.offsetTop : beam.offsetLeft;
  const count = filled.length ? Math.min(GRAINS, filled.length * GRAINS_PER_PLACE) : 0;
  const starts = Array.from({ length: count }, (_, index) => {
    const box = index % 3 && words.length ? words[Math.floor(Math.random() * words.length)] : cardBox;
    const x = box.left + Math.random() * box.width;
    const y = box.top + Math.random() * box.height;
    const offset = vertical ? (y - cardBox.top) / cardBox.height : (x - cardBox.left) / cardBox.width;
    return { birth: progressAt(1 - clamp(offset)), across: vertical ? x - origin.left : y - origin.top };
  }).sort((a, b) => a.birth - b.birth);

  const list = () => new Float32Array(count);
  const grains: Grains = {
    count,
    fromX: list(),
    fromY: list(),
    toX: list(),
    toY: list(),
    birth: list(),
    dock: list(),
    open: list(),
    phase: list(),
    color: new Uint8Array(count * 3),
  };
  // What passes first makes what clears first
  starts.forEach((_, index) => {
    // Sand follows the first grain of its clump, a few px beside it
    const leader = isSand(index) ? index - (index % CLUMP) : index;
    const { birth, across } = starts[leader];
    const { index: place, row, column, color } = filled[Math.floor((leader / count) * filled.length)];
    const beside = isSand(index) ? Math.random() * 7 : 0;
    const angle = Math.random() * Math.PI * 2;
    const x = corner.x + (column + Math.random()) * width + Math.cos(angle) * beside;
    const y = corner.y + (row + Math.random()) * height + Math.sin(angle) * beside;
    const open = opens[place];
    grains.fromX[index] = vertical ? (formation.level ? x : across + Math.cos(angle) * beside) : beamAt + Math.cos(angle) * beside;
    grains.fromY[index] = vertical ? beamAt + Math.sin(angle) * beside : formation.level ? y : across + Math.sin(angle) * beside;
    grains.toX[index] = x;
    grains.toY[index] = y;
    grains.birth[index] = birth;
    grains.dock[index] =
      leader === index ? Math.min(birth + FLIGHT[0] + Math.random() * FLIGHT[1], open - 0.01) : grains.dock[leader];
    grains.open[index] = open;
    grains.phase[index] = leader === index ? Math.random() * Math.PI * 2 : grains.phase[leader];
    grains.color.set(misty(color ?? light), index * 3);
  });
  return {
    formation,
    grains,
    light: misty(light),
    opens,
    mask,
    dust,
    haze,
    grids: [new Float32Array(haze.image.data.length), new Float32Array(haze.image.data.length)],
    cover: { ...corner, width: area.width, height: area.height, color: theme.backgroundColor },
  };
}

/** Hides the result, but for the places that have cleared. */
function drawCover(context: CanvasRenderingContext2D, { opens, mask, cover }: Build, progress: number) {
  const { data } = mask.image;
  for (let index = 0; index < opens.length; index++) {
    data[index * 4 + 3] = 255 * smooth(clamp((progress - opens[index]) / OPEN_TIME));
  }
  mask.context.putImageData(mask.image, 0, 0);
  context.fillStyle = cover.color;
  context.fillRect(cover.x - 1, cover.y - 1, cover.width + 2, cover.height + 2);
  // Enlarged, the pixels of the mask run into each other, so there are no edges
  context.globalCompositeOperation = 'destination-out';
  context.imageSmoothingEnabled = true;
  context.drawImage(mask.canvas, cover.x - 1, cover.y - 1, cover.width + 2, cover.height + 2);
  context.globalCompositeOperation = 'source-over';
}

/** Spreads a coarse grid of [red, green, blue, amount] over its neighbours, along one direction. */
function spread(from: Float32Array, to: Float32Array, width: number, height: number, step: number) {
  const last = width * height * 4;
  for (let index = 0; index < last; index++) {
    const before = index - step >= 0 ? from[index - step] : 0;
    const after = index + step < last ? from[index + step] : 0;
    to[index] = before * 0.27 + from[index] * 0.46 + after * 0.27;
  }
}

/** Mixes a colour into a pixel; an `amount` of 255 covers it. */
function dab(data: Uint8ClampedArray, at: number, r: number, g: number, b: number, amount: number) {
  if (amount < 1) return;
  const alpha = Math.min(255, data[at + 3] + amount);
  const share = Math.min(1, amount / alpha);
  data[at] += (r - data[at]) * share;
  data[at + 1] += (g - data[at + 1]) * share;
  data[at + 2] += (b - data[at + 2]) * share;
  data[at + 3] = alpha;
}

export function drawMist(context: CanvasRenderingContext2D, build: Build, progress: number) {
  if (progress >= FORMED_AT) return;
  if (progress >= FORM_AT) drawCover(context, build, progress);
  const { formation, grains, light, dust, haze } = build;
  const { fromX, fromY, toX, toY, birth, dock, open, phase, color } = grains;
  const { width, height, data } = dust.image;
  const [across, down] = [haze.image.width, haze.image.height];
  let [grid, other] = build.grids;
  grid.fill(0);
  data.fill(0);
  const time = progress * 14;

  for (let index = 0; index < grains.count; index++) {
    if (progress <= birth[index]) continue;
    const opened = (progress - open[index]) / OPEN_TIME;
    if (opened >= 1) continue;
    const gone = Math.max(0, opened);
    const age = clamp((progress - birth[index]) / (dock[index] - birth[index]));
    const turn = phase[index];
    const along = formation.travel(age);
    let x = mix(fromX[index], toX[index], along);
    let y = mix(fromY[index], toY[index], along);
    if (age < 1) {
      x += formation.strayX?.(age, turn, birth[index]) ?? 0;
      y += formation.strayY?.(age, turn, birth[index]) ?? 0;
    }
    // Currents carry neighbours the same way, which makes wisps. They calm down where the grain belongs
    const loose = 4 * age * (1 - age) + 0.32 + gone * 0.7;
    const atX = x;
    const atY = y;
    x += (Math.sin(atY * 0.021 + time + Math.sin(atX * 0.013 - time * 0.6) * 1.8) * 20 + Math.cos(turn * 7) * 13) * loose;
    y += (Math.cos(atX * 0.017 - time * 0.8 + Math.sin(atY * 0.015 + time * 0.5) * 1.8) * 20 + Math.sin(turn * 5) * 13) * loose;
    y -= gone * gone * 16;

    const left = Math.floor(x);
    const top = Math.floor(y);
    if (left < 0 || top < 0 || left >= width - 1 || top >= height - 1) continue;
    const tint = age * age;
    const sand = isSand(index);
    // Grains of sand catch the light differently: from a darker one to a nearly white one
    const shine = sand ? ((index * 7) % 11) / 10 : 0.36;
    const white = Math.max(0, shine - 0.36) * 0.85;
    const shade = 0.72 + Math.min(shine, 0.36) * 0.78;
    const r = mix(mix(light[0], color[index * 3], tint) * shade, 255, white);
    const g = mix(mix(light[1], color[index * 3 + 1], tint) * shade, 255, white);
    const b = mix(mix(light[2], color[index * 3 + 2], tint) * shade, 255, white);
    const strength = Math.min(1, age * 8) * (1 - gone);
    // Over the four pixels it touches, or it would jump from one to the next
    const partX = x - left;
    const partY = y - top;
    // More than a pixel can hold makes the middle of a grain of sand solid
    const amount = strength * (sand ? 520 : 140 + 75 * Math.sin(turn * 3));
    const at = (top * width + left) * 4;
    dab(data, at, r, g, b, amount * (1 - partX) * (1 - partY));
    dab(data, at + 4, r, g, b, amount * partX * (1 - partY));
    dab(data, at + width * 4, r, g, b, amount * (1 - partX) * partY);
    dab(data, at + width * 4 + 4, r, g, b, amount * partX * partY);
    const cell = (Math.round(y / HAZE) * across + Math.round(x / HAZE)) * 4;
    grid[cell] += r * strength;
    grid[cell + 1] += g * strength;
    grid[cell + 2] += b * strength;
    grid[cell + 3] += strength;
  }

  for (const step of [4, across * 4, 4, across * 4, 4, across * 4]) {
    spread(grid, other, across, down, step);
    [grid, other] = [other, grid];
  }
  const fog = haze.image.data;
  for (let at = 0; at < fog.length; at += 4) {
    const amount = grid[at + 3];
    if (amount < 0.01) {
      fog[at + 3] = 0;
      continue;
    }
    fog[at] = grid[at] / amount;
    fog[at + 1] = grid[at + 1] / amount;
    fog[at + 2] = grid[at + 2] / amount;
    // Thicker in some places than in others, and that drifts too
    const x = (at / 4) % across;
    const y = Math.floor(at / 4 / across);
    const patch = Math.sin(x * 0.17 + time * 0.7 + Math.sin(y * 0.23 - time * 0.4) * 1.6) * Math.cos(y * 0.21 + time * 0.5 + x * 0.05);
    fog[at + 3] = (185 + 50 * patch) * (1 - Math.exp(-amount * 0.3));
  }
  haze.context.putImageData(haze.image, 0, 0);
  dust.context.putImageData(dust.image, 0, 0);
  context.imageSmoothingEnabled = true;
  context.drawImage(haze.canvas, -HAZE / 2, -HAZE / 2, across * HAZE, down * HAZE);
  context.drawImage(dust.canvas, 0, 0);
}
