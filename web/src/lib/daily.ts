import { readFileSync } from 'node:fs';
import type { Puzzle } from '../scripts/daily/rules';

const data: { launch: string; days: Puzzle[] } = JSON.parse(readFileSync('../data/daily.json', 'utf8'));

export const puzzles = data.days;
/** Midnight UTC of day 1, and how many days there are before the games come round again. */
export const calendar = { 'data-launch': data.launch, 'data-count': String(puzzles.length) };
