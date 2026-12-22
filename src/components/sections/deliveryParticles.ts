/*
 * The file becomes its result. The result is cut into pieces: each one leaves the file as a grain of light when
 * the beam reaches it, grows on its way, and docks where it belongs. Once the whole file has passed, the pieces
 * open one after the other and the real component is seen through them. It is not clipped, which would redraw a
 * large picture on every frame: the canvas lies over it and covers whatever is not open yet.
 * How the pieces look, fly and open is the formation; every step of the pipeline has its own.
 */

/** Share of the step in which the file passes the beam. */
export const SCAN_START = 0.08;
export const SCAN_END = 0.46;
/** From here the pieces open: never before the file is through. */
export const FORM_AT = 0.48;
const OPEN_SPAN = 0.18;
const OPEN_TIME = 0.05;
const FORMED_AT = FORM_AT + OPEN_SPAN + OPEN_TIME;
/** When the finished component checks off its four parts. */
export const REVEAL = [0.73, 0.78, 0.83, 0.88] as const;

const FLIGHT = 0.18;
const COLOR_STEPS = 10;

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
interface Point {
  x: number;
  y: number;
}

interface Piece extends Point {
  row: number;
  column: number;
  birth: number;
  dock: number;
  open: number;
  from: Point;
  phase: number;
  /** From the light of the beam to the colour of its place */
  colors: readonly string[];
}

interface Formation {
  /** Size of a piece */
  cell: readonly [number, number];
  shape: 'square' | 'circle' | 'diamond';
  /** Which pieces come first, by their place in the result (0 to 1 each way) */
  order: (x: number, y: number) => number;
  /** Where a piece is on its way, and how far it is turned */
  fly: (piece: Piece, age: number) => Point & { turn?: number };
  /** When a piece opens (0 to 1), by its turn (0 to 1); evenly without it */
  pace?: (turn: number) => number;
  /** Leaves the beam level with its place, instead of from the code */
  level?: boolean;
}

const travel = ({ from, x, y }: Piece, amount: number) => ({ x: mix(from.x, x, amount), y: mix(from.y, y, amount) });

const FORMATIONS = {
  /** Blocks are thrown up, fall into place and stack from the ground */
  blocks: {
    cell: [14, 14],
    shape: 'square',
    order: (x, y) => 1 - y + x * 0.25,
    fly: (piece, age) => {
      const at = travel(piece, smooth(age));
      return { x: at.x, y: at.y - Math.sin(age * Math.PI) * (70 + piece.phase * 12), turn: (1 - age) ** 2 * (piece.phase - 3) };
    },
  },
  /** Bubbles drift over and swell until they run together */
  bubbles: {
    cell: [13, 13],
    shape: 'circle',
    order: (x, y) => Math.hypot(x - 0.2, (y - 0.75) * 0.8),
    fly: (piece, age) => {
      const at = travel(piece, smooth(age));
      const sway = Math.sin(age * Math.PI);
      return { x: at.x + Math.cos(piece.phase + age * 5) * 16 * sway, y: at.y + Math.sin(piece.phase + age * 5) * 26 * sway };
    },
  },
  /** Bars slide out of the beam, one layer under the other, as an image is built */
  layers: {
    cell: [46, 11],
    shape: 'square',
    level: true,
    order: (x, y) => Math.floor(y * 7) / 7 + (1 - x) * 0.12,
    fly: (piece, age) => travel(piece, easeOut(age)),
  },
  /** Diamonds stream over in a ribbon and take over in three waves, as a canary does: 20%, 60%, then everything */
  waves: {
    cell: [13, 13],
    shape: 'diamond',
    order: (x, y) => x + Math.sin(y * Math.PI * 2) * 0.07,
    pace: (turn) => {
      if (turn < 0.2) return turn;
      return turn < 0.6 ? 0.36 + (turn - 0.2) * 0.6 : 0.76 + (turn - 0.6) * 0.6;
    },
    fly: (piece, age) => {
      const at = travel(piece, smooth(age));
      return { x: at.x, y: at.y + Math.sin(age * Math.PI * 2 + piece.birth * 12) * Math.sin(age * Math.PI) * 58 };
    },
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
const LATER = 'defs, clipPath, .flask-level, .flask-light, .flask-fumes, .flask-shadow';
/** Where a place is tested against a large shape: the middle, then near its corners */
const CORNERS = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]] as const;
const SHAPES = 'path, rect, circle, ellipse, polyline';

interface Stage {
  stage: HTMLElement;
  card: HTMLElement;
  beam: HTMLElement;
  output: HTMLElement;
  vertical: boolean;
}

