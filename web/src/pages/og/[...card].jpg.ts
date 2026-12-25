// The link preview of every page, drawn while the site builds.
import type { APIRoute } from 'astro';
import { cardImage } from '../../lib/card-image';
import { cards } from '../../lib/cards';

export const getStaticPaths = () => [...cards.keys()].map((card) => ({ params: { card } }));

export const GET: APIRoute = async ({ params }) =>
  new Response(new Uint8Array(await cardImage(cards.get(params.card!)!)), { headers: { 'Content-Type': 'image/jpeg' } });
