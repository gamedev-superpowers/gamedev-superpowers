import type { APIRoute } from 'astro';
import { puzzles } from '../../lib/daily';

// One file per day, so a visitor loads one game and not the answers to come.
export const getStaticPaths = () => puzzles.map((puzzle, index) => ({ params: { puzzle: String(index + 1) }, props: { puzzle } }));

export const GET: APIRoute = ({ props }) => Response.json(props.puzzle);
