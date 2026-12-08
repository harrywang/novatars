# Novatars

[![npm](https://img.shields.io/npm/v/novatars)](https://www.npmjs.com/package/novatars) [![licence: MIT](https://img.shields.io/npm/l/novatars)](LICENSE) ![zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)

![50 random novatars avatars](docs/cover.svg)

**[Try it in your browser →](https://harrywang.github.io/novatars/)**

Random Notion-style SVG avatars: black-and-white and mix-and-match. Every call stacks a random outfit, face, eyes, mouth, hair and extras into a new head-and-shoulders avatar, in Node or the browser, with zero dependencies. Artwork by [DrawKit](https://www.drawkit.com) (CC BY 4.0, see [Credits](#credits-and-licence)), plus a few parts of [our own](#our-own-art) (CC0).

- **No dependencies.** One package; runs in Node and the browser.
- **Small.** 70 kB download; each avatar is about 10 kB of SVG.
- **Fast.** About 45,000 avatars a second (`npm run bench`).

## Install

Published on npm as [`novatars`](https://www.npmjs.com/package/novatars). Node 18+ or any modern browser (ES modules).

```sh
npm install novatars
npx novatars > me.svg     # or try the CLI without installing
```

## Usage

```js
import { createAvatar } from 'novatars';

document.querySelector('#me').innerHTML = createAvatar({ background: 'random', size: 128 });
```

Pass a `seed`, such as a user id, to get the same avatar for the same input. Seeded avatars can change when new art is added. To keep an avatar forever, store its code.

### Keep an avatar forever

Every avatar has a short code that rebuilds exactly the same face, in any later version. Save it once, for example when a user signs up:

```js
import { genome, render, encode, decode } from 'novatars';

// at sign-up: pick an avatar and store its code with the user
const code = encode(genome({ seed: user.id, facing: 'random' })); // e.g. "17.2.5.11.5.6.0.0.l"
await db.users.update(user.id, { avatar: code });

// later, anywhere: the same face, even after new art is added
const svg = render(decode(user.avatar, { background: '#FFF3E0' }));
```

The code holds the parts and which way the face looks. Background colour and shape are not in it: pass them to `decode()` (as above), or store them too.

## How it works

The artwork is DrawKit's [Notion Avatar Creator](https://www.figma.com/community/file/1159777445438667306/notion-avatar-creator-free-drawkit), plus a few parts we drew in the same style ([our own art](#our-own-art)). It lives in `art/`, one folder per layer, with one SVG per variant:

| layer | variants |
|---|---|
| outfit | 25 |
| face | 8 |
| eyes | 6 |
| mouth | 11 |
| hair | 34 |
| beard | 9 |
| glasses | 5 |
| accessories | 8 |

Parts are numbered from 1, like their files (`hair-1.svg` is hair 1). The last four layers are optional, and their count includes "none" (variant 0): bald, no beard or moustache, no glasses, no accessory.

A few rules keep the mix believable: the cap never sits on hair that would poke through it (quiffs, buns and the mohawk), beards and moustaches are rare (not banned) with long and feminine hairstyles, and the respirator and visor are drawn at 0.4× the weight of an everyday part. These live in `art/meta.json`.

The algorithm:

1. **Random pick per layer.** Each layer draws one variant from its own random stream. By default the stream starts from fresh randomness (`crypto.getRandomValues`). If you pass a `seed`, it is hashed to 128 bits per layer (`cyrb128(layer + "|" + seed)`, then sfc32), so the same seed always gives the same avatar, and pinning one layer leaves the others alone (except where a clash rule applies: pinning the cap can swap out hair that would poke through it).
2. **Weighted optional layers.** Outfit, face, eyes and mouth are always drawn. Optional layers appear with a probability, so most avatars stay clean: hair 96%, beard 30%, glasses 30%, accessories 30%. You can change these with `weights`.
3. **Genome → SVG.** The parts are stacked on a shared 1080×1080 canvas in a fixed paint order: outfit, face, eyes, mouth, hair, beard, glasses, accessories. An optional white "sticker" outline can be added around the figure. Ids are prefixed per avatar, so any number of avatars can be inlined on one page.
4. **Framing.** By default the avatar fills the art's own square, so the shoulders meet the bottom edge and heads line up in a grid. With `fit: 'tight'` the square is cropped around the painted bounds of the chosen parts (measured at build time). No background is drawn unless you ask for one: the default SVG is a transparent square with room around the head, so an app can crop it to a circle (`border-radius: 50%`) on any background colour, and the shoulders round off with the circle.

**How many avatars?** There are 161,568,000 (≈1.6 × 10⁸) distinct part combinations. Facing left or right, 16 background colours and 3 shapes multiply that further. You can generate as many as you like; the only ceiling is the art itself. Two random avatars rarely match, though somewhat more often than 1 in 162 million, because the presence and rarity weights make some combinations (no glasses, no beard, no accessory) more common.

## API

```js
import { createAvatar, genome, render, encode, decode, combinations, LAYERS, PARTS } from 'novatars';

createAvatar(options)         // → SVG string of a new random avatar (genome + render)
genome(options)               // → { seed, outfit, face, ..., accessories, facing, background, shape }
render(genome, options)       // → SVG string
encode(genome)                // → "2.1.1.5.16.5.0.0"          compact, URL-safe part code
decode(code)                  // → genome (render an exact avatar back from its code)
combinations()                // → number of part combinations
```

Options:

| option | default | |
|---|---|---|
| `seed` | random | optional; any string or number gives a repeatable avatar |
| `parts` | `{}` | pin variants, e.g. `{ hair: 3, glasses: 0 }` (0 = none for optional layers) |
| `weights` | see above | chance (0–1) that each optional layer appears |
| `background` | `null` | any CSS colour, or `'random'` (from `PALETTE`) |
| `shape` | `'circle'` | `'circle'`, `'square'` or `'none'` (full-bleed) |
| `facing` | `'right'` | `'right'`, `'left'` or `'random'`. The art is drawn facing right; left mirrors it |
| `size` | fluid | width/height attribute |
| `outline` | `false` | white sticker outline around the figure |
| `fit` | `'contain'` | `'contain'` shows the whole art square (shoulders to the bottom edge, one scale for every avatar); `'tight'` crops close to each figure |
| `clip` | on with a background | clip the figure to the background shape (the shoulders follow the circle) |
| `title` | — | accessible `<title>` |
| `idPrefix` | derived | override the per-avatar id prefix |

## CLI

```sh
npx novatars > me.svg                                # one random avatar
npx novatars -n 100 -o out -b random --facing random --print-code
npx novatars --code 2.1.1.5.16.5.0.0 -s 256 > again.svg   # re-render a code you liked
npx novatars --set hair=12,glasses=3 > pinned.svg    # random, but with these parts
npx novatars --seed user-42 > user-42.svg            # optional: repeatable per user
npx novatars --stats
```

## Development

```sh
node scripts/import-drawkit.mjs <avatar-elements folder>   # re-import DrawKit's SVG exports into art/
npm run build               # art/ → src/parts.js (measures part bounds; needs dev deps)
npm test                    # node --test
npm run demo                # http://localhost:5173/demo/ — playground with per-layer pickers
```

### Adding parts

Draw on the art's 306 × 306 grid and save the part as `art-extra/<layer>/<layer>-<n>.svg`, wrapped the way `art/` files are (a nested `<svg width="1080" height="1080" viewBox="0 0 306 306">`). `scripts/import-drawkit.mjs` appends `art-extra/` parts after DrawKit's, so they survive a re-import; you can also copy one straight into `art/<layer>/` with the next number. Files are numbered from 1; "none" has no file. Then run `npm run build`; it fails loudly if the numbers have a gap.

Avatar codes stay valid when you add variants at the end; never remove or reorder parts. Avatars made from a `seed` can change, so a release that adds parts bumps the minor version (0.1 → 0.2) and says so in its notes.

## Our own art

![The triangle earring and the mohawk on six avatars](docs/own-parts.svg)

Most parts are DrawKit's. A few are drawn for novatars in the same style, and we add more over time:

| part | what | since |
|---|---|---|
| accessories 7 | triangle drop earring | 0.2.0 |
| hair 33 | spiky mohawk (the cap is never drawn over it) | 0.2.0 |

They live in `art-extra/`, so a re-import of DrawKit's art keeps them, and they are [CC0](https://creativecommons.org/publicdomain/zero/1.0/): use them however you like, no credit needed. Each new part is checked against all the existing ones (every face, hairstyle, pair of glasses and beard, facing both ways) before it is added. New parts are only ever appended, so saved avatar codes never change; see [Keep an avatar forever](#keep-an-avatar-forever).

## Credits and licence

The artwork in `art/` (and compiled into `src/parts.js`) is **[Notion Avatar Creator - Free](https://www.figma.com/community/file/1159777445438667306/notion-avatar-creator-free-drawkit) by [DrawKit](https://www.drawkit.com)**, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). novatars repositions the parts, splits the accessories into beard, glasses and accessories layers, and renumbers them; see [NOTICE.md](NOTICE.md). The art is not MIT licensed. The exception is the few parts novatars drew itself in `art-extra/` (so far an earring and a mohawk), which are [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

The code is MIT; see `LICENSE`.
