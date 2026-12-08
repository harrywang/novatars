#!/usr/bin/env node
/**
 * Import DrawKit's "Notion Avatar Creator - Free" parts into art/, numbered from 1.
 *
 *   node scripts/import-drawkit.mjs <folder with face/ eyes/ mouth/ hair/ outfit/ accessories/>
 *
 * Source: https://www.figma.com/community/file/1159777445438667306 by DrawKit, licensed
 * CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changes made on import: each
 * part is placed on the novatars 1080 canvas, outfits are moved and scaled the way the original
 * creator stacks them, and the single accessories group is split into beard, glasses and
 * accessories so they can be combined. See NOTICE.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2];
if (!SRC || !fs.existsSync(path.join(SRC, 'face'))) throw new Error('usage: import-drawkit.mjs <avatar-elements folder>');
const OUT = path.join(ROOT, 'art');

const inner = (f) => fs.readFileSync(f, 'utf8').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
// a nested <svg> scales the 306-unit part to the 1080 canvas and clips it to the square
const place = (body, transform = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080"><svg width="1080" height="1080" viewBox="0 0 306 306" overflow="hidden">${transform ? `<g transform="${transform}">${body}</g>` : body}</svg></svg>\n`;
// outfits are 306x343: contained in the square, then moved down 10% (as the original creator does)
const OUTFIT = `translate(${((306 - (306 * 306) / 343) / 2).toFixed(2)} 30.6) scale(${(306 / 343).toFixed(4)})`;

const list = (dir) => fs.readdirSync(path.join(SRC, dir)).filter((f) => f.endsWith('.svg')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const acc = (name) => path.join(SRC, 'accessories', `Accesories=${name}.svg`);

const layers = {
  outfit: list('outfit').map((f) => [path.join(SRC, 'outfit', f), OUTFIT]),
  ...Object.fromEntries(['face', 'eyes', 'mouth', 'hair'].map((l) => [l, list(l).map((f) => [path.join(SRC, l, f)])])),
  beard: ['Beard 1', 'Beard 2', 'Beard 3', 'Beard 4', 'Mousthace 1', 'Mousthace 2', 'Mousthace 3', 'Mousthace 4'].map((n) => [acc(n)]),
  glasses: ['Glasses', 'Rounded Glasses', 'Stylish Glasses', 'Futuristic Glasses'].map((n) => [acc(n)]),
  accessories: ['Cap', 'Earphone', 'Mask', 'Mask Google', 'Waitress Tie', 'Blush'].map((n) => [acc(n)]),
};

// novatars' own parts, already on the 1080 canvas, are appended after DrawKit's:
// art-extra/<layer>/<layer>-1.svg, -2.svg ... (they survive every re-import)
const EXTRA = path.join(ROOT, 'art-extra');
const extra = (layer) => {
  const dir = path.join(EXTRA, layer);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^.+-\d+\.svg$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
};

// read and check every input first, so a missing file never leaves art/ half-written
const out = Object.entries(layers).map(([layer, files]) => {
  for (const [f] of files) if (!fs.existsSync(f)) throw new Error(`missing ${path.relative(SRC, f)}; nothing was changed`);
  return [layer, [...files.map(([f, t]) => place(inner(f), t)), ...extra(layer)]];
});
fs.rmSync(OUT, { recursive: true, force: true });
for (const [layer, svgs] of out) {
  fs.mkdirSync(path.join(OUT, layer), { recursive: true });
  svgs.forEach((svg, i) => fs.writeFileSync(path.join(OUT, layer, `${layer}-${i + 1}.svg`), svg));
  console.log(`${layer}: ${svgs.length}`);
}

// which parts clash: the cap is the only hat; quiffs, buns and the mohawk (hair 33) poke through it;
// long and feminine styles rarely get a beard (see fitHats / fitStyle in src/index.js)
const meta = { headgear: { accessories: [1] }, tallHair: [4, 10, 11, 24, 32, 33], rareBeard: [3, 6, 9, 11, 13, 19, 20, 21, 27, 28, 29, 30, 31, 32], rare: { glasses: [4], accessories: [4] } };
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta) + '\n');
