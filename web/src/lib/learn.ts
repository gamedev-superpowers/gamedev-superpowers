import { getBuild } from './builds';
import {
  courseChapters,
  findDemoScripts,
  isDeepDive,
  lessonMinutes,
  placeFor,
  stageTone,
  stages,
  type Lesson,
} from './handbook';
import { renderInline, stripMarks } from './markdown';
import { url } from './site';
import { chapterSummaryIn, chapterTitleIn, getBuildIn, lessonOrFallback, lessonsIn, stageIn } from './translations';

export const CHAPTER_CAPSTONES: Record<string, string> = {
  history: 'game-loop-arcade',
  'landmark-engines': 'wolfenstein-raycaster',
  movement: 'platformer-that-feels-great',
  time: 'game-loop-arcade',
  physics: '2d-physics-engine',
  procgen: 'procedural-world',
  '3d': 'software-rasterizer',
  raytracing: 'ray-tracer',
  post: 'sdf-raymarcher',
  art2d: '3d-where-it-shouldnt-run',
  gpu: 'gpu-particles-webgpu',
  net: 'networked-multiplayer',
};

export function areasIn(language = 'en') {
  return stages.map((stage, index) => {
    const localized = stageIn(language, stage.name, stage.pitch);
    return {
      number: index + 1,
      name: localized.name,
      pitch: localized.pitch,
      tone: stageTone(index + 1),
      chapters: courseChapters
        .filter((chapter) => chapter.stage === index + 1)
        .map((chapter) => {
          const capSlug = CHAPTER_CAPSTONES[chapter.id];
          return {
            ...chapter,
            title: chapterTitleIn(language, chapter.id),
            summary: chapterSummaryIn(language, chapter.id),
            lessons: chapter.lessons.map((lesson) => lessonOrFallback(language, lesson.slug)),
            place: placeFor(chapter.number - 1),
            capstone: capSlug ? getBuildIn(language, capSlug) : getBuild(capSlug),
          };
        }),
    };
  });
}

export const areas = areasIn('en');

/** The catalog as /learn.json, for the scripts that look lessons up in the browser. */
export function buildLearnPayload(language = 'en') {
  return {
    lessonBaseUrl: url(language === 'en' ? 'lessons/' : `${language}/lessons/`),
    chapters: courseChapters.map((chapter) => ({
      id: chapter.id,
      title: chapterTitleIn(language, chapter.id),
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
