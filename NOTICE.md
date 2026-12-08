# Notices

## Artwork

The avatar parts in `art/` and the compiled drawings in `src/parts.js` are from
**[Notion Avatar Creator - Free](https://www.figma.com/community/file/1159777445438667306/notion-avatar-creator-free-drawkit)**
by [DrawKit](https://www.drawkit.com), published on Figma Community under the
[Creative Commons Attribution 4.0 International licence (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

Changes made for novatars (by `scripts/import-drawkit.mjs`):

- each part is placed on a shared 1080 × 1080 canvas;
- outfits are scaled and moved down to sit under the head, as the original creator stacks them;
- the original single "accessories" group is split into three layers (beard and moustache,
  glasses, other accessories), and the files are renumbered from 1 per layer.

### novatars' own parts

`art-extra/` holds parts drawn for novatars in the same style, appended after DrawKit's
(`scripts/import-drawkit.mjs` keeps them on every re-import). They are not DrawKit's work and
are dedicated to the public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): use them for anything, no credit needed.

- `accessories-7`: triangle drop earring (`art-extra/accessories/accessories-1.svg`).
- `hair-33`: spiky mohawk (`art-extra/hair/hair-1.svg`).

The DrawKit artwork is not covered by the novatars MIT licence. If you redistribute it, keep this credit
and the link to CC BY 4.0.

## Code

Everything else in this package is MIT licensed; see `LICENSE`.
