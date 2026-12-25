const SMALL_WORDS = new Set(
  ('a about add am an and any are as at be best build can create do does doing fix for from get gets give good have how i in into is it its like ' +
    'make making my need of on one or our please should so some that the their there this to use using want way we what when where which why will with you your').split(' '),
);
/** An entry has to answer at least this share of the question, counted by how rare its words are. */
const ENOUGH = 0.5;

interface Findable {
  name: string;
  words: string;
}

export interface Ranked<T> {
  entry: T;
  points: number;
}

/** The words of a question that say something. A question of small words only keeps them all. */
export function searchTerms(query: string) {
  const all = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const telling = all.filter((word) => !SMALL_WORDS.has(word));
  return [...new Set(telling.length ? telling : all)];
}

const split = (text: string) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const singular = (word: string) => (word.length > 3 ? word.replace(/s$/, '') : word);

/**
 * Entries that answer the question, best first. One that has every word comes before one that misses some,
 * and a word in the name counts for more than a word in the text around it.
 */
export function rank<T extends Findable>(entries: T[], terms: string[]): Ranked<T>[] {
  if (!terms.length) return [];
  const wanted = terms.map(singular);
  const hits = entries.map((entry) => {
    const name = split(entry.name);
    const words = split(entry.words);
    return wanted.map((term) => {
      if (name[0]?.startsWith(term)) return 4;
      if (name.some((word) => word.startsWith(term))) return 3;
      return words.some((word) => word.startsWith(term)) ? 1 : 0;
    });
  });
  const counts = wanted.map((_, i) => hits.filter((hit) => hit[i]).length);
  const rarity = counts.map((count) => Math.log(1 + entries.length / (1 + count)));
  const known = rarity.filter((_, i) => counts[i]);
  // A word that nothing here has must not outweigh the words that are found.
  const weights = rarity.map((weight, i) => (counts[i] || !known.length ? weight : Math.min(...known)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const query = terms.join(' ');

  return entries
    .map((entry, index) => {
      const found = hits[index];
      const share = found.reduce<number>((sum, hit, i) => sum + (hit ? weights[i] : 0), 0) / total;
      if (share < ENOUGH) return { entry, points: 0 };
      const quality = found.reduce<number>((sum, hit, i) => sum + hit * weights[i], 0) / total;
      const complete = found.every(Boolean) ? 5 : 0;
      return { entry, points: complete + quality * share + (split(entry.name).join(' ') === query ? 4 : 0) };
    })
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points);
}
