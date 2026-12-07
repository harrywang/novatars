import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createAvatar, genome, render, encode, decode, combinations, figureBounds, variantCounts, LAYERS, OPTIONAL, PARTS, SOURCE, COMPAT,
} from '../src/index.js';


const partDir = new URL(`../${SOURCE}/`, import.meta.url);

test('the package ships novatars\'s own art', () => assert.equal(SOURCE, 'art'));

test('every file in the art folder is compiled, numbered from 1', () => {
  const check = (list, dir, name) => {
    const files = fs.readdirSync(new URL(dir, partDir)).filter((f) => f.endsWith('.svg'));
    assert.equal(list[0], null, `${name}: slot 0 is "none", not a file`);
    assert.equal(list.length - 1, files.length, name);
    for (let i = 1; i < list.length; i++) assert.ok(files.includes(`${name}-${i}.svg`) && list[i], `${name}-${i}.svg`);
  };
  for (const layer of LAYERS) check(PARTS[layer], `${layer}/`, layer);
});

test('random by default: every call is a new avatar', () => {
  const codes = new Set(Array.from({ length: 200 }, () => encode(genome())));
  assert.ok(codes.size >= 199, `only ${codes.size} distinct of 200`);
  assert.notEqual(createAvatar(), createAvatar());
});

test('optional seed reproduces an avatar', () => {
  assert.equal(createAvatar({ seed: 'alice' }), createAvatar({ seed: 'alice' }));
  assert.equal(createAvatar({ seed: 42, background: 'random' }), createAvatar({ seed: '42', background: 'random' }));
  assert.notEqual(createAvatar({ seed: 'alice' }), createAvatar({ seed: 'bob' }));
});

test('known seed is stable across releases', () => {
  // If this fails, existing users' avatars would change — bump the major version.
  assert.equal(encode(genome({ seed: 'alice' })), '2.1.1.5.16.5.0.0');
});

test('1000 random avatars are mostly distinct avatars and use every variant', () => {
  const codes = new Set();
  const seen = Object.fromEntries(LAYERS.map((l) => [l, new Set()]));
  for (let i = 0; i < 5000; i++) {
    const g = genome();
    if (i < 1000) codes.add(encode(g));
    for (const l of LAYERS) seen[l].add(g[l]);
  }
  assert.ok(codes.size >= 999, `only ${codes.size} distinct of 1000`);
  const counts = variantCounts();
  for (const l of LAYERS) assert.equal(seen[l].size, counts[l], `${l} never picked some variants`);
  for (const l of LAYERS) if (!OPTIONAL.includes(l)) assert.ok(!seen[l].has(0), `${l} is always drawn`);
});

test('pinning one part leaves the others untouched', () => {
  // eyes take no part in the hat / beard compatibility rules, so nothing else may move
  for (let i = 0; i < 50; i++) {
    const a = genome();
    const b = genome({ seed: a.seed, parts: { eyes: 3 } });
    assert.equal(b.eyes, 3);
    for (const l of LAYERS) if (l !== 'eyes') assert.equal(a[l], b[l]);
  }
});

test('beards are rare with long and feminine hairstyles, unless asked for', async () => {
  const h = COMPAT.rareBeard[0];
  let n = 0;
  for (let i = 0; i < 2000; i++) if (genome({ seed: `b${i}`, parts: { hair: h } }).beard !== 0) n++;
  assert.ok(n > 20 && n < 2000 * 0.22 * 0.3, `beard on ${n}/2000`); // rare, but not never
  assert.equal(genome({ parts: { hair: h, beard: 2 } }).beard, 2, 'a pinned beard stays');
});

test('weights control how often optional layers appear', () => {
  let glasses = 0;
  for (let i = 0; i < 2000; i++) if (genome({ weights: { glasses: 0.1 } }).glasses !== 0) glasses++;
  assert.ok(glasses > 120 && glasses < 280, `glasses on ${glasses}/2000`);
  for (let i = 0; i < 200; i++) assert.equal(genome({ weights: { beard: 0 } }).beard, 0);
});

test('encode/decode round-trips', () => {
  for (let i = 0; i < 100; i++) {
    const g = genome({ facing: 'random' });
    const back = decode(encode(g));
    for (const l of LAYERS) assert.equal(back[l], g[l]);
    assert.equal(back.facing, g.facing);
  }
  assert.throws(() => decode('1.2.3'));
});

test('ids are unique per avatar and every reference resolves', () => {
  const a = createAvatar({ seed: 'ids', background: 'random' });
  const b = createAvatar({ seed: 'ids2', background: 'random' });
  const ids = (s) => [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids(a)).size, ids(a).length);
  assert.equal(ids(a).filter((x) => ids(b).includes(x)).length, 0, 'two avatars on one page would clash');
  for (const [, ref] of a.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids(a).includes(ref), `dangling #${ref}`);
  assert.ok(!a.includes('%ID%'));
});

