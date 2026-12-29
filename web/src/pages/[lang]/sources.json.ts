import type { APIRoute } from 'astro';
import { buildSourcesPayload } from '../../lib/resources';
import { otherLanguages } from '../../lib/translations';

export const getStaticPaths = () => otherLanguages.map(({ id }) => ({ params: { lang: id } }));

export const GET: APIRoute = ({ params }) => Response.json(buildSourcesPayload(params.lang!));
