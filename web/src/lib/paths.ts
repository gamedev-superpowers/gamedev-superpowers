import { findDemoScripts, lessonMinutes, lessons } from './handbook';
import { renderInline } from './markdown';
import { url } from './site';
import { words, type Words } from './translations';

export interface CuratedPath {
  id: string;
  name: string;
  /** One line on the card, in plain words. */
  pitch: string;
  tone: string;
  description: string;
  lessons: string[];
}

const RAW_PATHS: (Omit<CuratedPath, 'id' | 'name' | 'pitch'> & { id: keyof Words['page']['paths'] })[] = [
  {
    id: 'foundations',
    tone: '1',
    description:
      'Build from the ground up: game history and hardware origins, core design loops, game feel, visual readability, and your first fixed-timestep loop.',
    lessons: [
      'first-video-games',
      'arcade-hardware',
      'tiles-and-sprites',
      'core-loop-and-verbs',
      'mda-framework',
      'risk-reward',
      'teaching-through-level-design',
      'what-is-game-feel',
      'juice-and-feedback-layers',
      'coyote-time',
      'shape-language',
      'silhouette-readability',
      'fixed-timestep',
      'playtesting-and-kill-your-darlings',
    ],
  },
  {
    id: 'game-designer',
    tone: '2',
    description:
      'From toys and constraints to core loops, player motivation, economies, balance simulations, and tactile feel.',
    lessons: [
      'toys-and-goals',
      'creative-constraints',
      'rapid-prototyping',
      'core-loop-and-verbs',
      'mda-framework',
      'telegraphing',
      'flow-and-difficulty',
      'risk-reward',
      'player-motivation-sdt',
      'feedback-loops',
      'progression-curves',
      'economy-sinks-and-faucets',
      'balancing-with-simulation',
      'what-is-game-feel',
      'playtesting-and-kill-your-darlings',
    ],
  },
  {
    id: 'gameplay-programmer',
    tone: '4',
    description:
      'Tight controls, solid simulation loops, collision queries, physics solvers, AI navigation, and clean gameplay architecture.',
    lessons: [
      'fixed-timestep',
      'coyote-time',
      'input-buffering',
      'jump-arcs-from-height-and-time',
      'camera-deadzone',
      'hitbox-hurtbox',
      'separating-axis',
      'tunneling',
      'integrators',
      'constraint-solvers',
      'state-machine',
      'behavior-trees',
      'pathfinding',
      'entity-component-system',
      'object-pooling',
    ],
  },
  {
    id: 'graphics-shaders',
    tone: '5',
    description:
      'Follow triangles from clip space to PBR shading, shadows, HDR post-processing, ray tracing, and GPU-driven pipelines.',
    lessons: [
      'triangle-to-pixel',
      'rasterization',
      'mipmaps',
      'pbr-maps',
      'normal-map',
      'lighting-models',
      'image-based-lighting',
      'shadow-maps',
      'hdr-bloom',
      'tone-mapping',
      'signed-distance-fields',
      'ray-tracing',
      'compute-shaders',
      'gpu-driven-rendering',
    ],
  },
  {
    id: 'multiplayer-netcode',
    tone: '6',
    description:
      'Build responsive networked games: server authority, interpolation, client prediction, lag compensation, lockstep, and rollback.',
    lessons: [
      'fixed-timestep',
      'authority-models',
      'rpc-replication',
      'network-interpolation',
      'client-prediction',
      'tick-rate-bandwidth',
      'snapshot-delta-compression',
      'lag-compensation',
      'deterministic-lockstep',
      'rollback-netcode',
    ],
  },
  {
    id: 'visual-polish',
    tone: '3',
    description:
      'Make scenes read instantly and feel alive: silhouette, value grouping, animation timing, parallax, juice, PBR surfaces, and bloom.',
    lessons: [
      'shape-language',
      'silhouette-readability',
      'value-grouping',
      'color-harmony-and-saturation-budgets',
      'color-value-hierarchy',
      'squash-and-stretch',
      'timing-and-spacing',
      'sprite-sheet-animation',
      'parallax-layers',
      'juice-and-feedback-layers',
      'screen-shake',
      'hit-stop',
      'pbr-maps',
      'hdr-bloom',
    ],
  },
];

const validSlugs = new Set(lessons.map((lesson) => lesson.slug));
for (const path of RAW_PATHS) {
  for (const slug of path.lessons) {
    if (!validSlugs.has(slug)) {
      throw new Error(`Invalid lesson slug "${slug}" in ready path "${path.id}"`);
    }
  }
}

/** The paths, with their names on the cards in one language. */
export const readyPathsIn = (language: string): CuratedPath[] =>
  RAW_PATHS.map((path) => {
    const [name, pitch] = words(language).page.paths[path.id];
    return { ...path, name, pitch };
  });
export const READY_PATHS = readyPathsIn('en');
export const pathPageUrl = (id: string) => url(`learn/${id}/`);
export const lessonsOf = (path: CuratedPath) => path.lessons.map((slug) => lessons.find((lesson) => lesson.slug === slug)!);

export function formatMinutes(minutes: number, unit = 'min') {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} ${unit}`].filter(Boolean).join(' ');
}

/** What a lesson page needs to follow a path: see StudyPath in scripts/progress.ts. */
export function studyPathData(path: CuratedPath) {
  return {
    name: path.name,
    url: pathPageUrl(path.id),
    lessons: lessonsOf(path).map((lesson) => ({
      slug: lesson.slug,
      name: lesson.name,
      taglineHtml: renderInline(lesson.tagline),
      minutes: lessonMinutes(lesson),
      demoScripts: findDemoScripts(lesson.slug),
    })),
  };
}
