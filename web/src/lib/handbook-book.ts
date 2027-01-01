// The order of the handbook: history comes first, and chapters and lessons are numbered straight through (1.1 to 61.10).
import {
  courseChapters,
  relatedLessons,
  stages,
  type Lesson,
} from './handbook';
import { chapterSummaryIn, chapterTitleIn, lessonOrFallback, stageIn } from './translations';

/** The name of a part in the data, and of its clip in public/home/parts. */
const PARTS = [
  ['History', 'history'],
  ['Game design', 'design'],
  ['Feel and controls', 'feel'],
  ['Learn to see', 'see'],
  ['Art and sound', 'art'],
  ['Programming', 'code'],
  ['Physics, AI and animation', 'physics'],
  ['Rendering', 'rendering'],
  ['Performance', 'performance'],
  ['Multiplayer and VR', 'net'],
  ['Making and selling', 'sell'],
];

export interface HandbookChapter {
  id: string;
  number: number;
  title: string;
  summary: string;
  lessons: Lesson[];
}

export interface HandbookPart {
  /** Its place in the data. Its color and its address, #part-<number>, go by it. */
  number: number;
  name: string;
  pitch: string;
  clip: string;
  chapters: HandbookChapter[];
}

const chaptersById = new Map(courseChapters.map((chapter) => [chapter.id, chapter]));
const cache = new Map<string, HandbookPart[]>();

export function handbookPartsIn(language = 'en'): HandbookPart[] {
  const known = cache.get(language);
  if (known) return known;
  let number = 0;
  const parts = PARTS.map(([name, clip]): HandbookPart => {
    const index = stages.findIndex((stage) => stage.name === name);
    const stage = stages[index];
    return {
      ...stageIn(language, stage.name, stage.pitch),
      number: index + 1,
      clip,
      chapters: stage.chapters
        .map(({ id }) => chaptersById.get(id))
        .filter((chapter) => chapter !== undefined && chapter.lessons.length > 0)
        .map((chapter) => ({
          id: chapter!.id,
          number: (number += 1),
          title: chapterTitleIn(language, chapter!.id),
          summary: chapterSummaryIn(language, chapter!.id),
          lessons: chapter!.lessons.map(({ slug }) => lessonOrFallback(language, slug)),
        })),
    };
  });
  cache.set(language, parts);
  return parts;
}

export interface HandbookLesson {
  lesson: Lesson;
  part: HandbookPart;
  chapter: HandbookChapter;
  number: string;
}

const lessonsCache = new Map<string, HandbookLesson[]>();

function handbookLessonsIn(language: string) {
  const known = lessonsCache.get(language);
  if (known) return known;
  const list = handbookPartsIn(language).flatMap((part) =>
    part.chapters.flatMap((chapter) =>
      chapter.lessons.map((lesson, index) => ({ lesson, part, chapter, number: `${chapter.number}.${index + 1}` })),
    ),
  );
  lessonsCache.set(language, list);
  return list;
}

/** A lesson in its place in the book, with the one after it and the ones it goes well with. */
export function handbookPlaceOf(language: string, slug: string) {
  const all = handbookLessonsIn(language);
  const at = all.findIndex(({ lesson }) => lesson.slug === slug);
  const related = relatedLessons(all[at].lesson).flatMap((item) => all.find(({ lesson }) => lesson.slug === item.slug) ?? []);
  return { ...all[at], previous: all.at(at - 1), next: all.at((at + 1) % all.length)!, related };
}

/** The title of an article in upright words and the one or two at the end that slant. Chinese, Japanese and a single word stay upright. */
export function articleTitleParts(name: string, language: string): [string, string] {
  if (language === 'zh' || language === 'ja') return [name, ''];
  const words = name.trim().split(/\s+/);
  if (words.length <= 1) return [name, ''];
  if (words.length === 2) return [words[0], words[1]];
  const lastTwo = words.slice(-2).join(' ');
  const tail = words.length >= 4 && lastTwo.length <= 14 ? 2 : 1;
  return [words.slice(0, -tail).join(' '), words.slice(-tail).join(' ')];
}
