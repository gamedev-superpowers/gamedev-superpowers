export interface Secret {
  /** What the makers did. The part between asterisks is marked. */
  text: string;
  technique: string;
  lesson: string;
  clip: string;
  /** Only Wikipedia says so. */
  weak?: true;
}

export interface Puzzle {
  game: string;
  cover: string;
  by: string;
  about: string;
  story?: string;
  wikipedia?: string;
  secrets: Secret[];
}

export interface Game {
  name: string;
  year: number;
  kinds: string[];
  themes: string[];
  view: string;
  players: string;
  studio: string;
  /** Empty when no other game in the list belongs to it. */
  series: string;
  /** Whether there is a small cover under public/daily/games/. */
  cover: 0 | 1;
}

export type Fact = Exclude<keyof Game, 'name' | 'cover'>;

export interface Run {
  /** The games named so far. A skipped turn is null. */
  guesses: (string | null)[];
  /** The facts that hints have opened. */
  hints?: Fact[];
  won?: true;
}

export type Runs = Record<number, Run>;

export const GUESSES = 6;
export const HINTS = 3;
export const MISS_COST = 12;
export const HINT_COST = 10;
const NEAR_YEARS = 3;

export const FACTS: Record<Fact, string> = { year: 'Year', kinds: 'Kind', themes: 'Themes', view: 'View', players: 'Players', studio: 'Studio', series: 'Series' };
export const FACT_ORDER = Object.keys(FACTS) as Fact[];
/** The order in which hints open them: the ones that say least come first. */
const HINT_ORDER: Fact[] = ['themes', 'kinds', 'view', 'year', 'players', 'studio'];

const DAY = 86_400_000;

export interface Calendar {
  launch: number;
  count: number;
  today: number;
}

export function readCalendar({ launch, count }: DOMStringMap): Calendar {
  const start = Date.parse(`${launch}T00:00:00Z`);
  return { launch: start, count: Number(count), today: Math.max(1, Math.floor((Date.now() - start) / DAY) + 1) };
}

export const puzzleOf = (day: number, count: number) => ((day - 1) % count) + 1;
export const opensAt = (day: number, launch: number) => launch + (day - 1) * DAY;

export const misses = (run: Run) => run.guesses.length - (run.won ? 1 : 0);
export const finished = (run?: Run) => !!run && (!!run.won || run.guesses.length >= GUESSES);
export function points(run: Run) {
  if (finished(run) && !run.won) return 0;
  return 100 - misses(run) * MISS_COST - (run.hints?.length ?? 0) * HINT_COST;
}

export type Verdict = 'same' | 'near' | 'other';

/** What a fact holds, one by one. A game for one player or many counts as both. */
const parts = (game: Game, fact: Fact): (string | number)[] => {
  if (fact === 'players') return game.players === 'Both' ? ['Solo', 'Together'] : [game.players];
  return [game[fact]].flat();
};

/** Near is a year close by, or a part of the list in common. */
export function verdict(guess: Game, answer: Game, fact: Fact): Verdict {
  if (fact === 'year' && guess.year !== answer.year) return Math.abs(guess.year - answer.year) <= NEAR_YEARS ? 'near' : 'other';
  const mine = parts(guess, fact);
  const theirs = parts(answer, fact);
  const shared = mine.filter((part) => theirs.includes(part)).length;
  if (shared === mine.length && shared === theirs.length) return 'same';
  return shared ? 'near' : 'other';
}

/** The parts of a fact to show. */
export const shown = parts;

/** The fact the next hint opens. It skips what a guess has already matched. */
export function nextHint(run: Run, answer: Game, find: (name: string) => Game) {
  const guesses = run.guesses.filter((name) => name !== null).map(find);
  if ((run.hints?.length ?? 0) >= HINTS) return undefined;
  return HINT_ORDER.find((fact) => !run.hints?.includes(fact) && !guesses.some((guess) => verdict(guess, answer, fact) === 'same'));
}

export function stats(runs: Runs, day: number) {
  const scores = Object.values(runs).filter(finished).map(points);
  let streak = 0;
  for (let at = day; runs[at]?.won; at--) streak++;
  return {
    played: scores.length,
    average: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0,
    best: Math.max(0, ...scores),
    streak,
  };
}

const STORAGE = 'gds.daily';

function valid(run: unknown): run is Run {
  const { guesses } = (run ?? {}) as Run;
  return Array.isArray(guesses) && guesses.length <= GUESSES && guesses.every((name) => name === null || typeof name === 'string');
}

export function load(): Runs {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE) ?? '{}');
    return Object.fromEntries(Object.entries(saved ?? {}).filter(([, run]) => valid(run)));
  } catch {
    return {};
  }
}

/** Says whether the browser kept it. */
export function save(runs: Runs) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(runs));
    return true;
  } catch {
    return false;
  }
}
