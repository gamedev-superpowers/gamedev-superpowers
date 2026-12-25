export type LookScene =
  | 'fps'
  | 'easing'
  | 'filtering'
  | 'network'
  | 'hitstop'
  | 'ledge'
  | 'landing'
  | 'pointing'
  | 'bounce'
  | 'deadzone'
  | 'parallax'
  | 'culling'
  | 'dithering';
type TuneScene = 'jump' | 'throw' | 'slide';

interface Base {
  lesson: string;
  prompt: string;
  why: string;
  source: string;
}

// For comparisons and quizzes the source lists the correct choice first.
export type Puzzle = Base & { hint: string } & (
  | { kind: 'look'; scene: LookScene; variants: string[] }
  | { kind: 'estimate'; unit: string; answer: number; max: number; step: number; tolerance: number }
  | { kind: 'bug'; lines: string[]; answer: number }
  | { kind: 'order'; items: string[] }
  | { kind: 'tune'; scene: TuneScene; reference: number; referenceDistance: number; target: number; fastest: number; verb: string }
);

export type Question = (Puzzle | (Base & { kind: 'quiz'; answers: string[]; hint?: string })) & {
  name: string;
  topic?: string;
  scripts?: string;
};
export type Round = Question & { shown: string[] };

export const formats = {
  look: ['Spot', 'Compare the scenes', '👀'],
  order: ['Sort', 'Put in order', '🔢'],
  quiz: ['Pick', 'Choose an answer', '💡'],
  estimate: ['Gauge', 'Predict the number', '📏'],
  tune: ['Tune', 'Tune the speed', '🎯'],
  bug: ['Debug', 'Spot the faulty line', '🐛'],
} as const;

const LAUNCH = Date.UTC(2026, 11, 16);
const DAY = 86_400_000;
export const dayNumber = (now = Date.now()) => Math.max(1, Math.floor((now - LAUNCH) / DAY) + 1);
export const dayDate = (day: number) => new Date(LAUNCH + (day - 1) * DAY).toISOString().slice(0, 10);

function shuffle<T>(seed: number, items: T[]) {
  const out = [...items];
  for (let index = out.length - 1; index > 0; index--) {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const other = Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (index + 1));
    [out[index], out[other]] = [out[other], out[index]];
  }
  return out;
}

/** The choices of each round in the order this day shows them. The rounds themselves are chosen by tools/daily.py. */
export function showRounds(day: number, questions: Question[]): Round[] {
  // The fourth round used to be dealt before the third on even days, and the order of its choices depends on that.
  const turns = day % 2 === 0 ? [1, 2, 4, 3, 5] : [1, 2, 3, 4, 5];
  return questions.map((question, index) => {
    const options = question.kind === 'order' ? question.items : question.kind === 'look' ? question.variants :
      question.kind === 'quiz' ? question.answers : [];
    const shown = shuffle(Math.imul(day + turns[index] * 17, 2654435761), options);
    if (question.kind === 'order' && shown.every((s, i) => s === options[i])) shown.push(shown.shift()!);
    return { ...question, shown };
  });
}

type Tune = Extract<Round, { kind: 'tune' }>;
export const tuneDistance = (round: Tune, speed: number) => round.referenceDistance * (speed / round.reference) ** 2;
const TRAVEL: Record<TuneScene, number> = { jump: 4, throw: Math.SQRT2, slide: 2 };
export const tuneSeconds = (round: Tune, speed: number) => (TRAVEL[round.scene] * speed * round.referenceDistance) / round.reference ** 2;
