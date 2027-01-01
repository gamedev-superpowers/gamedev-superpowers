import type { APIContext } from 'astro';
import { stripMarks } from '../../../lib/markdown';
import { lessonsIn, otherLanguages } from '../../../lib/translations';

export const getStaticPaths = () => otherLanguages.map(({ id }) => ({ params: { lang: id } }));

/** The name and the line of each lesson, because the index of the plugin is in English. */
export const GET = ({ params }: APIContext) =>
  Response.json(Object.fromEntries(lessonsIn(params.lang!).map(({ slug, name, tagline }) => [slug, [name, stripMarks(tagline)]])));
