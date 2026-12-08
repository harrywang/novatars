#!/usr/bin/env node
/**
 * Builds the README images: the cover (50 avatars from fixed seeds in a 10 x 5 grid) and
 * a strip showing the parts novatars drew itself.
 *
 *   node scripts/cover.mjs     # writes docs/cover.svg and docs/own-parts.svg
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAvatar } from '../src/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'cover.svg');
const COLS = 10, ROWS = 5, CELL = 120, GAP = 12;

const W = COLS * CELL + (COLS + 1) * GAP, H = ROWS * CELL + (ROWS + 1) * GAP;
const cells = Array.from({ length: COLS * ROWS }, (_, i) => {
  const x = GAP + (i % COLS) * (CELL + GAP), y = GAP + Math.floor(i / COLS) * (CELL + GAP);
  // each avatar's ids come from a hash of its own SVG, so 50 nested SVGs never clash
  const svg = createAvatar({ seed: `cover-${i + 1}`, facing: 'random', background: '#FFF3E0' });
  return svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${CELL}" height="${CELL}" `);
});
const doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="16" fill="#fff"/>${cells.join('')}</svg>\n`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, doc);
console.log(`wrote ${path.relative(ROOT, OUT)} (${(doc.length / 1024).toFixed(0)} KB)`);

// docs/own-parts.svg: the parts novatars drew itself (art-extra/), three avatars each
const OWN = [{ accessories: 7 }, { hair: 33 }];
const own = OWN.flatMap((parts, p) => [0, 1, 2].map((k) => createAvatar({ seed: `own-${p}-${k}`, facing: k === 1 ? 'left' : 'right', background: '#FFF3E0', parts })));
const OW = own.length * (CELL + GAP) + GAP, OH = CELL + 2 * GAP;
const ownDoc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${OW} ${OH}" width="${OW}" height="${OH}"><rect width="${OW}" height="${OH}" rx="16" fill="#fff"/>${own
  .map((svg, i) => svg.replace('<svg ', `<svg x="${GAP + i * (CELL + GAP)}" y="${GAP}" width="${CELL}" height="${CELL}" `))
  .join('')}</svg>\n`;
fs.writeFileSync(path.join(ROOT, 'docs', 'own-parts.svg'), ownDoc);
console.log(`wrote docs/own-parts.svg (${(ownDoc.length / 1024).toFixed(0)} KB)`);
