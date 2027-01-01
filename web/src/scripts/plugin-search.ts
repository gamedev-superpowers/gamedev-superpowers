// The search of the plugin, step for step what scripts/find.py of its gamedev skill does, so that both find the same.

export interface PluginLesson {
  slug: string;
  name: string;
  terms: string[];
  asks: string[];
  tagline: string;
  avoid: string;
  levers: string[];
  tells: string[];
  check: string;
  /** The stems of the words about its sources. */
  sources: string;
  picture?: string;
}

const FIELDS = ['name', 'terms', 'asks', 'body'] as const;
type Field = (typeof FIELDS)[number];

export interface PluginIndex {
  stopwords: string[];
  portuguese: string[];
  synonyms: Record<string, string[]>;
  weights: Record<Field, number>;
  /** A lesson is shown when it scores at least this share of the best one. */
  near: number;
  lessons: PluginLesson[];
}

export interface Found {
  lesson: PluginLesson;
  score: number;
  /** How much of the question it answers. The plugin takes less than a half for a question without a lesson. */
  share: number;
}

const ENDINGS = ['ings', 'ing', 'edly', 'ed', 'ies', 'es', 's', 'ly'];

function stem(text: string) {
  let word = text;
  const ending = ENDINGS.find((end) => word.endsWith(end) && word.length - end.length >= 3 && !word.endsWith('ss'));
  if (ending) word = word.slice(0, -ending.length) + (ending === 'ies' ? 'y' : '');
  if (word.length > 3 && word.at(-1) === word.at(-2) && !'aeiosl'.includes(word.at(-1)!)) word = word.slice(0, -1);
  return word.length > 3 && word.endsWith('e') ? word.slice(0, -1) : word;
}

const wordsOf = (text: string): string[] =>
  text.toLowerCase().replaceAll('’', "'").normalize('NFKD').replace(/\p{M}/gu, '').replace(/'(s|t|re|ve|ll|m|d)\b/g, '').match(/[a-z0-9]+/g) ?? [];

/** The words that stand side by side, small words too: "where to go" says more than "go". */
const pairsOf = (text: string) => {
  const stems = wordsOf(text).map(stem);
  return new Set(stems.slice(1).map((word, index) => `${stems[index]} ${word}`));
};

const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0);

function tally(tokens: string[]) {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return { counts, total: tokens.length };
}

