// Everything this browser knows about a visitor, as one file that another browser can load.
// RULES holds every key worth moving: what a sound value looks like, and how the values of two devices
// become one. A join never takes progress away, and loading the same file twice changes nothing more.
import type { LearnPayload } from '../lib/learn';
import { FACT_ORDER, finished, isRun, points, type Run } from './daily/rules';
import { DAILY_GOAL, doneSet, emit, type LessonMemory, type StreakState, type StudyPath } from './progress';
import { fill, words } from './words';

const APP = 'gamedev-superpowers-progress';
const BIGGEST = 10_000_000;
const DAY = 86_400_000;

type Check = (value: unknown) => boolean;

const text: Check = (value) => typeof value === 'string';
const whole: Check = (value) => Number.isInteger(value);
const count: Check = (value) => whole(value) && (value as number) >= 0;
const flag: Check = (value) => typeof value === 'boolean';
const date: Check = (value) => value === '' || (text(value) && /^\d{4}-\d\d-\d\d$/.test(value as string) && !Number.isNaN(Date.parse(value as string)));
/** A link to this site. A file must not bring in another one, or a script. */
const ownAddress: Check = (value) => text(value) && URL.canParse(value as string, location.href) && new URL(value as string, location.href).origin === location.origin;
const oneOf = (...values: unknown[]): Check => (value) => values.includes(value);
const maybe = (check: Check): Check => (value) => value === undefined || check(value);
const list = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const record = (check: Check): Check => (value) => isObject(value) && Object.values(value).every(check);
const shape = (checks: Record<string, Check>): Check => (value) => isObject(value) && Object.entries(checks).every(([key, check]) => check(value[key]));

const union = <T>(mine: T[], theirs: T[]) => [...new Set([...mine, ...theirs])];
const keepMine = <T>(mine: T) => mine;
const eachKey =
  <T>(join: (mine: T, theirs: T) => T) =>
  (mine: Record<string, T>, theirs: Record<string, T>): Record<string, T> =>
    Object.fromEntries(
      union(Object.keys(mine), Object.keys(theirs)).map((key) => [
        key,
        !Object.hasOwn(theirs, key) ? mine[key] : !Object.hasOwn(mine, key) ? theirs[key] : join(mine[key], theirs[key]),
      ]),
    );

/** Two runs of days that touch become one longer run. Otherwise the later one is the streak of today. */
function joinStreaks(mine: StreakState, theirs: StreakState): StreakState {
  const [late, early] = mine.lastDay >= theirs.lastDay ? [mine, theirs] : [theirs, mine];
  const dayNumber = ({ lastDay }: StreakState) => Date.parse(lastDay) / DAY;
  const firstDay = (streak: StreakState) => dayNumber(streak) - streak.days + 1;
  const touch = early.lastDay && dayNumber(early) >= firstDay(late) - 1;
  const days = touch ? dayNumber(late) - Math.min(firstDay(late), firstDay(early)) + 1 : late.days;
  return {
    days,
    best: Math.max(mine.best, theirs.best, days),
    lastDay: late.lastDay,
    todayDay: late.todayDay,
    todayCount: Math.max(late.todayCount, late.todayDay === early.todayDay ? early.todayCount : 0),
    goal: DAILY_GOAL,
  };
}

/** A finished day of the Daily beats an open one, then more points, then more turns. */
function betterRun(mine: Run, theirs: Run): Run {
  const worth = (run: Run) => (finished(run) ? 1000 + points(run) : run.guesses.length + (run.hints?.length ?? 0));
  return worth(theirs) > worth(mine) ? theirs : mine;
}

type Tally = Record<string, number | boolean>;
interface ArtMemory {
  turn: number;
  drills: Record<string, Tally>;
  questions: Record<string, Tally>;
}

const higher = eachKey<number | boolean>((mine, theirs) => (mine > theirs ? mine : theirs));

/** Each device counts its own turns, so "last seen" moves to the longer count and keeps its distance from now. */
function joinArt(mine: ArtMemory, theirs: ArtMemory): ArtMemory {
  const turn = Math.max(mine.turn, theirs.turn);
  const drills = (from: ArtMemory) =>
    Object.fromEntries(Object.entries(from.drills).map(([id, drill]) => [id, { ...drill, last: Number(drill.last) + turn - from.turn }]));
  return {
    turn,
    drills: eachKey<Tally>(higher)(drills(mine), drills(theirs)),
    questions: eachKey<Tally>(higher)(mine.questions, theirs.questions),
  };
}

interface Rule {
  valid: Check;
  join(mine: unknown, theirs: unknown): unknown;
}

const rule = <T>(valid: Check, join: (mine: T, theirs: T) => T) => ({ valid, join }) as Rule;
const slugs = rule<string[]>(list(text), union);
const weeks = rule<number[]>(list(count), union);

