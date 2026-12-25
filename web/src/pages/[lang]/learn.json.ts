import type { APIRoute } from 'astro';
import { buildLearnPayload } from '../../lib/learn';
import { otherLanguages } from '../../lib/translations';

export const getStaticPaths = () => otherLanguages.map(({ id }) => ({ params: { lang: id } }));

export const GET: APIRoute = ({ params }) => Response.json(buildLearnPayload(params.lang));
