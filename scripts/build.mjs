#!/usr/bin/env node
/**
 * Compiles an art folder into src/parts.js, a plain data module that works in
 * Node and the browser without fs or a bundler.
 *
 *   node scripts/build.mjs                 # novatars' own art (art/), the default
 *   node scripts/build.mjs --source <dir>  # another art folder with the same layout
 *
 * For every file it strips the XML wrapper, keeps only ids that are referenced
 * (made unique per avatar at render time via a %ID% token), positions the part
 * on the shared 1080x1080 canvas, and measures its painted bounding box so
 * render() can crop to it (fit 'tight').
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--source');
const SOURCE = arg > 0 ? process.argv[arg + 1] : 'art';
const SRC_DIR = path.join(ROOT, SOURCE);
const OUT = path.join(ROOT, 'src', 'parts.js');
if (!fs.existsSync(SRC_DIR)) throw new Error(`No such art folder: ${SOURCE}/`);

let Resvg = null;
try {
  ({ Resvg } = await import('@resvg/resvg-js'));
} catch {
  console.warn('warning: @resvg/resvg-js not installed (npm install), so part bounds are not measured and avatars will not be centred');
}

function clean(svg, key) {
  let s = svg
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<title>[\s\S]*?<\/title>/g, '')
    .replace(/<desc>[\s\S]*?<\/desc>/g, '')
    .replace(/^[\s\S]*?<svg\b[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '');

  const referenced = new Set();
  // url(#id), url('#id') and url("#id") (also &quot;-quoted), plus href / xlink:href
  const URL_REF = /url\(\s*(?:&quot;|["'])?#([^)\s"'&]+)(?:&quot;|["'])?\s*\)/g;
  for (const m of s.matchAll(URL_REF)) referenced.add(m[1]);
  for (const m of s.matchAll(/href="#([^"]+)"/g)) referenced.add(m[1]);
  let n = 0;
  const rename = new Map([...referenced].map((id) => [id, `%ID%${key}-${n++}`]));
  s = s.replace(/\sid="([^"]*)"/g, (_, id) => (rename.has(id) ? ` id="${rename.get(id)}"` : ''));
  s = s.replace(URL_REF, (_, id) => `url(#${rename.get(id) ?? id})`);
  s = s.replace(/href="#([^"]+)"/g, (_, id) => `href="#${rename.get(id) ?? id}"`);
  s = s.replace(/\sxmlns(:\w+)?="[^"]*"/g, '');
  // path data: relative commands, one decimal (far finer than a pixel on the art's 306-unit grid)
  s = s.replace(/\sd="([^"]*)"/g, (_, d) => ` d="${compactPath(d)}"`);

  return s.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
}

const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const r1 = (v) => Math.round(v * 10) / 10;
const fmt = (v) => (Object.is(v, -0) ? 0 : v).toString().replace(/^(-?)0\./, '$1.');

/**
 * Rewrite SVG path data as relative commands with one decimal, joined as tightly as
 * SVG allows. Every offset is taken from the rounded point already written, so
 * rounding never drifts along a path.
 */
function compactPath(d) {
  // cursor parser: arc flags are single characters and may be written with no separator ("a5 5 0 015 5")
  let pos = 0;
  const skip = () => { while (pos < d.length && /[\s,]/.test(d[pos])) pos++; };
  const peekCmd = () => { skip(); return /[a-zA-Z]/.test(d[pos] ?? '') ? d[pos++] : null; };
  const number = () => {
    skip();
    const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(d.slice(pos));
    if (!m) throw new Error(`bad path data near "${d.slice(pos, pos + 12)}"`);
    pos += m[0].length;
    return Number(m[0]);
  };
  const flag = () => {
    skip();
    if (d[pos] !== '0' && d[pos] !== '1') throw new Error(`bad arc flag near "${d.slice(pos, pos + 12)}"`);
    return Number(d[pos++]);
  };
  const more = () => { skip(); return pos < d.length; };
  let cmd = '';
  let x = 0, y = 0, sx = 0, sy = 0; // exact current point and subpath start
  let px = 0, py = 0, psx = 0, psy = 0; // the same, as written (rounded)
  let out = '', prevCmd = '', prevNum = null;
  const write = (c, nums) => {
    if (c !== prevCmd || c === 'm') { out += c; prevNum = null; }
    for (const n of nums) {
      const t = fmt(n);
      // a separator is needed unless the next number starts with '-', or with '.' after a number that has a dot
      if (prevNum != null && !(t[0] === '-' || (t[0] === '.' && prevNum.includes('.')))) out += ' ';
      out += t; prevNum = t;
    }
    prevCmd = c;
  };
  while (more()) {
    cmd = peekCmd() ?? cmd;
    const C = cmd.toUpperCase(), rel = cmd !== C, n = ARGS[C];
    if (n === undefined) throw new Error(`unsupported path command "${cmd}"`);
    if (C === 'Z') { write('z', []); x = sx; y = sy; px = psx; py = psy; continue; }
    const a = Array.from({ length: n }, (_, k) => (C === 'A' && (k === 3 || k === 4) ? flag() : number()));
    const X = (v) => (rel ? x + v : v), Y = (v) => (rel ? y + v : v); // to absolute
    const dx = (abs) => r1(abs - px), dy = (abs) => r1(abs - py); // absolute → relative to the written point
    let nums, nx, ny;
    if (C === 'H') { nx = X(a[0]); ny = y; nums = [dx(nx)]; }
    else if (C === 'V') { nx = x; ny = Y(a[0]); nums = [dy(ny)]; }
    else if (C === 'A') { nx = X(a[5]); ny = Y(a[6]); nums = [r1(a[0]), r1(a[1]), r1(a[2]), a[3], a[4], dx(nx), dy(ny)]; }
    else {
      nums = a.map((v, k) => (k % 2 ? dy(Y(v)) : dx(X(v))));
      nx = X(a[n - 2]); ny = Y(a[n - 1]);
    }
    write(C.toLowerCase(), nums);
    // advance the written point by exactly what was written
    if (C === 'V') py = r1(py + nums[0]);
    else if (C === 'H') px = r1(px + nums[0]);
    else { px = r1(px + nums[nums.length - 2]); py = r1(py + nums[nums.length - 1]); }
    x = nx; y = ny;
    if (C === 'M') { sx = x; sy = y; psx = px; psy = py; cmd = rel ? 'l' : 'L'; }
  }
  return out;
}

