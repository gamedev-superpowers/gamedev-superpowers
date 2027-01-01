// The handbook order: history comes first, each part has its own color key and representative cover demo,
// and chapters and lessons are numbered straight through (1.1 .. 61.10).
import {
  courseChapters,
  findDemoScripts,
  relatedLessons,
  stages,
  stillUrl,
  type Lesson,
} from './handbook';
import { chapterSummaryIn, chapterTitleIn, lessonOrFallback, stageIn } from './translations';

export type PartKey =
  | 'history'
  | 'design'
  | 'feel'
  | 'see'
  | 'art'
  | 'code'
  | 'physics'
  | 'rendering'
  | 'performance'
  | 'net'
  | 'sell';

interface PartMeta {
  key: PartKey;
  stageName: string;
  cover: string;
}

const PART_ORDER: PartMeta[] = [
  { key: 'history', stageName: 'History', cover: 'mode-7' },
  { key: 'design', stageName: 'Game design', cover: 'narrative-pacing-and-framing' },
  { key: 'feel', stageName: 'Feel and controls', cover: 'boss-fights' },
  { key: 'see', stageName: 'Learn to see', cover: 'lighting-for-readability-and-mood' },
  { key: 'art', stageName: 'Art and sound', cover: 'xrd-2d-look-3d' },
  { key: 'code', stageName: 'Programming', cover: 'inventories' },
  { key: 'physics', stageName: 'Physics, AI and animation', cover: 'real-time-fluids' },
  { key: 'rendering', stageName: 'Rendering', cover: 'weather-effects' },
  { key: 'performance', stageName: 'Performance', cover: 'level-of-detail' },
  { key: 'net', stageName: 'Multiplayer and VR', cover: 'who-shot-first' },
  { key: 'sell', stageName: 'Making and selling', cover: 'vertical-slice' },
];

export const COURSE_COVERS = ['platformer', 'cozy-game', 'horror-game', 'racing-game', 'card-game'] as const;

export interface HandbookChapter {
  id: string;
  no: number;
  indexInPart: number;
  partKey: PartKey;
  title: string;
  summary: string;
  lessons: Lesson[];
}

export interface HandbookPart {
  key: PartKey;
  number: number;
  /** Original 1-based stage index in data.stages, so legacy #part-<n> anchors keep working. */
  legacyNumber: number;
  name: string;
  pitch: string;
  cover: string;
  coverStill: string;
  coverScripts?: string;
  chapters: HandbookChapter[];
}

const chaptersById = new Map(courseChapters.map((chapter) => [chapter.id, chapter]));
const cache = new Map<string, HandbookPart[]>();

export function handbookPartsIn(language = 'en'): HandbookPart[] {
  const existing = cache.get(language);
  if (existing) return existing;

  let chapterNo = 0;
  const parts: HandbookPart[] = [];

  for (const [partIndex, meta] of PART_ORDER.entries()) {
    const legacyIndex = stages.findIndex((stage) => stage.name === meta.stageName);
    if (legacyIndex < 0) continue;
    const stage = stages[legacyIndex];
    const localized = stageIn(language, stage.name, stage.pitch);
    const chapters: HandbookChapter[] = [];

    for (const ref of stage.chapters) {
      const raw = chaptersById.get(ref.id);
      if (!raw || raw.lessons.length === 0) continue;
      chapterNo += 1;
      chapters.push({
        id: raw.id,
        no: chapterNo,
        indexInPart: chapters.length,
        partKey: meta.key,
        title: chapterTitleIn(language, raw.id),
        summary: chapterSummaryIn(language, raw.id),
        lessons: raw.lessons.map((lesson) => lessonOrFallback(language, lesson.slug)),
      });
    }

    parts.push({
      key: meta.key,
      number: partIndex + 1,
      legacyNumber: legacyIndex + 1,
      name: localized.name,
      pitch: localized.pitch,
      cover: meta.cover,
      coverStill: stillUrl(meta.cover)!,
      coverScripts: findDemoScripts(meta.cover),
      chapters,
    });
  }

  cache.set(language, parts);
  return parts;
}

export interface HandbookLessonEntry {
  lesson: Lesson;
  part: HandbookPart;
  chapter: HandbookChapter;
  lessonIndex: number;
  number: string;
}

const entryMaps = new Map<string, { list: HandbookLessonEntry[]; bySlug: Map<string, HandbookLessonEntry> }>();

function indexFor(language: string) {
  let entry = entryMaps.get(language);
  if (!entry) {
    const list: HandbookLessonEntry[] = [];
    const bySlug = new Map<string, HandbookLessonEntry>();
    for (const part of handbookPartsIn(language)) {
      for (const chapter of part.chapters) {
        chapter.lessons.forEach((lesson, lessonIndex) => {
          const item: HandbookLessonEntry = {
            lesson,
            part,
            chapter,
            lessonIndex,
            number: `${chapter.no}.${lessonIndex + 1}`,
          };
          list.push(item);
          bySlug.set(lesson.slug, item);
        });
      }
    }
    entry = { list, bySlug };
    entryMaps.set(language, entry);
  }
  return entry;
}

export function handbookLessonEntry(language: string, slug: string): HandbookLessonEntry {
  const found = indexFor(language).bySlug.get(slug);
  if (!found) throw new Error(`Unknown handbook lesson: ${slug}`);
  return found;
}

export function handbookLessonContext(language: string, slug: string) {
  const { list, bySlug } = indexFor(language);
  const current = bySlug.get(slug);
  if (!current) throw new Error(`Unknown handbook lesson: ${slug}`);
  const orderIndex = list.indexOf(current);
  const previous = list[orderIndex - 1];
  const next = list[orderIndex + 1];
  const related = relatedLessons(current.lesson)
    .map((item) => bySlug.get(item.slug))
    .filter((item): item is HandbookLessonEntry => Boolean(item));
  return { current, previous, next, related };
}

/** Splits an article heading into upright words and 1-2 slanted words for <em>. CJK and single-word titles stay upright. */
export function articleTitleParts(name: string, language: string): [string, string] {
  if (language === 'zh' || language === 'ja') return [name, ''];
  const words = name.trim().split(/\s+/);
  if (words.length <= 1) return [name, ''];
  if (words.length === 2) return [words[0], words[1]];
  const lastTwo = words.slice(-2).join(' ');
  const tail = words.length >= 4 && lastTwo.length <= 14 ? 2 : 1;
  return [words.slice(0, -tail).join(' '), words.slice(-tail).join(' ')];
}
