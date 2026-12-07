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

The artwork is not covered by the novatars MIT licence. If you redistribute it, keep this credit
and the link to CC BY 4.0.

## Code

Everything else in this package is MIT licensed; see `LICENSE`.
