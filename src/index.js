import { PARTS, BOUNDS, SOURCE, COMPAT } from './parts.js';
import { hashSeed, rng } from './random.js';

export { PARTS, BOUNDS, SOURCE, COMPAT };

/** Paint order, back to front. */
export const LAYERS = ['outfit', 'face', 'eyes', 'mouth', 'hair', 'beard', 'glasses', 'accessories'];

/**
 * Chance that an optional layer is drawn at all. Layers that have no "none"
 * variant (outfit, face, eyes, mouth) are always drawn.
 */
export const DEFAULT_WEIGHTS = { hair: 0.96, beard: 0.3, glasses: 0.3, accessories: 0.3 };

/** Layers that can be left out; for them variant 0 means "none". Parts are numbered from 1 like their files. */
export const OPTIONAL = Object.keys(DEFAULT_WEIGHTS);

/** Gag variants (COMPAT.rare) are picked at this weight; everyday ones at 1. */
const RARE = 0.4;

/** Background colours used when background is 'random'. */
export const PALETTE = [
  '#fa541c', '#faad14', '#fadb14', '#a0d911', '#52c41a', '#13c2c2',
  '#1890ff', '#2f54eb', '#722ed1', '#eb2f96', '#bfbfbf', '#ffd8bf',
  '#d9f7be', '#bae7ff', '#efdbff', '#fff1b8',
];

const CANVAS = 1080;
/** Room around the figure for the 20-unit sticker outline plus a little air. */
const PAD = 32;

// Real variants per layer (1..n; slot 0 is "none") and their pick weights, computed once.
const REAL = Object.fromEntries(LAYERS.map((l) => [l, PARTS[l].map((p, i) => (p ? i : 0)).filter((i) => i > 0)]));
const WEIGHT = Object.fromEntries(LAYERS.map((l) => [l, REAL[l].map((i) => (COMPAT.rare?.[l]?.includes(i) ? RARE : 1))]));

/** The real variant numbers of a layer, without "none": [1, 2, ..., n]. */
export function variants(layer) {
  if (!REAL[layer]) throw new Error(`Unknown layer "${layer}". Layers: ${LAYERS.join(', ')}`);
  return REAL[layer];
}

/** Lowest valid variant number of a layer: 0 ("none") for optional layers, 1 for always-drawn ones. */
export function minVariant(layer) {
  return OPTIONAL.includes(layer) ? 0 : 1;
}

/** Number of selectable variants per layer, counting "none" as one variant. */
export function variantCounts() {
  return Object.fromEntries(LAYERS.map((l) => [l, REAL[l].length + (OPTIONAL.includes(l) ? 1 : 0)]));
}

/** Number of distinct part combinations (before facing and background). */
export function combinations(weights = DEFAULT_WEIGHTS) {
  return LAYERS.reduce((n, l) => n * (REAL[l].length + (OPTIONAL.includes(l) && (weights[l] ?? 1) < 1 ? 1 : 0)), 1);
}

function pick(layer, seed, weights) {
  // each layer draws from its own stream, so overriding or adding variants to
  // one layer never reshuffles the others for the same seed
  const r = rng(`${layer}|${seed}`);
  if (OPTIONAL.includes(layer) && r() >= (weights[layer] ?? 1)) return 0;
  const real = REAL[layer], w = WEIGHT[layer];
  let t = r() * w.reduce((a, b) => a + b, 0);
  for (let k = 0; k < real.length; k++) if ((t -= w[k]) < 0) return real[k];
  return real[real.length - 1];
}

/**
 * Pick a random avatar "genome": one variant number per layer plus a few
 * global traits. Every call gives a new avatar. Pass options.seed only if you
 * want the same avatar back for the same input (e.g. a user id).
 *
 * @param {object} [options]
 * @param {string|number} [options.seed] optional; omitted = random
 * @param {object} [options.parts] fixed variant per layer, e.g. { hair: 3, glasses: 0 }
 * @param {object} [options.weights] chance (0..1) that each optional layer appears
 * @param {'right'|'left'|'random'} [options.facing] which way the avatar looks (default 'right',
 *        the way the parts are drawn); 'random' picks one per avatar
 * @param {string|null} [options.background] CSS colour, 'random', or null for none
 * @param {'circle'|'square'|'none'} [options.shape]
 */