const isNone = (body) => !/<(path|circle|ellipse|rect|line|polygon|polyline)\b/.test(body);

// painted bounds on the 1080 canvas, strokes included, measured with a margin
const SCALE = 0.5, MARGIN = 400, SIDE = (1080 + 2 * MARGIN) * SCALE;
function measure(body) {
  if (!Resvg || !body) return null;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}" viewBox="${-MARGIN} ${-MARGIN} ${1080 + 2 * MARGIN} ${1080 + 2 * MARGIN}" fill="none">${body.replaceAll('%ID%', 'm-')}</svg>`;
  const px = new Resvg(svg, { font: { loadSystemFonts: false } }).render().pixels;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++)
      if (px[(y * SIDE + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x0 === Infinity) return null;
  const c = (v) => Math.round(v / SCALE - MARGIN);
  return [c(x0), c(y0), c(x1 + 1), c(y1 + 1)];
}


const BOUNDS = {};
function readCategory(dir, category) {
  const files = fs
    .readdirSync(dir)
    .map((f) => ({ f, m: f.match(new RegExp(`^${category}-(\\d+)\\.svg$`)) }))
    .filter((x) => x.m)
    .sort((a, b) => a.m[1] - b.m[1]);
  const list = files.map(({ f, m }, pos) => {
    if (Number(m[1]) !== pos + 1) throw new Error(`${category}: files are numbered from 1; expected ${category}-${pos + 1}.svg, found ${f}`);
    const n = pos + 1;
    const key = `${category}-${n}`;
    const svg = fs.readFileSync(path.join(dir, f), 'utf8');
    const body = clean(svg, key);
    if (isNone(body)) {
      throw new Error(`${f} draws nothing; leave a layer's "none" out instead of adding an empty file`);
    }
    BOUNDS[key] = measure(body);
    return body;
  });
  // slot 0 is "none": empty for optional layers, never picked for always-drawn ones
  return [null, ...list];
}

const parts = {};
for (const entry of fs.readdirSync(SRC_DIR, { withFileTypes: true }))
  if (entry.isDirectory()) parts[entry.name] = readCategory(path.join(SRC_DIR, entry.name), entry.name);
for (const [k, v] of Object.entries(BOUNDS)) if (!v) delete BOUNDS[k];

// Clash rules (art/meta.json): which accessories are hats, which hair pokes through one,
// which hairstyles rarely get a beard, and which variants are rare gags. Hand-picked, not measured.
const meta = fs.existsSync(path.join(SRC_DIR, 'meta.json')) ? JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'meta.json'), 'utf8')) : {};
const COMPAT = {
  headgear: meta.headgear ?? {},
  tallHair: meta.tallHair ?? [],
  rareBeard: meta.rareBeard ?? [],
  rare: meta.rare ?? {},
};

const sortObj = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
const body = `// Generated by scripts/build.mjs from ${SOURCE}/ — do not edit by hand.
/** Which art folder this was built from. */
export const SOURCE = ${JSON.stringify(SOURCE)};

/** Part drawings per category, positioned on a 1080x1080 canvas. null = "none". */
export const PARTS = ${JSON.stringify(sortObj(parts), null, 1)};

/** Painted bounding box [minX, minY, maxX, maxY] of each part. */
export const BOUNDS = ${JSON.stringify(BOUNDS)};

/** Clash rules: hats, hair that pokes through them, hairstyles that rarely get a beard, rare gags. */
export const COMPAT = ${JSON.stringify(COMPAT)};

`;
fs.writeFileSync(OUT, body);

const summary = Object.entries(parts)
  .map(([k, v]) => `${k}:${v.filter(Boolean).length}`)
  .join('  ');
console.log(`wrote ${path.relative(ROOT, OUT)} from ${SOURCE}/ (${(body.length / 1024).toFixed(0)} KB)\n${summary}`);
