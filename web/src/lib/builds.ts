import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface BuildSource {
  title: string;
  by?: string;
  year?: number | string;
  url: string;
  kind?: string;
  why?: string;
}

export interface BuildStep {
  title: string;
  do: string;
  check: string;
  lessons?: string[];
  sources?: BuildSource[];
}

export interface Build {
  slug: string;
  name: string;
  tagline: string;
  level: string;
  time: string;
  why: string;
  result: string;
  /** A file in data/starters to begin with. `plain` says in Markdown what it does. */
  starter?: { file: string; note: string; plain: string };
  prereqs?: string[];
  steps: BuildStep[];
  stretch?: string[];
}

export interface Teacher {
  name: string;
  url: string;
  what: string;
  best_for: string;
}

const path = resolve('../data/builds.json');
const data: { builds: Build[]; teachers: Teacher[] } = existsSync(path)
  ? JSON.parse(readFileSync(path, 'utf8'))
  : { builds: [], teachers: [] };

export const builds = data.builds;
export const teachers = data.teachers;
export const readStarter = (file: string) => readFileSync(resolve('../data/starters', file), 'utf8');
export const getBuild = (slug: string) => builds.find((build) => build.slug === slug);

export type BuildLevelTone = 'intro' | 'core' | 'deep';

const levelToneMap: Record<string, BuildLevelTone> = {
  beginner: 'intro',
  intermediate: 'core',
  advanced: 'deep',
};

export const buildLevelTone = (level: string): BuildLevelTone => levelToneMap[level.toLowerCase()] ?? 'core';

const previewOverrides: Record<string, string> = {
  'game-loop-arcade': 'fixed-timestep',
  'platformer-that-feels-great': 'coyote-time',
  'wolfenstein-raycaster': 'raycast-rendering',
  'software-rasterizer': 'lighting-models',
  'ray-tracer': 'ray-tracing',
  'sdf-raymarcher': 'raymarching-sdf',
  'procedural-world': 'wave-function-collapse',
  '2d-physics-engine': 'constraint-solvers',
  'networked-multiplayer': 'client-prediction',
  'gpu-particles-webgpu': 'gpu-particles',
  '3d-where-it-shouldnt-run': 'bsp-trees',
};

export function buildPreviewSlug(build: Build): string | undefined {
  return previewOverrides[build.slug] ?? build.steps.flatMap((step) => step.lessons ?? [])[0];
}
