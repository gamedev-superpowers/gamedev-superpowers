// The localized lesson questions of the Art page, by topic.
import { lessons } from '../../lib/handbook';
import { artDataIn, lessonOrFallback, otherLanguages, questionOf } from '../../lib/translations';
import type { ArtBank } from '../../scripts/art/types';

export const getStaticPaths = () => otherLanguages.map(({ id }) => ({ params: { lang: id } }));

export function GET({ params }: { params: { lang: string } }) {
  const lang = params.lang;
  const { topics } = artDataIn(lang);
  const names: ArtBank['names'] = {};
  const bank: ArtBank = {
    names,
    questions: topics.flatMap((topic) => {
      const slugs = [
        ...topic.chapters.flatMap((chapter) => lessons.filter((lesson) => lesson.category_id === chapter).map(({ slug }) => slug)),
        ...(topic.lessons ?? []),
      ];
      return slugs.flatMap((slug) => {
        const lesson = lessonOrFallback(lang, slug);
        const entry = questionOf(lesson);
        if (!entry) return [];
        names[slug] = lesson.name;
        return [entry, ...(entry.practice ?? [])].map(({ question, answers, why }, index) => ({
          id: `${slug}#${index}`,
          topic: topic.id,
          lesson: slug,
          question,
          answers,
          why,
        }));
      });
    }),
  };
  return Response.json(bank);
}
