import type { APIRoute } from 'astro';
import days from '../../generated/daily.json';
import { chapterTitle, findDemoScripts, getLesson } from '../../lib/handbook';
import { stripMarks } from '../../lib/markdown';

export const getStaticPaths = () => days.map((_, index) => ({ params: { day: String(index + 1) } }));

/** The five rounds of one day, with what the page shows around them. */
export const GET: APIRoute = ({ params }) =>
  Response.json(
    days[Number(params.day) - 1].map((round) => {
      const lesson = getLesson(round.lesson);
      return {
        ...round,
        ...(round.kind === 'quiz' && { hint: stripMarks(lesson.tagline), source: lesson.refs[0].url }),
        name: lesson.name,
        topic: chapterTitle(lesson.category_id),
        scripts: findDemoScripts(round.lesson) ?? '',
      };
    }),
  );
