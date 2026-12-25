import type { APIRoute } from 'astro';
import { gameNames } from '../../../lib/daily';
import { otherLanguages } from '../../../lib/translations';

export const getStaticPaths = () => otherLanguages.filter(({ id }) => Object.keys(gameNames(id)).length).map(({ id }) => ({ params: { lang: id } }));

/** What the games are called in this language, by their English name. */
export const GET: APIRoute = ({ params }) => Response.json(gameNames(params.lang!));
