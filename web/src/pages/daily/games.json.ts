import { readFileSync } from 'node:fs';

/** Every game a player can name: name, year, view, kinds, players, studio, themes, series, and 1 for a cover. */
export const GET = () => new Response(readFileSync('../data/daily-games.json'), { headers: { 'Content-Type': 'application/json' } });
