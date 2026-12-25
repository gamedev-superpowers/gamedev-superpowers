import { readFileSync } from 'node:fs';

/** Every game a player can name: name, year, view, kind, players, studio. */
export const GET = () => new Response(readFileSync('../data/daily-games.json'), { headers: { 'Content-Type': 'application/json' } });
