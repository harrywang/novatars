// Types for the package's own source (../src/index.js), which vite.config.ts aliases as 'novatars'.
declare module 'novatars' {
  export interface Genome {
    seed: string;
    outfit: number; face: number; eyes: number; mouth: number;
    hair: number; beard: number; glasses: number; accessories: number;
    facing: 'left' | 'right';
    background: string | null;
    shape: 'circle' | 'square' | 'none';
  }
  export interface GenomeOptions {
    seed?: string | number;
    parts?: Partial<Record<string, number>>;
    weights?: Partial<Record<string, number>>;
    facing?: 'right' | 'left' | 'random';
    background?: string | null;
    shape?: 'circle' | 'square' | 'none';
  }
  export interface RenderOptions {
    size?: number | string; outline?: boolean; idPrefix?: string; title?: string; clip?: boolean; fit?: 'contain' | 'tight';
  }
  export function genome(options?: GenomeOptions): Genome;
  export function render(g: Genome, options?: RenderOptions): string;
  export function encode(g: Genome): string;
  export function decode(code: string, extra?: Partial<Genome>): Genome;
  export function combinations(): number;
}
