import { courseChapters } from '../lib/handbook';
import { chapterTitleIn, lessonOrFallback } from '../lib/translations';

/** Every chapter with its lessons, for the sidebar of the handbook. */
export function buildHandbookPayload(language = 'en') {
  return {
    chapters: courseChapters.map(({ id, lessons }) => ({
      id,
      title: chapterTitleIn(language, id),
      lessons: lessons.map((english) => {
        const lesson = lessonOrFallback(language, english.slug);
        return {
          slug: english.slug,
          name: lesson.name,
          terms: [english.name, ...(english.terms ?? [])].join(' ').toLowerCase(),
        };
      }),
    })),
  };
}

export type HandbookPayload = ReturnType<typeof buildHandbookPayload>;

export const GET = () => Response.json(buildHandbookPayload('en'));
