import type { APIRoute } from 'astro';
import { lessonAddress, lessonsIn, otherLanguages, chapterTitleIn } from '../../lib/translations';
import { stripMarks } from '../../lib/markdown';
import { entries, readyPaths, sitePages, type SearchEntry } from '../search.json.ts';

export const getStaticPaths = () => otherLanguages.map(({ id }) => ({ params: { lang: id } }));

/** The translated lessons with their words in both languages, then everything that is only in English. */
function entriesIn(language: string): SearchEntry[] {
  const translated = new Map(lessonsIn(language).map((lesson) => [lessonAddress('en', lesson.slug), lesson]));
  return [
    ...sitePages(language),
    ...readyPaths(language),
    ...entries.flatMap((entry): SearchEntry[] => {
      const lesson = entry.kind === 'lesson' ? translated.get(entry.url) : undefined;
      if (entry.kind === 'page' || entry.kind === 'path') return [];
      if (!lesson) return [{ ...entry, english: true }];
      const chapter = chapterTitleIn(language, lesson.category_id);
      const terms = [...lesson.text.matchAll(/==([^=\n]+?)==/g)].map(([, term]) => term);
      return [{
        ...entry,
        name: lesson.name,
        note: chapter,
        url: lessonAddress(language, lesson.slug),
        words: [stripMarks(lesson.tagline), chapter, ...terms, entry.name, entry.words].join(' ').toLowerCase(),
      }];
    }),
  ];
}

export const GET: APIRoute = ({ params }) => Response.json(entriesIn(params.lang!));
