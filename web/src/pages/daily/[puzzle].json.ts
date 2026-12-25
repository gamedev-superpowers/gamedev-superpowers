import type { APIRoute } from 'astro';
import { puzzles } from '../../lib/daily';

// One file per day, so a visitor loads one game and not the answers to come.
export const getStaticPaths = () => puzzles.map((_, index) => ({ params: { puzzle: String(index + 1) } }));

export const GET: APIRoute = ({ params }) => Response.json(puzzles[Number(params.puzzle) - 1]);
