import type { Game } from './rules';

const ROMAN: Record<string, number> = {
  ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16,
};
const SHOWN = 40;

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[^\p{L}\p{N} ]/gu, (mark) => (/[-:/–.]/.test(mark) ? ' ' : ''))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
const withDigits = (text: string) => text.split(' ').map((word) => ROMAN[word] ?? word).join(' ');
const initials = (text: string) => text.split(' ').map((word) => (/^\d/.test(word) ? word : word[0])).join('');

/** Finds games by any part of the name, by roman or plain numbers, by initials, as in "gta 5" or "botw", and by its name in the language of the page. */
export function createSearch(games: Game[]) {
  const entries = games.map((game) => {
    const plain = fold(game.name);
    const name = withDigits(plain);
    const local = game.local && withDigits(fold(game.local));
    return { game, name, local, words: name.split(' '), joined: name.replaceAll(' ', ''), short: [initials(name), initials(plain)] };
  });
  return (text: string, used: Set<string | null>): Game[] => {
    const query = withDigits(fold(text));
    if (!query) return [];
    const parts = query.split(' ');
    const joined = query.replaceAll(' ', '');
    const rank = ({ name, local, words, joined: whole, short }: (typeof entries)[number]) => {
      if (name === query || local === query) return 0;
      if (local?.startsWith(query)) return 1;
      if (name.startsWith(query) || (joined.length > 2 && short.some((letters) => letters.includes(joined)))) return 1;
      if (parts.every((part) => words.some((word) => word.startsWith(part)))) return 2;
      return parts.every((part) => name.includes(part)) || whole.includes(joined) || local?.replaceAll(' ', '').includes(joined) ? 3 : Infinity;
    };
    return entries
      .map((entry) => ({ ...entry, rank: rank(entry) }))
      .filter((entry) => entry.rank < Infinity && !used.has(entry.game.name))
      .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'en', { numeric: true }))
      .slice(0, SHOWN)
      .map((entry) => entry.game);
  };
}
