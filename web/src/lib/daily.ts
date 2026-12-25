import { readFileSync } from 'node:fs';
import type { Puzzle } from '../scripts/daily/rules';
import { translations } from './handbook';
import { url } from './site';

const data: { launch: string; days: Puzzle[] } = JSON.parse(readFileSync('../data/daily.json', 'utf8'));

export const puzzles = data.days;

/** The days in a language. A day without a translation stays in English. */
export const puzzlesIn = (language: string) =>
  puzzles.map((puzzle): Puzzle => {
    const { daily, techniques } = translations[language];
    const text = daily[puzzle.game];
    if (!text) return puzzle;
    const { about, by } = text;
    return {
      ...puzzle,
      about,
      by,
      secrets: puzzle.secrets.map((secret, index) => ({ ...secret, text: text.secrets[index], technique: techniques[secret.technique] ?? secret.technique })),
    };
  });

/** What games are called in a language that has its own names for them. */
export const gameNames = (language: string) => translations[language]?.games ?? {};

/** Where a page finds the pictures, the days in its language and the names of the games. */
export const addresses = (language: string) => ({
  'data-base': url('daily/'),
  'data-puzzles': url(language === 'en' ? 'daily/' : `${language}/daily/`),
  'data-names': Object.keys(gameNames(language)).length ? url(`${language}/daily/names.json`) : undefined,
});

/** Midnight UTC of day 1, and how many days there are before the games come round again. */
export const calendar = { 'data-launch': data.launch, 'data-count': String(puzzles.length) };
