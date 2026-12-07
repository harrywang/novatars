#!/usr/bin/env node
/** Times avatar generation: node scripts/bench.mjs (the README numbers come from this). */
const t0 = performance.now();
const { createAvatar, genome } = await import('../src/index.js');
console.log(`import        ${(performance.now() - t0).toFixed(1)} ms`);
const run = (label, f, n) => {
  for (let i = 0; i < 2000; i++) f(i); // warm up
  const s = performance.now();
  for (let i = 0; i < n; i++) f(i);
  const ms = performance.now() - s;
  console.log(`${label.padEnd(13)} ${((ms / n) * 1000).toFixed(1)} µs each, ${Math.round((n / ms) * 1000).toLocaleString('en-US')} per second`);
};
run('createAvatar', (i) => createAvatar({ seed: `u${i}`, background: 'random' }), 50000);
run('genome', (i) => genome({ seed: `u${i}` }), 200000);