const RULES = new Map<string, Rule>([
  ['gfg.done', slugs],
  ['gfg.passed', slugs],
  ['gfg.review', slugs],
  ['gfg.bonus', slugs],
  ['gfg.saved', slugs],
  ['gds.saved', slugs],
  ['gfg.artPlan', weeks],
  ['gfg.variants', rule<Record<string, number>>(record(count), eachKey(Math.max))],
  ['gfg.last', rule<{ at: number }>(shape({ slug: text, at: count }), (mine, theirs) => (theirs.at > mine.at ? theirs : mine))],
  ['gfg.streak', rule(shape({ days: count, best: count, lastDay: date, todayDay: date, todayCount: count }), joinStreaks)],
  [
    'gds.lessons',
    rule<Record<string, LessonMemory>>(
      record(shape({ step: maybe(shape({ id: text, title: text, at: count, of: count })) })),
      eachKey((mine, theirs) => ((theirs.step?.at ?? 0) > (mine.step?.at ?? 0) ? theirs : mine)),
    ),
  ],
  ['gds.handbook', rule(shape({ slug: text }), keepMine)],
  [
    'gds.path',
    rule<StudyPath>(
      shape({ name: text, url: ownAddress, lessons: list(shape({ slug: text })), following: flag }),
      (mine, theirs) => (theirs.following && !mine.following ? theirs : mine),
    ),
  ],
  [
    'gfg.customPath',
    rule<{ name: string; lessons: string[] }>(shape({ name: text, lessons: list(text) }), (mine, theirs) => ({
      name: mine.name || theirs.name,
      lessons: union(mine.lessons, theirs.lessons),
    })),
  ],
  [
    'gds.daily',
    rule<Record<string, Run>>(
      (value) => record((run) => isRun(run) && shape({ hints: maybe(list(oneOf(...FACT_ORDER))), won: oneOf(undefined, true) })(run))(value) && Object.keys(value as object).every((day) => /^\d+$/.test(day)),
      eachKey(betterRun),
    ),
  ],
  [
    'gfg.art',
    rule(
      shape({
        turn: count,
        drills: record(shape({ level: count, seen: count, right: count, last: whole })),
        questions: record(shape({ seen: count, right: count, known: flag })),
      }),
      joinArt,
    ),
  ],
  // Choices about the site. This device keeps the ones it has made. The theme is always set, so it stays out.
  ['gfg.language', rule((value) => text(value) && /^[a-z-]{2,8}$/.test(value as string), keepMine)],
  ['gfg.codeMode', rule(oneOf('code', 'plain'), keepMine)],
  ['gfg.sound', rule(flag, keepMine)],
  ['gds.lessons-view', rule(oneOf('map', 'list'), keepMine)],
]);

const ruleFor = (key: string) => (key.startsWith('gfg.build.') ? weeks : RULES.get(key));

/** The value without its damaged entries, or undefined when nothing sound is left. */
function sound(value: unknown, valid: Check) {
  if (valid(value)) return value;
  const kept = Array.isArray(value)
    ? value.filter((item) => valid([item]))
    : isObject(value) && Object.fromEntries(Object.entries(value).filter(([key, item]) => valid({ [key]: item })));
  return valid(kept) ? kept : undefined;
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

const print = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value));

/** What this browser holds, by key. */
function stored() {
  const found = Object.entries({ ...localStorage } as Record<string, string>).flatMap(([key, raw]) => {
    const value = ruleFor(key) && sound(parse(raw), ruleFor(key)!.valid);
    return value === undefined ? [] : [[key, value] as const];
  });
  return new Map(found);
}

/** The entries of a file, or undefined when it is damaged or not ours. */
function readFile(content: string) {
  const file = parse(content);
  if (!isObject(file) || file.app !== APP || !isObject(file.data)) return undefined;
  // A key without a rule comes from a newer version of the site.
  const entries = Object.entries(file.data).filter(([key]) => ruleFor(key));
  return entries.every(([key, value]) => ruleFor(key)!.valid(value)) ? new Map(entries) : undefined;
}

/** Writes all of it or nothing. Returns whether anything is new here. */
function keep(theirs: Map<string, unknown>) {
  const mine = stored();
  const changes = [...theirs].flatMap(([key, value]) => {
    const next = print(mine.has(key) ? ruleFor(key)!.join(mine.get(key), value) : value);
    return next === (mine.has(key) ? print(mine.get(key)) : null) ? [] : [[key, next] as const];
  });
  const before = changes.map(([key]) => [key, localStorage.getItem(key)] as const);
  try {
    for (const [key, value] of changes) localStorage.setItem(key, value);
    // Base.astro reloads the pages that still hold what they read before.
    if (changes.length) localStorage.setItem('gfg.loaded', String(Date.now()));
  } catch (error) {
    for (const [key, value] of before) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    throw error;
  }
  return changes.length > 0;
}

async function load(file: File, catalog: string) {
  const content = file.size > BIGGEST ? '' : await file.text();
  const theirs = readFile(content);
  if (!theirs) return content.includes(APP) ? words.file.damaged : words.file.foreign;

  // Lesson pages print what a followed path says, so its lessons come from the site and not from the file.
  const path = theirs.get('gds.path') as StudyPath | undefined;
  if (path) {
    const { lessons } = (await (await fetch(catalog)).json()) as LearnPayload;
    const known = path.lessons.flatMap(({ slug }) => lessons.find((lesson) => lesson.slug === slug) ?? []);
    if (known.length) theirs.set('gds.path', { ...path, lessons: known });
    else theirs.delete('gds.path');
  }

  const done = doneSet().size;
  if (!keep(theirs)) return words.file.same;
  emit();
  const added = doneSet().size - done;
  return added ? fill(words.file.added, { count: added }) : words.file.joined;
}

export function mountProgressFile(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('[data-progress-input]')!;
  const status = root.querySelector<HTMLElement>('[data-progress-status]')!;

  root.querySelector('[data-progress-save]')!.addEventListener('click', () => {
    try {
      const data = Object.fromEntries(stored());
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify({ app: APP, data })], { type: 'application/json' }));
      link.download = `gamedev-superpowers-${new Date().toLocaleDateString('sv')}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      status.textContent = words.file.saved;
    } catch {
      status.textContent = words.file.failed;
    }
  });

  root.querySelector('[data-progress-load]')!.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const [file] = input.files!;
    if (!file) return;
    status.textContent = await load(file, root.dataset.progressFile!).catch(() => words.file.failed);
    input.value = '';
  });
}
