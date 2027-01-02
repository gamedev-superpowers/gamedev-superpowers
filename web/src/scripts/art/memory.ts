// What the visitor has practiced, kept in this browser only. Keys match progress-file.ts.
import type { Drill } from './types';

const ART_KEY = 'gfg.art';
const PLAN_KEY = 'gfg.artPlan';
const STEPS_KEY = 'gfg.artSteps';
export const TOP_LEVEL = 10;

interface DrillRecord {
  /** 1 shows an obvious flaw, 10 a subtle one. */
  level: number;
  seen: number;
  right: number;
  last: number;
  /** 1 after a miss, and smaller with every right answer since. Missing in what older visits saved. */
  weak?: number;
}

interface QuestionRecord {
  seen: number;
  right: number;
  known: boolean;
}

interface Memory {
  turn: number;
  drills: Record<string, DrillRecord>;
  questions: Record<string, QuestionRecord>;
}

const empty = (): Memory => ({ turn: 0, drills: {}, questions: {} });

function readArt(): Memory {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(ART_KEY) ?? '{}') };
  } catch {
    return empty();
  }
}

let memory = readArt();

function saveArt() {
  try {
    localStorage.setItem(ART_KEY, JSON.stringify(memory));
  } catch {
    // Storage blocked: the levels last until the page closes.
  }
}

const fresh = (): DrillRecord => ({ level: 2, seen: 0, right: 0, last: -40 });
export const drillRecord = (id: string) => memory.drills[id] ?? fresh();
export const hasSeenDrill = (id: string) => Boolean(memory.drills[id]);

/** How big the flaw is at a level: 1 is obvious, 0.22 is subtle. */
export const flawSize = (level: number) => 1 - 0.78 * Math.min(1, Math.max(0, (level - 1) / (TOP_LEVEL - 1)));

/** The level at which a pair starts: a little easier than what the person manages on the rest of its topic. */
function firstLevel(siblings: Drill[]) {
  const levels = siblings.flatMap(({ id }) => (hasSeenDrill(id) ? [memory.drills[id].level] : []));
  return levels.length ? Math.min(7, Math.max(2, Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) - 1)) : 2;
}

export const drillLevel = ({ id }: Drill, siblings: Drill[]) => memory.drills[id]?.level ?? firstLevel(siblings);

/** Takes the answer into the level of the pair and returns the new one. `shown` is the level the person saw. */
export function recordPair({ id }: Drill, shown: number, { right, named }: { right: boolean; named: boolean }, top = TOP_LEVEL): number {
  const record = drillRecord(id);
  // The first levels go by two at a time, so that somebody with a trained eye gets to the hard ones soon.
  const step = !right ? -2 : !named ? 0 : shown < 5 ? 2 : 1;
  const level = Math.min(top, Math.max(1, shown + step));
  memory.drills[id] = {
    // A phone that cannot show the hardest levels does not take away what was reached on a large screen.
    level: right && record.level > top ? record.level : level,
    seen: record.seen + 1,
    right: record.right + Number(right),
    last: memory.turn++,
    weak: !right ? 1 : !named ? 0.6 : (record.weak ?? 0) * 0.35,
  };
  saveArt();
  return level;
}

/** What the person missed lately comes first, then what is easy or long unseen, with some luck so that a round is never the same. */
export function nextDrill(pool: Drill[], recent: string[]): Drill {
  const skip = new Set(recent.slice(-Math.min(5, pool.length - 1)));
  const weight = (drill: Drill) => {
    const { seen, right, level, last, weak = seen ? 1 - right / seen : 0.5 } = drillRecord(drill.id);
    return (0.4 + weak * 1.8 + (11 - level) * 0.06 + Math.min(1.2, (memory.turn - last) / 40)) * (0.55 + Math.random());
  };
  return pool
    .filter(({ id }) => !skip.has(id))
    .map((drill) => ({ drill, weight: weight(drill) }))
    .reduce((best, item) => (item.weight > best.weight ? item : best)).drill;
}

/** Progress percentage (0..100) for a topic's underline bar. */
export function topicProgress(pool: Drill[]): number {
  const seen = pool.filter(({ id }) => hasSeenDrill(id));
  if (!seen.length || !pool.length) return 0;
  return (seen.reduce((sum, { id }) => sum + drillRecord(id).level, 0) / pool.length) * 10;
}

/** Completed week numbers (1..12) from gfg.artPlan. */
export function readPlanWeeks(): number[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAN_KEY) ?? '[]');
    if (Array.isArray(saved)) return saved.filter((week) => Number.isInteger(week));
  } catch {
    // Storage blocked.
  }
  return [];
}

export function savePlanWeeks(weeks: number[]) {
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify(weeks));
  } catch {
    // Storage blocked.
  }
}

/** Checked step indices per process id, kept in this browser. */
export function readStepTicks(): Record<string, number[]> {
  try {
    const saved = JSON.parse(localStorage.getItem(STEPS_KEY) ?? '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved as Record<string, number[]>;
  } catch {
    // Storage blocked.
  }
  return {};
}

export function saveStepTicks(ticks: Record<string, number[]>) {
  try {
    localStorage.setItem(STEPS_KEY, JSON.stringify(ticks));
  } catch {
    // Storage blocked.
  }
}
