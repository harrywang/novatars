#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { genome, render, encode, decode, combinations, variantCounts, LAYERS, OPTIONAL } from '../src/index.js';

const HELP = `novatars — mix-and-match SVG avatars

Usage
  novatars                        print one random avatar SVG to stdout
  novatars -n 100 -o out          write 100 random avatars to out/
  novatars --code 2.1.1.5.16.5.0.0   render an exact avatar code again

Options
  -n, --count <n>       number of avatars (more than one needs --out)
  -o, --out <dir>       output directory
  -s, --size <px>       width/height attribute (default: fluid)
  -b, --background <c>  CSS colour or "random"
      --shape <s>       circle | square | none   (default circle)
      --facing <d>      right (default) | left | random
      --outline         add a white sticker outline around the figure
      --set <l=i,...>   pin parts, e.g. --set hair=3,glasses=0
      --code <code>     render a code printed by --print-code
      --print-code      print the code of each avatar to stderr
      --seed <text>     optional: same seed, same avatar (e.g. a user id)
      --stats           print layer counts and number of combinations
  -h, --help
Layers: ${LAYERS.join(', ')}`;

let v;
try {
  ({ values: v } = parseArgs({
    options: {
      count: { type: 'string', short: 'n' },
      out: { type: 'string', short: 'o' },
      size: { type: 'string', short: 's' },
      background: { type: 'string', short: 'b' },
      shape: { type: 'string' },
      facing: { type: 'string' },
      outline: { type: 'boolean' },
      set: { type: 'string' },
      code: { type: 'string' },
      seed: { type: 'string' },
      'print-code': { type: 'boolean' },
      stats: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  }));
} catch (e) {
  fail(e.message);
}

function fail(msg) {
  console.error(`novatars: ${msg}\nRun novatars --help for usage.`);
  process.exit(1);
}

if (v.help) {
  console.log(HELP);
  process.exit(0);
}
if (v.stats) {
  const counts = variantCounts();
  for (const l of LAYERS) console.log(`${l.padEnd(12)} ${String(counts[l]).padStart(3)} variants${OPTIONAL.includes(l) ? ' (with none)' : ''}`);
  console.log(
    `\n${combinations().toLocaleString('en-US')} part combinations (x2 facing, x backgrounds)`,
  );
  process.exit(0);
}

const parts = {};
for (const pair of (v.set ?? '').split(',').filter(Boolean)) {
  const [k, n] = pair.split('=');
  parts[k.trim()] = Number(n);
}
const options = {
  parts,
  size: v.size,
  background: v.background,
  shape: v.shape,
  facing: v.facing,
  outline: Boolean(v.outline),
};

// one avatar at a time, written as it is made, so -n 100000 never holds them all in memory
function* avatars() {
  if (v.code) {
    if (v.set || v.seed !== undefined || v.count !== undefined) fail('--code gives one exact avatar; drop --set, --seed and --count');
    // every part is pinned from the code, so genome() resolves only the traits (background, shape);
    // facing comes from the code unless --facing names a side
    const coded = decode(v.code);
    const facing = v.facing === 'left' || v.facing === 'right' ? v.facing : coded.facing;
    const g = genome({ ...options, facing, parts: Object.fromEntries(LAYERS.map((l) => [l, coded[l]])) });
    yield { name: v.code, svg: render(g, options), code: v.code };
    return;
  }
  const count = Number(v.count ?? 1);
  if (!Number.isInteger(count) || count < 1) fail('--count must be a positive integer');
  if (v.seed !== undefined && count > 1) fail('--seed gives one avatar; drop --count');
  if (count > 1 && !v.out) fail('several avatars need --out <dir>');
  const width = String(count).length;
  for (let i = 0; i < count; i++) {
    const g = genome({ ...options, seed: v.seed });
    yield { name: `avatar-${String(i + 1).padStart(width, '0')}`, svg: render(g, options), code: encode(g) };
  }
}

try {
  if (v.out) fs.mkdirSync(v.out, { recursive: true });
  let n = 0;
  for (const a of avatars()) {
    n++;
    if (!v.out) {
      if (v['print-code']) console.error(a.code);
      process.stdout.write(a.svg + '\n');
      continue;
    }
    const file = path.join(v.out, `${a.name.replace(/[^\w.-]+/g, '_')}.svg`);
    fs.writeFileSync(file, a.svg);
    if (v['print-code']) console.error(`${a.code}  ${file}`);
  }
  if (v.out) console.error(`wrote ${n} avatar${n === 1 ? '' : 's'} to ${v.out}`);
} catch (e) {
  fail(e.message);
}
