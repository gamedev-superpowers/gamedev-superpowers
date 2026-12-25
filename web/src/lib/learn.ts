import { getBuild } from './builds';
import {
  courseChapters,
  findDemoScripts,
  isDeepDive,
  lessonMinutes,
  stageTone,
  stages,
  type Lesson,
} from './handbook';
import { renderInline, stripMarks } from './markdown';
import { url } from './site';
import { chapterTitleIn, lessonsIn } from './translations';

export const CHAPTER_CAPSTONES: Record<string, string> = {
  history: 'game-loop-arcade',
  'landmark-engines': 'wolfenstein-raycaster',
  feel: 'platformer-that-feels-great',
  time: 'game-loop-arcade',
  physics: '2d-physics-engine',
  procgen: 'procedural-world',
  '3d': 'software-rasterizer',
  light: 'ray-tracer',
  post: 'sdf-raymarcher',
  perf: '3d-where-it-shouldnt-run',
  gpu: 'gpu-particles-webgpu',
  net: 'networked-multiplayer',
};

/** The place each chapter is drawn as on the map of lessons. Neighbours differ. */
const CHAPTER_PLACES: Record<string, string> = {
  history: 'dusk',
  'landmark-engines': 'castle',
  design: 'dawn',
  feel: 'desert',
  creativity: 'night',
  sysdesign: 'city',
  art: 'dusk',
  art2d: 'snow',
  retro: 'lab',
  art3d: 'space',
  audio: 'city',
  time: 'dawn',
  math: 'cavern',
  collision: 'castle',
  physics: 'desert',
  vehicles: 'dusk',
  animation: 'snow',
  systems: 'night',
  procgen: 'cavern',
  ai: 'lab',
  arch: 'castle',
  tools: 'dawn',
  '3d': 'space',
  textures: 'desert',
  materials: 'cavern',
  light: 'night',
  post: 'city',
  vfx: 'night',
  environment: 'snow',
  perf: 'lab',
  gpu: 'space',
  net: 'dusk',
  vr: 'space',
  'engine-history': 'lab',
  'play-history': 'snow',
  levels: 'cavern',
  'design-problems': 'castle',
  genres: 'desert',
  ui: 'city',
  rules: 'snow',
  production: 'dawn',
  marketing: 'dusk',
  social: 'city',
  aiage: 'lab',
  qa: 'lab',
  access: 'city',
  story: 'night',
  seeing: 'dawn',
  value: 'snow',
  color: 'desert',
  shading: 'night',
  composition: 'castle',
  drawing: 'lab',
  figures: 'city',
  style: 'space',
  taste: 'cavern',
  type: 'dawn',
};

export const areas = stages.map((stage, index) => ({
  number: index + 1,
  name: stage.name,
  tone: stageTone(index + 1),
  chapters: courseChapters
    .filter((chapter) => chapter.stage === index + 1)
    .map((chapter) => ({ ...chapter, place: CHAPTER_PLACES[chapter.id] ?? 'night', capstone: getBuild(CHAPTER_CAPSTONES[chapter.id]) })),
}));

/** The catalog as /learn.json, for the scripts that look lessons up in the browser. */
export function buildLearnPayload(language = 'en') {
  return {
    lessonBaseUrl: url(language === 'en' ? 'lessons/' : `${language}/lessons/`),
    chapters: courseChapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      lessons: chapter.lessons.map((lesson) => lesson.slug),
    })),
    lessons: lessonsIn(language).map((lesson) => ({
      slug: lesson.slug,
      name: lesson.name,
      chapter: chapterTitleIn(language, lesson.category_id),
      minutes: lessonMinutes(lesson),
      taglineHtml: renderInline(lesson.tagline),
      searchText: lessonSearchText(lesson),
      demoScripts: findDemoScripts(lesson.slug),
    })),
  };
}

export type LearnPayload = ReturnType<typeof buildLearnPayload>;

export function lessonSearchText(lesson: Lesson) {
  return [
    lesson.name,
    stripMarks(lesson.tagline),
    chapterTitleIn('en', lesson.category_id),
    isDeepDive(lesson.slug) ? 'deep dive' : '',
    ...(lesson.terms ?? []),
  ]
    .join(' ')
    .toLowerCase();
}
