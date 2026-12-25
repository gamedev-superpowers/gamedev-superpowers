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
  view: string;
  kind: string;
  players: string;
  studio: string;
}

export type Fact = Exclude<keyof Game, 'name'>;
export type Hint = 'fact' | 'name' | 'letters';

export interface Run {
  /** The games named so far. A skipped turn is null. */
  guesses: (string | null)[];
  fact?: Fact;
  name?: true;
  letters?: true;
  won?: true;
}

export type Runs = Record<number, Run>;

export const GUESSES = 6;
export const MISS_COST = 12;
const NEAR_YEARS = 3;

export const FACTS: Record<Fact, string> = { year: 'Year', view: 'View', kind: 'Kind', players: 'Players', studio: 'Studio' };
export const FACT_ORDER = Object.keys(FACTS) as Fact[];
/** The order in which the paid hint opens them: the ones that say least come first. */
const HINT_ORDER: Fact[] = ['kind', 'view', 'year', 'players', 'studio'];

export const HINTS: Record<Hint, { label: string; cost: number }> = {
  fact: { label: 'Open a fact', cost: 5 },
  name: { label: 'Shape of the name', cost: 10 },
  letters: { label: 'First letters', cost: 15 },
};
export const HINT_IDS = Object.keys(HINTS) as Hint[];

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
export const nameShown = (run: Run) => !!run.name || !!run.letters || run.guesses.length === GUESSES - 1;

export function points(run: Run) {
  if (finished(run) && !run.won) return 0;
  return 100 - misses(run) * MISS_COST - HINT_IDS.reduce((sum, id) => sum + (run[id] ? HINTS[id].cost : 0), 0);
}

export type Verdict = 'same' | 'near' | 'other';

export function verdict(guess: Game, answer: Game, fact: Fact): Verdict {
  if (guess[fact] === answer[fact]) return 'same';
  return fact === 'year' && Math.abs(guess.year - answer.year) <= NEAR_YEARS ? 'near' : 'other';
}

/** What the guesses and hints have settled so far. `range` narrows the year until it is known. */
export type Known = Partial<Record<Fact | 'range', string>>;

export function known(run: Run, answer: Game, find: (name: string) => Game): Known {
  const facts: Known = {};
  let from = -Infinity;
  let to = Infinity;
  for (const name of run.guesses) {
    if (!name) continue;
    const guess = find(name);
    for (const fact of FACT_ORDER) if (guess[fact] === answer[fact]) facts[fact] = String(answer[fact]);
    if (guess.year < answer.year) from = Math.max(from, guess.year + 1);
    if (guess.year > answer.year) to = Math.min(to, guess.year - 1);
  }
  if (run.fact) facts[run.fact] = String(answer[run.fact]);
  if (!facts.year) {
    if (from === to) facts.range = String(from);
    else if (Number.isFinite(from) && Number.isFinite(to)) facts.range = `${from} to ${to}`;
    else if (Number.isFinite(from)) facts.range = `${from} or later`;
    else if (Number.isFinite(to)) facts.range = `${to} or earlier`;
  }
  return facts;
}

export const nextFact = (facts: Known) => HINT_ORDER.find((fact) => !facts[fact]);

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
