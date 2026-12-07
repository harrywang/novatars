import { useCallback, useEffect, useMemo, useState } from 'react';
import { combinations, encode, genome, render, type Genome } from 'novatars';
import { Check, Copy, Download, Shuffle } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Toaster } from '@/components/ui/sonner';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

type Background = 'cream' | 'colour' | 'none';
type Shape = 'circle' | 'square';

// a 5 x 4 grid on every screen
const COUNT = 20;
const CREAM = '#FFF3E0';
// keep brand-like parts (the cap's logo, the "Google" mask) off the showcase page; the package still has them
const SKIP = new Set([1, 4]);

function fresh(): Genome {
  let g: Genome;
  do g = genome({ facing: 'random' });
  while (SKIP.has(g.accessories));
  return g;
}

/** Same face, styled with the chosen background and shape. */
function styled(g: Genome, background: Background, shape: Shape): Genome {
  const bg =
    background === 'none' ? null : background === 'cream' ? CREAM : genome({ seed: g.seed, background: 'random' }).background;
  return { ...g, background: bg, shape };
}

// an <img> keeps page styles (button icon sizing and the like) away from the artwork
const uri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

function snippet(g: Genome) {
  const extra = g.background ? `, { background: '${g.background}', shape: '${g.shape}' }` : '';
  return `import { decode, render } from 'novatars';\n\nconst svg = render(decode('${encode(g)}'${extra}));`;
}

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error(`Could not copy the ${what.toLowerCase()}`);
  }
}

function download(g: Genome) {
  const url = URL.createObjectURL(new Blob([render(g)], { type: 'image/svg+xml' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `novatars-${encode(g)}.svg` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [faces, setFaces] = useState<Genome[]>(() => Array.from({ length: COUNT }, fresh));
  const [background, setBackground] = useState<Background>('cream');
  const [shape, setShape] = useState<Shape>('circle');
  const [open, setOpen] = useState<Genome | null>(null);

  const { avatars, ms } = useMemo(() => {
    const t = performance.now();
    const avatars = faces.map((g) => {
      const s = styled(g, background, shape);
      const svg = render(s);
      return { g: s, code: encode(s), svg, src: uri(svg) };
    });
    return { avatars, ms: performance.now() - t };
  }, [faces, background, shape]);

  const generate = useCallback(() => setFaces(Array.from({ length: COUNT }, fresh)), []);

  // the tab icon is one of the generated faces
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (link) link.href = `data:image/svg+xml,${encodeURIComponent(avatars[0].svg)}`;
  }, [avatars]);

  const total = useMemo(() => combinations().toLocaleString('en-US'), []);

  return (
    <div className="min-h-svh bg-background text-foreground">
      <div className="mx-auto grid max-w-xl gap-8 px-5 py-8 sm:py-12">
        <header className="space-y-3">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Novatars</h1>
          <p className="text-muted-foreground">
            Random black-and-white SVG avatars from a tiny, dependency-free npm package. Click a face to download it or
            get its code.
          </p>
        </header>

        <section className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" aria-label="Options">
          <div className="grid gap-1.5">
            <Label htmlFor="background" className="font-normal text-muted-foreground">Background</Label>
            <Select value={background} onValueChange={(v) => setBackground(v as Background)}>
              <SelectTrigger id="background" className="w-full data-[size=default]:h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cream">Cream</SelectItem>
                <SelectItem value="colour">Colourful</SelectItem>
                <SelectItem value="none">None</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="shape" className="font-normal text-muted-foreground">Shape</Label>
            <Select value={shape} onValueChange={(v) => setShape(v as Shape)}>
              <SelectTrigger id="shape" className="w-full data-[size=default]:h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="circle">Circle</SelectItem>
                <SelectItem value="square">Square</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button className="col-span-2 h-9 sm:col-span-1" onClick={generate}>
            <Shuffle />
            Generate {COUNT}
          </Button>
        </section>

        <main>
          <div className="grid grid-cols-5 gap-2 sm:gap-3" aria-live="polite">
            {avatars.map(({ g, code, src }, i) => (
              <Tooltip key={i}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    className="aspect-square h-auto w-full rounded-xl p-0 transition-transform hover:scale-105 hover:bg-transparent"
                    aria-label={`Avatar ${code}`}
                    onClick={() => setOpen(g)}
                  >
                    <img src={src} alt="" className="size-full" draggable={false} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{code}</TooltipContent>
              </Tooltip>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            {COUNT} avatars in {ms.toFixed(1)} ms · {total} possible combinations
          </p>
        </main>

        <footer className="space-y-3 border-t pt-6 text-center text-sm text-muted-foreground">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Button variant="outline" size="sm" className="font-mono" onClick={() => copy('npm i novatars', 'Command')}>
              npm i novatars
              <Copy />
            </Button>
            <a className="underline underline-offset-4 hover:text-foreground" href="https://github.com/harrywang/novatars">GitHub</a>
            <a className="underline underline-offset-4 hover:text-foreground" href="https://www.npmjs.com/package/novatars">npm</a>
          </div>
          {/* each phrase stays on one line; lines break only between phrases */}
          <p>
            <span className="whitespace-nowrap">
              Art:{' '}
              <a className="underline underline-offset-4 hover:text-foreground" href="https://www.figma.com/community/file/1159777445438667306/notion-avatar-creator-free-drawkit">
                Notion Avatar Creator
              </a>
            </span>{' '}
            <span className="whitespace-nowrap">
              by <a className="underline underline-offset-4 hover:text-foreground" href="https://www.drawkit.com">DrawKit</a> (
              <a className="underline underline-offset-4 hover:text-foreground" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)
            </span>
          </p>
          <p>
            Made by{' '}
            <a className="whitespace-nowrap text-foreground underline underline-offset-4" href="https://www.harrywang.me/">
              Harry Wang
            </a>
          </p>
        </footer>
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        {open && (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-mono">{encode(open)}</DialogTitle>
              <DialogDescription>Keep this code to get the same avatar back later.</DialogDescription>
            </DialogHeader>
            <img src={uri(render(open))} alt={`Avatar ${encode(open)}`} className="mx-auto aspect-square w-full max-w-80" />
            <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
              {snippet(open)}
            </pre>
            <DialogFooter className="sm:justify-start">
              <Button onClick={() => download(open)}>
                <Download />
                Download SVG
              </Button>
              <Button variant="outline" onClick={() => copy(encode(open), 'Code')}>
                <Check />
                Copy code
              </Button>
              <Button variant="outline" onClick={() => copy(snippet(open), 'Snippet')}>
                <Copy />
                Copy JS
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
      <Toaster theme="light" position="bottom-center" />
    </div>
  );
}