export interface Build {
  formation: Formation;
  /** Row by row, so open neighbours can be joined */
  pieces: readonly Piece[];
  /** The box of the result, and the background that hides it */
  cover: { x: number; y: number; width: number; height: number; color: string };
}

/** Reads the file and the hidden result off the page, and plans the way of every piece. */
export function planBuild(name: FormationName, { stage, card, beam, output, vertical }: Stage): Build {
  const formation: Formation = FORMATIONS[name];
  const origin = stage.getBoundingClientRect();
  const area = output.getBoundingClientRect();
  const corner = { x: area.left - origin.left, y: area.top - origin.top };
  const columns = Math.max(1, Math.round(area.width / formation.cell[0]));
  const rows = Math.max(1, Math.round(area.height / formation.cell[1]));
  const width = area.width / columns;
  const height = area.height / rows;
  const theme = getComputedStyle(stage);
  const token = (name: string): Rgb => toRgb(theme.getPropertyValue(name).trim()) ?? [167, 139, 250];
  const [light, second] = [token('--purple'), token('--cyan')];
  const known = new Map<string, Rgb | null>();
  const colorOf = (value: string) => {
    if (!known.has(value)) known.set(value, toRgb(value));
    return known.get(value) ?? null;
  };

  // The colour of every piece is that of what it turns into; places without one stay empty
  const places: (Rgb | undefined)[] = Array(columns * rows);
  const cover = (box: DOMRect, color: Rgb, inside?: (x: number, y: number) => boolean) => {
    const left = Math.max(0, Math.floor((box.left - area.left - 1) / width));
    const right = Math.min(columns - 1, Math.floor((box.right - area.left + 1) / width));
    const top = Math.max(0, Math.floor((box.top - area.top - 1) / height));
    const bottom = Math.min(rows - 1, Math.floor((box.bottom - area.top + 1) / height));
    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        const [x, y] = [area.left + column * width, area.top + row * height];
        if (inside && !CORNERS.some(([across, down]) => inside(x + across * width, y + down * height))) continue;
        places[row * columns + column] = color;
      }
    }
  };
  const picture = Array.from(output.querySelectorAll('img')).find((image) => image.getClientRects().length > 0);
  if (picture) {
    // One pixel for each place: what the picture shows there, on average
    const sample = Object.assign(document.createElement('canvas'), { width: columns, height: rows }).getContext('2d');
    if (sample && picture.naturalWidth > 0) {
      const box = picture.getBoundingClientRect();
      sample.imageSmoothingQuality = 'high';
      sample.drawImage(picture, (box.left - area.left) / width, (box.top - area.top) / height, box.width / width, box.height / height);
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
  for (const box of output.querySelectorAll('.delivery-row, .delivery-pods span, .architecture-legend li')) {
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
  const range = document.createRange();
  const text = token(picture ? '--muted' : '--fg');
  for (const line of output.querySelectorAll('.delivery-row strong, .delivery-result-title, .architecture-names span')) {
    range.selectNodeContents(line);
    cover(range.getBoundingClientRect(), text);
  }

  const slots = places
    .flatMap((color, index) => {
      if (!color) return [];
      const row = Math.floor(index / columns);
      const column = index % columns;
      const order = formation.order((column + 0.5) / columns, (row + 0.5) / rows) + Math.random() * 0.12;
      return [{ row, column, order, color }];
    })
    .sort((a, b) => a.order - b.order);

  // Pieces leave from the words of the file, some from the card around them
  const cardBox = card.getBoundingClientRect();
  const code = card.querySelector('pre')?.firstChild;
  const words = code
    ? Array.from((code.textContent ?? '').matchAll(/\S+/g), (word) => {
        range.setStart(code, word.index);
        range.setEnd(code, word.index + word[0].length);
        return range.getBoundingClientRect();
      })
    : [];
  const beamAt = vertical ? beam.offsetTop : beam.offsetLeft;
  const starts = slots
    .map((_, index) => {
      const box = index % 3 && words.length ? words[Math.floor(Math.random() * words.length)] : cardBox;
      const x = box.left + Math.random() * box.width;
      const y = box.top + Math.random() * box.height;
      const offset = vertical ? (y - cardBox.top) / cardBox.height : (x - cardBox.left) / cardBox.width;
      return {
        birth: progressAt(1 - clamp(offset)),
        from: vertical ? { x: x - origin.left, y: beamAt } : { x: beamAt, y: y - origin.top },
      };
    })
    .sort((a, b) => a.birth - b.birth);

  // What passes first makes what is built first
  const pieces = slots.map(({ row, column, color }, index): Piece => {
    const { birth, from } = starts[index];
    const turn = index / slots.length;
    const open = FORM_AT + (formation.pace?.(turn) ?? turn) * OPEN_SPAN;
    const place = { x: corner.x + (column + 0.5) * width, y: corner.y + (row + 0.5) * height };
    return {
      ...place,
      row,
      column,
      birth,
      open,
      dock: Math.min(birth + FLIGHT, open - 0.01),
      from: formation.level ? (vertical ? { x: place.x, y: beamAt } : { x: beamAt, y: place.y }) : from,
      phase: Math.random() * Math.PI * 2,
      colors: Array.from({ length: COLOR_STEPS + 1 }, (_, step) => {
        const [r, g, b] = [0, 1, 2].map((channel) => Math.round(mix(light[channel], color[channel], step / COLOR_STEPS)));
        return `rgb(${r} ${g} ${b})`;
      }),
    };
  });
  pieces.sort((a, b) => a.row - b.row || a.column - b.column);
  return {
    formation: { ...formation, cell: [width, height] },
    pieces,
    cover: { ...corner, width: area.width, height: area.height, color: theme.backgroundColor },
  };
}

/** Hides the result, but for the places that are open. */
function drawCover(context: CanvasRenderingContext2D, { formation, pieces, cover }: Build, progress: number) {
  const [width, height] = formation.cell;
  // What no piece stands for, such as thin lines, fades in with the last pieces instead of appearing at once
  context.globalAlpha = 1 - smooth(clamp((progress - FORM_AT - OPEN_SPAN) / OPEN_TIME));
  context.fillStyle = cover.color;
  context.fillRect(cover.x - 1, cover.y - 1, cover.width + 2, cover.height + 2);
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'destination-out';
  context.beginPath();
  for (const { x, y, open } of pieces) {
    const opened = easeOut(clamp((progress - open) / OPEN_TIME));
    if (opened <= 0) continue;
    if (formation.shape === 'diamond' && opened < 1) {
      // Reaches the corners of its place when it is twice as large
      const [w, h] = [width * opened, height * opened];
      context.moveTo(x, y - h);
      context.lineTo(x + w, y);
      context.lineTo(x, y + h);
      context.lineTo(x - w, y);
      context.closePath();
    } else if (formation.shape === 'circle' && opened < 1) {
      const radius = opened * Math.hypot(width, height) * 0.52;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, Math.PI * 2);
    } else {
      // A little over the edge, or seams show between open places
      const [w, h] = [width * opened + 1, height * opened + 1];
      context.rect(x - w / 2, y - h / 2, w, h);
    }
  }
  context.fill();
  context.globalCompositeOperation = 'source-over';
}

export function drawPieces(context: CanvasRenderingContext2D, build: Build, progress: number) {
  const { formation, pieces } = build;
  const [width, height] = formation.cell;
  if (progress >= FORM_AT && progress < FORMED_AT) drawCover(context, build, progress);
  for (const piece of pieces) {
    const opened = clamp((progress - piece.open) / OPEN_TIME);
    if (progress <= piece.birth || opened >= 1) continue;
    const age = clamp((progress - piece.birth) / (piece.dock - piece.birth));
    const { x, y, turn = 0 } = age < 1 ? formation.fly(piece, age) : { x: piece.x, y: piece.y };
    // A grain at the beam, a piece of the component where it docks
    const size = mix(0.2, 0.86, age * age) * (1 + 0.25 * Math.sin(opened * Math.PI));
    const shimmer = age < 1 ? 1 : 0.86 + 0.14 * Math.sin(progress * 70 + piece.phase);
    context.globalAlpha = clamp(age * 10) * shimmer * (1 - opened);
    context.fillStyle = piece.colors[Math.round(age * COLOR_STEPS)];
    if (formation.shape === 'diamond') {
      const [w, h] = [Math.max(1.4, (width / 2) * size * 1.1), Math.max(1.4, (height / 2) * size * 1.1)];
      context.beginPath();
      context.moveTo(x, y - h);
      context.lineTo(x + w, y);
      context.lineTo(x, y + h);
      context.lineTo(x - w, y);
      context.fill();
      continue;
    }
    if (formation.shape === 'circle') {
      context.beginPath();
      context.arc(x, y, (Math.min(width, height) / 2) * size, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    const [w, h] = [Math.max(2, width * size), Math.max(2, height * size)];
    if (turn) {
      context.save();
      context.translate(x, y);
      context.rotate(turn);
      context.fillRect(-w / 2, -h / 2, w, h);
      context.restore();
    } else {
      context.fillRect(x - w / 2, y - h / 2, w, h);
    }
  }
  context.globalAlpha = 1;
}
