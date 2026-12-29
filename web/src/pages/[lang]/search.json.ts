import type { APIRoute } from 'astro';
import { url } from '../../lib/site';
import {
  buildsIn,
  chapterTitleIn,
  lessonAddress,
  lessonsIn,
  otherLanguages,
  pathIn,
} from '../../lib/translations';
import { stripMarks } from '../../lib/markdown';
import { entries, readyPaths, sitePages, type SearchEntry } from '../search.json.ts';

export const getStaticPaths = () => otherLanguages.map(({ id }) => ({ params: { lang: id } }));

/** Localized search entries with words in both languages so users can search in their language or English. */
function entriesIn(language: string): SearchEntry[] {
  const translated = new Map(lessonsIn(language).map((lesson) => [lessonAddress('en', lesson.slug), lesson]));
  const buildsByUrl = new Map(buildsIn(language).map((b) => [url(`build/${b.slug}/`), b]));
  return [
    ...sitePages(language),
    ...readyPaths(language),
    ...entries.flatMap((entry): SearchEntry[] => {
      if (entry.kind === 'page' || entry.kind === 'path') return [];
      if (entry.kind === 'lesson') {
        const lesson = translated.get(entry.url);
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
      }
      const [baseUrl, hash = ''] = entry.url.split('#');
      const localizedUrl = pathIn(language, baseUrl.slice(url().length));
      const nextUrl = localizedUrl ? `${localizedUrl}${hash ? `#${hash}` : ''}` : entry.url;
      if (entry.kind === 'build') {
        const b = buildsByUrl.get(entry.url);
        if (b) {
          return [{
            ...entry,
            name: b.name,
            note: b.level,
            url: nextUrl,
            words: `${b.name} ${b.level} ${entry.name} ${entry.words}`.toLowerCase(),
          }];
        }
      }
      return [{ ...entry, url: nextUrl, english: localizedUrl === undefined || undefined }];
    }),
  ];
}

export const GET: APIRoute = ({ params }) => Response.json(entriesIn(params.lang!));