test('output is a single well-formed svg element', () => {
  for (let i = 0; i < 300; i++) {
    const svg = createAvatar({ background: 'random', facing: 'random' });
    assert.match(svg, /^<svg [^>]*viewBox="-?\d+ -?\d+ (\d+) \1"[^>]*>[\s\S]*<\/svg>$/);
    // parts are nested <svg> viewports (the art's own 306 grid); every one is closed
    assert.equal((svg.match(/<svg\b/g) || []).length, (svg.match(/<\/svg>/g) || []).length);
    const opened = (svg.match(/<g\b(?:[^>]*[^/>])?>/g) || []).length;
    assert.equal(opened, (svg.match(/<\/g>/g) || []).length, 'unbalanced <g>');
  }
});

test('"none" variants render nothing, options validate', () => {
  const g = genome({ parts: { hair: 0, glasses: 0, beard: 0, accessories: 0 } });
  const svg = render(g);
  assert.throws(() => genome({ parts: { hair: 999 } }), /hair/);
  assert.throws(() => genome({ parts: { face: 0 } }), /face must be an integer from 1/);
  assert.throws(() => decode('1.0.1.1.0.0.0.0'), /at face/);
  assert.throws(() => genome({ parts: { tail: 1 } }), /Unknown layer/);
  assert.ok(combinations() > 1e8);
});

test('seeds do not collapse: 20k seeds, no identical avatars from hash collisions', async () => {
  const { hash128 } = await import('../src/random.js');
  const seen = new Set();
  for (let i = 0; i < 20000; i++) {
    const h = hash128(`user-${i}`).join(',');
    assert.ok(!seen.has(h), `128-bit hash collision at user-${i}`);
    seen.add(h);
  }
});

test('figure is clipped to the background shape', () => {
  for (const shape of ['circle', 'square', 'none']) {
    const svg = createAvatar({ background: '#eee', shape, parts: { hair: 11 } });
    const [, id] = svg.match(/<clipPath id="([^"]+)">/) || [];
    assert.ok(id, `no clipPath for ${shape}`);
    assert.ok(svg.includes(`<g clip-path="url(#${id})">`));
  }
  assert.ok(!createAvatar().includes('clipPath'), 'no background, nothing to clip to');
  assert.ok(createAvatar({ clip: true }).includes('clipPath'));
  assert.ok(!createAvatar({ background: '#eee', clip: false }).includes('clipPath'));
});

test('contain uses the art square; tight crops around the figure', () => {
  const sides = new Set();
  for (let i = 0; i < 300; i++) {
    const g = genome({ facing: 'random' });
    assert.match(render(g), /viewBox="0 0 1080 1080"/, 'contain: shoulders meet the bottom edge, heads line up');
    const [x, y, w, h] = render(g, { fit: 'tight' }).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const b = figureBounds(g);
    assert.equal(w, h);
    assert.ok(x <= b[0] && y <= b[1] && x + w >= b[2] && y + h >= b[3], 'tight: figure outside frame');
    assert.ok(Math.abs(x + w / 2 - (b[0] + b[2]) / 2) <= 1 && Math.abs(y + h / 2 - (b[1] + b[3]) / 2) <= 1, 'not centred');
    sides.add(w);
  }
  assert.ok(sides.size > 5, 'tight follows each figure');
  assert.throws(() => createAvatar({ fit: 'cover' }), /fit/);
});

test('facing: right by default, left mirrors, random mixes', () => {
  assert.equal(genome().facing, 'right');
  assert.ok(!createAvatar().includes('matrix(-1'));
  const left = genome({ facing: 'left' });
  assert.equal(left.facing, 'left');
  assert.ok(render(left).includes('matrix(-1 0 0 1 1080 0)'));
  assert.ok(encode(left).endsWith('.l'));
  const sides = new Set(Array.from({ length: 100 }, () => genome({ facing: 'random' }).facing));
  assert.deepEqual([...sides].sort(), ['left', 'right']);
  assert.throws(() => genome({ facing: 'up' }), /facing/);
});

test('hats: no tall hair poking through', () => {
  const hat = (g) => COMPAT.headgear.accessories.includes(g.accessories);
  let hats = 0;
  for (let i = 0; i < 2000; i++) {
    const g = genome({ seed: `h${i}` });
    if (hat(g)) { hats++; assert.ok(!COMPAT.tallHair.includes(g.hair), `tall hair ${g.hair} under a hat`); }
  }
  assert.ok(hats > 50);
  // pinned parts are respected: pinned tall hair drops the (unpinned) hat accessory
  const tall = COMPAT.tallHair[0], cap = COMPAT.headgear.accessories.at(-1);
  assert.equal(genome({ parts: { hair: tall, accessories: cap } }).hair, tall);
  const g = genome({ seed: 'x', parts: { hair: tall }, weights: { accessories: 1 } });
  assert.ok(!COMPAT.headgear.accessories.includes(g.accessories));
});

test('two renders of one genome with different fits never share ids', () => {
  const g = genome({ seed: 'twice', background: '#eee' });
  const id = (s) => s.match(/<clipPath id="([^"]+)"/)[1];
  assert.notEqual(id(render(g)), id(render(g, { fit: 'tight' })));
});

test('a hat never makes an avatar bald when hair is always on', () => {
  for (let i = 0; i < 3000; i++) assert.notEqual(genome({ seed: `bald${i}`, weights: { hair: 1, accessories: 1 } }).hair, 0);
});

test('bad shape values are rejected', () => {
  assert.throws(() => genome({ shape: 'rounded' }), /shape/);
});
