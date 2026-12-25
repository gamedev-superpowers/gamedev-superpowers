import type { APIRoute } from 'astro';
import { puzzlesIn } from '../../../lib/daily';
import { otherLanguages } from '../../../lib/translations';

export const getStaticPaths = () =>
  otherLanguages.flatMap(({ id }) => puzzlesIn(id).map((puzzle, index) => ({ params: { lang: id, puzzle: String(index + 1) }, props: { puzzle } })));

export const GET: APIRoute = ({ props }) => Response.json(props.puzzle);
