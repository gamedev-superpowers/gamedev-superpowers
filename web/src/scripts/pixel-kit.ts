import { warmWebGL } from './gpu';
import { url } from '../lib/site';

type Context = CanvasRenderingContext2D;

interface WorldOptions {
  theme: string;
  line: number;
  camera?: number;
  seed?: number;
  sun?: boolean;
  parallax?: boolean;
  ground?: boolean;
}

interface HeroOptions {
  h: number;
  kind?: 'robot' | 'brute';
  color?: string;
  run?: number;
  air?: boolean;
  face?: number;
  lean?: number;
  flash?: boolean;
  hurt?: boolean;
  alpha?: number;
  sx?: number;
  sy?: number;
}

export interface PixelKit {
  W: number;
  themes: Record<string, { sky: string[]; ground: string[] }>;
  C: Record<'ink' | 'accent' | 'bg', string> & Record<string, string>;
  hash(...values: number[]): number;
  lerp(a: number, b: number, t: number): number;
  clamp(x: number, min: number, max: number): number;
  world(context: Context, x: number, y: number, width: number, height: number, options: WorldOptions): void;
  platform(context: Context, x: number, y: number, width: number, depth: number, options?: { open: boolean }): void;
  pit(context: Context, x: number, y: number, width: number, depth: number): void;
  hero(context: Context, x: number, y: number, options: HeroOptions): void;
  prop(context: Context, name: string, x: number, y: number, height: number, options?: { alpha?: number; color?: string }): void;
  cloud(context: Context, x: number, y: number, width: number, color: string, seed: number): void;
  shadow(context: Context, x: number, groundY: number, altitude?: number, width?: number): void;
  glow(context: Context, x: number, y: number, radius: number, color: string, alpha?: number): void;
  torch(context: Context, x: number, y: number, time: number, size?: number): void;
  blade(context: Context, x: number, y: number, angle: number, length: number, options?: { color?: string; grip?: string }): void;
  burst(context: Context, x: number, y: number, radius: number, color?: string, points?: number, rotation?: number): void;
  pixelLine(context: Context, x0: number, y0: number, x1: number, y1: number, color: string, size?: number): void;
}

export interface DemoParam {
  k: string;
  label: string;
  v: number;
  type?: 'bool' | 'select';
}

export interface DemoDefinition {
  h?: number;
  params: DemoParam[];
  play?: { controls: string };
  visible?(param: DemoParam, values: Record<string, unknown>): boolean;
  init(params: Record<string, number>): unknown;
  dispose?(state: unknown): void;
  update(state: unknown, dt: number, params: Record<string, number>, input: object): void;
  draw(context: Context, state: unknown, params: Record<string, number>, width: number, height: number, input: object): void;
}

declare global {
  interface Window {
    Demo?: {
      U: PixelKit;
      defs: Record<string, DemoDefinition>;
      art: { settled(): Promise<void>; first(draw: () => void): Promise<boolean> };
      _mouse?: object;
      tuned?: Record<string, Record<string, unknown>>;
      mount?(host: HTMLElement, slug: string): unknown;
      tunedText?(slug: string): string;
    };
  }
}

declare const __DEMO_VERSION__: string;

const loaded = new Map<string, Promise<void>>();
const preloaded = new Set<string>();

// Append the build's demo content hash so deploys do not wait on stale CDN or browser caches.
const scriptUrl = (path: string) => {
  const href = url(`handbook/${path}.js`);
  return path.startsWith('demos/') ? `${href}?v=${__DEMO_VERSION__}` : href;
};

/** Hints the browser to download a script in parallel before loadScript appends and runs it in order. */
export function preloadScript(path: string) {
  if (loaded.has(path) || preloaded.has(path)) return;
  preloaded.add(path);
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'script';
  link.href = scriptUrl(path);
  document.head.append(link);
}

// Loads a script once. Paths are under handbook/ without .js, e.g. demos/vr or ui/learning.
export function loadScript(path: string) {
  if (!loaded.has(path)) {
    loaded.set(
      path,
      new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = scriptUrl(path);
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`Could not load ${script.src}`));
        document.head.append(script);
      }),
    );
  }
  return loaded.get(path)!;
}

const WEBGL_SCRIPTS = /^demos\/(gl|weather-effects|explosions|post|space)$/;

export const needsWebGL = (scripts: string) => scripts.split(' ').some((path) => WEBGL_SCRIPTS.test(path));

// Scripts are paths under handbook/ without .js, in load order, e.g. demos/vr.
export async function loadEngine(...scripts: string[]) {
  const list = ['demos/core', 'demos/world', ...scripts];
  for (const path of list) preloadScript(path);
  const warm = scripts.some((path) => WEBGL_SCRIPTS.test(path)) ? warmWebGL() : undefined;
  for (const path of list) {
    if (warm && WEBGL_SCRIPTS.test(path)) await warm;
    await loadScript(path);
  }
  return window.Demo!;
}