export function createSearch({ stopwords, portuguese, synonyms, weights, near, lessons }: PluginIndex) {
  const stop = new Set(stopwords);
  const foreign = new Set(portuguese);
  const meanings = new Map(Object.entries(synonyms));
  const tokenize = (text: string) => wordsOf(text).filter((word) => !stop.has(word) && word.length > 1).map(stem);

  /** In how many lessons a word stands: in what the lesson is about, and anywhere. */
  const told = new Map<string, number>();
  const seen = new Map<string, number>();
  const paired = new Map<string, number>();
  const raise = (map: Map<string, number>, tokens: Set<string>) => tokens.forEach((token) => map.set(token, (map.get(token) ?? 0) + 1));

  const entries = lessons.map((lesson) => {
    const fields = {
      name: tally(tokenize(`${lesson.slug.replaceAll('-', ' ')} ${lesson.name}`)),
      terms: tally(tokenize(lesson.terms.join(' '))),
      asks: tally(tokenize(lesson.asks.join(' '))),
      body: tally([...tokenize([lesson.tagline, lesson.avoid, ...lesson.levers, ...lesson.tells].join(' ')), ...lesson.sources.split(' ').filter(Boolean)]),
    };
    const subject = new Set([...fields.name.counts.keys(), ...fields.terms.counts.keys(), ...fields.asks.counts.keys()]);
    raise(told, subject);
    raise(seen, new Set([...subject, ...fields.body.counts.keys()]));
    const lines = lesson.asks.map((line) => ({ tokens: new Set(tokenize(line)), pairs: pairsOf(line) }));
    raise(paired, new Set(lines.flatMap(({ pairs }) => [...pairs])));
    return { lesson, fields, lines };
  });
  const sizes = Object.fromEntries(FIELDS.map((field) => [field, sum(entries, ({ fields }) => fields[field].total) / entries.length || 1])) as Record<Field, number>;

  const weigh = (token: string) => {
    const count = told.get(token);
    if (!count) return seen.has(token) ? 1.2 : 3;
    return Math.min(Math.log(entries.length / count), 4.5);
  };

  /** The words of a question that say something, each with the other words it may stand for. */
  function concepts(query: string) {
    const found = new Map<string, Map<string, number>>();
    for (const word of wordsOf(query)) {
      if (!meanings.has(word) && (stop.has(word) || foreign.has(word) || word.length < 2 || /^\d+$/.test(word))) continue;
      const forms = new Map([[stem(word), 1]]);
      for (const other of meanings.get(word) ?? []) if (!forms.has(stem(other))) forms.set(stem(other), 0.8);
      if (!found.has(stem(word))) found.set(stem(word), forms);
    }
    return [...found.values()];
  }

  return (query: string, top = 5): Found[] => {
    const wanted = concepts(query).map((forms) => ({
      forms,
      weight: Math.max(...[...forms].map(([token, share]) => weigh(token) * (told.has(token) ? share : 0.3))),
    }));
    const total = sum(wanted, ({ weight }) => weight);
    const together = new Map([...pairsOf(query)].filter((pair) => paired.has(pair)).map((pair) => [pair, Math.log(entries.length / paired.get(pair)!)]));
    const plain = ` ${wordsOf(query).join(' ')} `;

    return entries
      .flatMap(({ lesson, fields, lines }): Found[] => {
        let score = 0;
        let matched = 0;
        const held = wanted.filter(({ forms, weight }) => {
          let best = 0;
          for (const [token, share] of forms) {
            const count = sum([...FIELDS], (field) => {
              const { counts, total: size } = fields[field];
              const times = counts.get(token);
              return times ? (weights[field] * times) / (0.4 + (0.6 * size) / sizes[field]) : 0;
            });
            best = Math.max(best, (share * count) / (count + 2));
          }
          score += weight * best;
          matched += weight * Math.min(1, best * 1.6);
          return best > 0;
        });
        if (!score) return [];
        let line = 0;
        let close = 0;
        for (const { tokens, pairs } of lines) {
          const said = sum(held, ({ forms, weight }) => weight * Math.max(0, ...[...forms].map(([token, share]) => (tokens.has(token) ? share : 0))));
          line = Math.max(line, said / (total + 0.25 * tokens.size));
          close = Math.max(close, sum([...pairs], (pair) => together.get(pair) ?? 0));
        }
        score = score * (0.35 + (0.65 * matched) / total) + 0.4 * total * line ** 2 + 0.1 * Math.min(close, total);
        if (plain.includes(` ${wordsOf(lesson.name).join(' ')} `)) score += total;
        return score >= 0.1 * total ? [{ lesson, score, share: score / total }] : [];
      })
      .sort((a, b) => b.score - a.score || (a.lesson.slug < b.lesson.slug ? -1 : 1))
      .slice(0, top)
      .filter(({ score }, _, [best]) => score >= near * best.score);
  };
}

const plain = (text: string) => text.replace(/`|==|\*\*/g, '').replace(/ \(see [^)]*\)/g, '');

/** A cause and what it does, from "name: what it does". */
export function lever(text: string): { name?: string; text: string } {
  const line = plain(text);
  const clean = line.charAt(0).toUpperCase() + line.slice(1);
  const colon = clean.indexOf(': ');
  return colon < 0 ? { text: clean } : { name: clean.slice(0, colon + 1), text: clean.slice(colon + 2) };
}

/** As many whole sentences as fit, and at least one. */
export function brief(text: string, longest = 330) {
  const [first, ...rest] = plain(text).split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
  let short = first;
  for (const sentence of rest) {
    if (short.length + sentence.length > longest) break;
    short += ` ${sentence}`;
  }
  return short;
}

/** What the page shows of a lesson: its causes, or the signs of a first try when it lists none. */
export const causesOf = ({ levers, tells }: PluginLesson) => (levers.length ? levers : tells).slice(0, 6).map(lever);