export function genome(options = {}) {
  const seed = options.seed == null ? randomSeed() : String(options.seed);
  const weights = { ...DEFAULT_WEIGHTS, ...options.weights };
  const g = { seed };
  for (const layer of LAYERS) g[layer] = pick(layer, seed, weights);

  const pinned = options.parts ?? {};
  for (const [layer, index] of Object.entries(pinned)) {
    if (!PARTS[layer]) throw new Error(`Unknown layer "${layer}". Layers: ${LAYERS.join(', ')}`);
    const min = minVariant(layer);
    if (!Number.isInteger(index) || index < min || index >= PARTS[layer].length)
      throw new Error(`${layer} must be an integer from ${min} to ${PARTS[layer].length - 1}${min ? '' : ' (0 = none)'}`);
    g[layer] = index;
  }

  const r = rng(`traits|${seed}`);
  const coin = r(), colour = r();
  const facing = options.facing ?? 'right';
  if (!['right', 'left', 'random'].includes(facing)) throw new Error(`facing must be 'right', 'left' or 'random'`);
  g.facing = facing === 'random' ? (coin < 0.5 ? 'left' : 'right') : facing;
  g.background = options.background === 'random' ? PALETTE[Math.floor(colour * PALETTE.length)] : options.background ?? null;
  g.shape = options.shape ?? 'circle';
  if (!['circle', 'square', 'none'].includes(g.shape)) throw new Error(`shape must be 'circle', 'square' or 'none'`);

  fitHats(g, pinned);
  fitStyle(g, pinned, options.weights?.beard);
  return g;
}

/**
 * No hair poking through a hat: unpinned hair is swapped for hair that fits;
 * when the hair is pinned, an unpinned hat goes instead.
 */
function fitHats(g, pinned) {
  if (!COMPAT.headgear.accessories?.includes(g.accessories) || !COMPAT.tallHair.includes(g.hair)) return;
  if (!('hair' in pinned)) {
    const ok = REAL.hair.filter((i) => !COMPAT.tallHair.includes(i));
    g.hair = ok[Math.floor(rng(`hat|${g.seed}`)() * ok.length)];
  } else if (!('accessories' in pinned)) {
    g.accessories = 0;
  }
}

/**
 * Keep the random mix believable: beards and moustaches are rare (not banned) with
 * long and feminine hairstyles. Pinned parts and an explicit beard weight are left alone.
 */
function fitStyle(g, pinned, beardWeight) {
  if (COMPAT.rareBeard.includes(g.hair) && !('beard' in pinned) && beardWeight == null && g.beard !== 0 && rng(`beard-style|${g.seed}`)() < 0.85)
    g.beard = 0;
}

/**
 * Render a genome (from genome() or hand-written) to an SVG string.
 *
 * @param {object} g genome
 * @param {object} [options]
 * @param {number|string} [options.size] width/height attribute; omit for a fluid SVG
 * @param {boolean} [options.outline] white "sticker" outline around the figure (default false)
 * @param {string} [options.idPrefix] prefix for internal ids; default derived from the SVG itself,
 *        so identical output shares ids and different output never collides on a page
 * @param {string} [options.title] accessible title
 * @param {boolean} [options.clip] clip the figure to the background shape
 *        (default: on whenever there is a background)
 * @param {'contain'|'tight'} [options.fit] how the square frame is chosen.
 *        'contain' (default): the art's own 1080 square, so every avatar has the same scale and the shoulders meet the bottom edge.
 *        'tight': crop close to each figure, so every avatar fills its frame.
 */
