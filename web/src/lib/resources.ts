import {
  canonicalBooks,
  canonicalSources,
  courseChapters,
  type BookLessonLink,
  type BookRow,
  type Lesson,
  type SourceLessonLink,
  type SourceRow,
} from './handbook';
import { chapterTitleIn, lessonOrFallback } from './translations';

export type { BookLessonLink, BookRow, SourceLessonLink, SourceRow };

export const KIND_LABEL: Record<string, string> = {
  'book-chapter': 'Chapter',
  'course-notes': 'Course notes',
  docs: 'Manual',
  doc: 'Manual',
};

export function formatKind(kind?: string): string {
  if (!kind) return '';
  // Sentence case for any kind without its own label: "article" reads as "Article".
  return KIND_LABEL[kind] || kind.charAt(0).toUpperCase() + kind.slice(1).replace(/-/g, ' ');
}

export function sourceMetaParts(row: Pick<SourceRow, 'kind' | 'by' | 'year' | 'venue' | 'check'>): string[] {
  return [
    formatKind(row.kind),
    row.by,
    row.year !== undefined && row.year !== '' ? String(row.year) : '',
    row.venue,
    row.check === 'doi' ? 'DOI verified' : '',
  ].filter((part): part is string => Boolean(part));
}

export function bookMetaParts(row: Pick<BookRow, 'by' | 'year' | 'publisher' | 'free'>): string[] {
  return [
    row.by,
    row.year !== undefined && row.year !== '' ? String(row.year) : '',
    row.publisher,
    row.free ? 'Free online' : '',
  ].filter((part): part is string => Boolean(part));
}

/** The formats a reader chooses between, and the kinds of source each one holds. */
export const FORMATS = [
  { id: 'talk', label: 'Talks', kinds: ['talk', 'video', 'slides', 'course', 'course-notes'] },
  { id: 'paper', label: 'Papers', kinds: ['paper', 'whitepaper', 'report', 'thesis', 'patent'] },
  { id: 'book', label: 'Books', kinds: ['book', 'book-chapter', 'chapter'] },
  { id: 'article', label: 'Articles', kinds: ['article', 'interview', 'interactive'] },
  { id: 'docs', label: 'Manuals', kinds: ['docs', 'doc', 'manual'] },
  { id: 'code', label: 'Code', kinds: ['code', 'tool'] },
] as const;

export type FormatId = (typeof FORMATS)[number]['id'];

const formatOfKind = new Map<string, FormatId>(FORMATS.flatMap(({ id, kinds }) => kinds.map((kind) => [kind, id] as const)));
export const formatOf = (row: Pick<SourceRow, 'kind'>): FormatId => formatOfKind.get(row.kind ?? '') ?? 'article';

const freeBooks = new Set(canonicalBooks.filter(({ free }) => free).map(({ key }) => key));

/** One line under a title: what it is, who made it and when. */
export const sourceLine = (row: SourceRow) =>
  [formatKind(row.kind), row.by, row.year, freeBooks.has(row.key) && 'Free online'].filter(Boolean).join(' · ');

// Sorted by how many lessons cite them in tools/build.py.
export const sourceRows = canonicalSources;

/** The books that several lessons come back to. */
const FEWEST_LESSONS = 4;
export const shelfBooks = canonicalBooks.filter(({ lessons }) => lessons.length >= FEWEST_LESSONS);

export interface CitedSource {
  row: SourceRow;
  first: boolean;
  why?: string;
  where?: string;
}

const cited = new Map<string, CitedSource[]>();
for (const row of sourceRows) {
  for (const { slug, first = false, why = row.why, where = row.where } of row.lessons) {
    cited.set(slug, [...(cited.get(slug) ?? []), { row, first, why, where }]);
  }
}

/** The sources of a lesson, the one to open first on top. */
export const sourcesOf = (lesson: Lesson) => (cited.get(lesson.slug) ?? []).sort((a, b) => Number(b.first) - Number(a.first));

/** How many different sources a chapter has. */
export const chapterSourceCount = (lessons: Lesson[]) => new Set(lessons.flatMap(sourcesOf).map(({ row }) => row.id)).size;

export const countFormats = (rows: SourceRow[]) =>
  Object.fromEntries(FORMATS.map(({ id }) => [id, rows.filter((row) => formatOf(row) === id).length])) as Record<FormatId, number>;

/** Every source on one line each, for searching in the browser. */
export function buildSourcesPayload(language = 'en') {
  const chapterOfLesson = new Map(
    courseChapters.flatMap((chapter) => chapter.lessons.map(({ slug }) => [slug, chapterTitleIn(language, chapter.id)])),
  );
  const lessons = courseChapters.flatMap((chapter) => chapter.lessons);
  return {
    lessons: Object.fromEntries(
      lessons.map(({ slug, name, terms = [] }) => {
        const localized = lessonOrFallback(language, slug);
        return [
          slug,
          { name: localized.name, search: [name, chapterOfLesson.get(slug), ...terms].join(' ').toLowerCase() },
        ];
      }),
    ),
    rows: sourceRows.map((row) => ({
      key: row.key,
      url: row.url,
      title: row.title,
      line: sourceLine(row),
      format: formatOf(row),
      year: Number.parseInt(String(row.year ?? ''), 10) || 0,
      why: row.why,
      doi: row.doi,
      lessons: row.lessons.map(({ slug }) => slug),
    })),
  };
}

export type SourcesPayload = ReturnType<typeof buildSourcesPayload>;
export type SourceEntry = SourcesPayload['rows'][number];
