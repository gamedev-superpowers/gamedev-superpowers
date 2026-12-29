import type { APIRoute } from 'astro';
import { buildHandbookPayload } from '../handbook.json';
import { otherLanguages } from '../../lib/translations';

export const getStaticPaths = () => otherLanguages.map(({ id }) => ({ params: { lang: id } }));

export const GET: APIRoute = ({ params }) => Response.json(buildHandbookPayload(params.lang!));