export function render(g, options = {}) {
  const layers = LAYERS.map((layer) => {
    const part = PARTS[layer][g[layer] ?? 0];
    if (part === undefined) throw new Error(`${layer} variant ${g[layer]} does not exist`);
    return part ?? '';
  });

  const fit = options.fit ?? 'contain';
  if (fit !== 'contain' && fit !== 'tight') throw new Error(`fit must be 'contain' or 'tight'`);
  // 'contain': the art's own square, so shoulders meet the bottom edge and heads line up;
  // 'tight': a square centred on the painted bounds of the chosen parts
  let side = CANVAS, vx = 0, vy = 0;
  if (fit === 'tight') {
    const box = figureBounds(g);
    side = Math.ceil(Math.max(box[2] - box[0], box[3] - box[1]) + 2 * PAD);
    vx = Math.round((box[0] + box[2] - side) / 2);
    vy = Math.round((box[1] + box[3] - side) / 2);
  }
  const half = side / 2;
  const shape = (attrs) =>
    g.shape === 'square'
      ? `<rect x="${vx}" y="${vy}" width="${side}" height="${side}" rx="${Math.round(side * 0.09)}"${attrs}/>`
      : g.shape === 'none'
        ? `<rect x="${vx}" y="${vy}" width="${side}" height="${side}"${attrs}/>`
        : `<circle cx="${vx + half}" cy="${vy + half}" r="${half}"${attrs}/>`;
  const bg = g.background ? shape(` fill="${esc(g.background)}"`) : '';
  const outline = options.outline ?? false;
  const clip = options.clip ?? Boolean(g.background);

  // ids are written as %ID% placeholders (as in the parts) and filled in at the end
  const defs = [
    outline
      ? `<filter id="%ID%outline" x="-20%" y="-20%" width="140%" height="140%" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse" color-interpolation-filters="linearRGB"><feMorphology operator="dilate" radius="20 20" in="SourceAlpha" result="m"/><feFlood flood-color="#fff" result="f"/><feComposite in="f" in2="m" operator="in" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
      : '',
    clip ? `<clipPath id="%ID%clip">${shape('')}</clipPath>` : '',
  ].join('');
  const size = options.size != null ? ` width="${esc(options.size)}" height="${esc(options.size)}"` : '';
  const title = options.title ? `<title>${esc(options.title)}</title>` : '';
  const attrs = [outline ? `filter="url(#%ID%outline)"` : '', g.facing === 'left' ? `transform="matrix(-1 0 0 1 ${CANVAS} 0)"` : '']
    .filter(Boolean)
    .join(' ');
  let figure = `<g ${attrs}>${layers.join('')}</g>`;
  if (clip) figure = `<g clip-path="url(#%ID%clip)">${figure}</g>`;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${side} ${side}"${size} fill="none" role="img">` +
    title + (defs ? `<defs>${defs}</defs>` : '') + bg + figure + '</svg>';
  // a hash of the output itself: identical SVGs share ids harmlessly, different ones never collide
  const prefix = options.idPrefix ?? `nv${hashSeed(svg).toString(36)}-`;
  return svg.replaceAll('%ID%', prefix);
}

/** Union of the painted bounds of every drawn part, after mirroring for facing left: [minX, minY, maxX, maxY]. */
export function figureBounds(g) {
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of LAYERS) {
    const p = BOUNDS[`${l}-${g[l]}`];
    if (p) b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[2]), Math.max(b[3], p[3])];
  }
  if (b[0] === Infinity) return [0, 0, CANVAS, CANVAS];
  return g.facing === 'left' ? [CANVAS - b[2], b[1], CANVAS - b[0], b[3]] : b;
}

/** One call: a new random avatar as an SVG string. Accepts every genome() and render() option. */
export function createAvatar(options = {}) {
  return render(genome(options), options);
}

function randomSeed() {
  const c = globalThis.crypto;
  if (c?.getRandomValues) return Array.from(c.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('');
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

/** Compact, URL-safe code for a genome, e.g. "2.1.1.5.16.5.0.0" (".l" at the end when facing left). Round-trips through decode(). */
export function encode(g) {
  return LAYERS.map((l) => g[l]).join('.') + (g.facing === 'left' ? '.l' : '');
}

/** Genome from an avatar code. Traits the code does not hold (background, shape) come from `extra`. */
export function decode(code, extra = {}) {
  const bits = String(code).split('.');
  const g = { facing: bits.at(-1) === 'l' ? 'left' : 'right', background: null, shape: 'circle', ...extra };
  LAYERS.forEach((l, i) => {
    const n = Number(bits[i]);
    if (!Number.isInteger(n) || n < minVariant(l) || n >= PARTS[l].length) throw new Error(`Bad avatar code "${code}" at ${l}`);
    g[l] = n;
  });
  return g;
}

/** data: URI for <img src> or CSS backgrounds. */
export function toDataUri(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function esc(v) {
  return String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

export default createAvatar;
