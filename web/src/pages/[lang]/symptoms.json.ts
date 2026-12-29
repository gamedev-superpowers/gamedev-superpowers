import type { APIRoute } from 'astro';
import { chapterOf, lessonLevel, lessons, stageTone } from '../../lib/handbook';
import { stripMarks } from '../../lib/markdown';
import { chapterTitleIn, lessonOrFallback, otherLanguages } from '../../lib/translations';

export const getStaticPaths = () => otherLanguages.map(({ id }) => ({ params: { lang: id } }));

export const GET: APIRoute = ({ params }) => {
  const language = params.lang!;
  return Response.json(
    lessons.flatMap((baseLesson) => {
      const lesson = lessonOrFallback(language, baseLesson.slug);
      const chapter = chapterOf(baseLesson);
      const stage = stageTone(chapter?.stage ?? 1);
      const level = lessonLevel(baseLesson) ?? '';
      const tagline = stripMarks(lesson.tagline);
      const chapterTitle = chapter ? chapterTitleIn(language, chapter.id) : lesson.category;
      return baseLesson.symptoms.map((symptom) => ({
        symptom,
        slug: baseLesson.slug,
        lesson: lesson.name,
        chapter: chapterTitle,
        stage,
        level,
        tagline,
      }));
    }),
  );
};
