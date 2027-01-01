// Unified learner progress on this device: read lessons, mastered quiz checks,
// spaced review queue, XP, engineer rank, daily quest progress and streaks.
// Everything is wrapped so the site works cleanly without localStorage.
// A new key also needs a rule in progress-file.ts, or it stays behind when somebody changes devices.

import { fill, words } from './words';

const DONE = 'gfg.done';
const PASSED = 'gfg.passed';
const REVIEW = 'gfg.review';
const BONUS = 'gfg.bonus';
const VARIANTS = 'gfg.variants';
const LAST = 'gfg.last';
const STREAK = 'gfg.streak';
const SOUND = 'gfg.sound';
const LESSONS = 'gds.lessons';
const PATH = 'gds.path';
const HANDBOOK = 'gds.handbook';
const SAVED = 'gds.saved';
const LESSONS_VIEW = 'gds.lessons-view';
const CHANGE = 'gfg:progress';

export const XP_READ = 10;
export const XP_MASTERED = 25;
export const XP_BONUS = 10;
export const DAILY_GOAL = 3;

export interface RankInfo {
  level: number;
  title: string;
  xp: number;
  floor: number;
  next: number | null;
  progress: number;
  span: number;
}

export interface StreakState {
  days: number;
  best: number;
  lastDay: string;
  todayDay: string;
  todayCount: number;
  goal: number;
}

export interface ProgressSnapshot {
  done: Set<string>;
  readOnly: Set<string>;
  passed: Set<string>;
  review: Set<string>;
  bonus: Set<string>;
  xp: number;
  rank: RankInfo;
  streak: StreakState;
}

export type LessonStatus = 'mastered' | 'review' | 'read' | 'todo';

const RANKS = [0, 75, 200, 400, 700, 1100, 1650, 2400, 3400, 4800].map((min, index) => ({ min, title: words.progress.ranks[index] }));

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: progress is not remembered */
  }
}

function removeKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

const readSet = (key: string): Set<string> => {
  const value = read<unknown>(key, []);
  return new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
};

export function emit() {
  dispatchEvent(new CustomEvent(CHANGE));
}

function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDateKey(d);
}

export function passedSet(): Set<string> {
  return readSet(PASSED);
}

export function reviewSet(): Set<string> {
  return readSet(REVIEW);
}

export function bonusSet(): Set<string> {
  return readSet(BONUS);
}

export function doneSet(): Set<string> {
  return new Set([...readSet(DONE), ...readSet(PASSED)]);
}

export const isDone = (slug: string) => doneSet().has(slug);
export const isMastered = (slug: string) => passedSet().has(slug);
export const isReviewDue = (slug: string) => reviewSet().has(slug);

export function lessonStatus(slug: string): LessonStatus {
  if (isReviewDue(slug)) return 'review';
  if (isMastered(slug)) return 'mastered';
  if (isDone(slug)) return 'read';
  return 'todo';
}

export function rankFor(xp: number): RankInfo {
  let idx = 0;
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (xp >= RANKS[i].min) {
      idx = i;
      break;
    }
  }
  const current = RANKS[idx];
  const next = RANKS[idx + 1]?.min ?? null;
  const span = next === null ? 1 : Math.max(1, next - current.min);
  const progress = next === null ? 1 : Math.min(span, Math.max(0, xp - current.min));
  return {
    level: idx + 1,
    title: current.title,
    xp,
    floor: current.min,
    next,
    progress,
    span,
  };
}

export function getStreak(): StreakState {
  const today = localDateKey();
  const yesterday = yesterdayKey();
  const raw = read<Partial<StreakState>>(STREAK, {});
  const lastDay = typeof raw.lastDay === 'string' ? raw.lastDay : '';
  const todayDay = typeof raw.todayDay === 'string' ? raw.todayDay : '';
  const rawDays = typeof raw.days === 'number' && raw.days > 0 ? raw.days : 0;
  const best = typeof raw.best === 'number' && raw.best > 0 ? raw.best : rawDays;
  const active = lastDay === today || lastDay === yesterday;
  return {
    days: active ? rawDays : 0,
    best,
    lastDay,
    todayDay: today,
    todayCount: todayDay === today && typeof raw.todayCount === 'number' ? raw.todayCount : 0,
    goal: DAILY_GOAL,
  };
}

function recordDailyActivity() {
  const today = localDateKey();
  const yesterday = yesterdayKey();
  const current = getStreak();
  const todayCount = current.todayCount + 1;
  let days = current.days;
  if (current.lastDay !== today) {
    days = current.lastDay === yesterday ? current.days + 1 : 1;
  }
  const best = Math.max(current.best, days);
  write(STREAK, {
    days,
    best,
    lastDay: today,
    todayDay: today,
    todayCount,
    goal: DAILY_GOAL,
  });
}

export function snapshot(): ProgressSnapshot {
  const passed = passedSet();
  const marked = readSet(DONE);
  const review = reviewSet();
  const bonus = bonusSet();
  const done = new Set([...marked, ...passed]);
  const readOnly = new Set([...marked].filter((slug) => !passed.has(slug)));
  const xp = passed.size * XP_MASTERED + readOnly.size * XP_READ + bonus.size * XP_BONUS;
  return {
    done,
    readOnly,
    passed,
    review,
    bonus,
    xp,
    rank: rankFor(xp),
    streak: getStreak(),
  };
}

export function setDone(slug: string, done: boolean) {
  const marked = readSet(DONE);
  const passed = passedSet();
  const wasDone = marked.has(slug) || passed.has(slug);
  if (done) {
    marked.add(slug);
    if (!wasDone) recordDailyActivity();
  } else {
    marked.delete(slug);
    if (passed.delete(slug)) write(PASSED, [...passed]);
  }
  write(DONE, [...marked]);
  emit();
}

export function recordCheckResult(slug: string, correct: boolean, isPracticeVariant = false): {
  xpEarned: number;
  leveledUp: boolean;
  newlyMastered: boolean;
} {
  const before = snapshot();
  const passed = passedSet();
  const marked = readSet(DONE);
  const review = reviewSet();
  const bonus = bonusSet();
  let xpEarned = 0;
  let newlyMastered = false;

  if (correct) {
    const alreadyMastered = passed.has(slug);
    const alreadyRead = marked.has(slug);
    if (!alreadyMastered) {
      passed.add(slug);
      marked.add(slug);
      newlyMastered = true;
      xpEarned = alreadyRead ? XP_MASTERED - XP_READ : XP_MASTERED;
      recordDailyActivity();
    } else if (isPracticeVariant && !bonus.has(slug)) {
      bonus.add(slug);
      xpEarned = XP_BONUS;
      write(BONUS, [...bonus]);
    }
    review.delete(slug);
    write(PASSED, [...passed]);
    write(DONE, [...marked]);
    write(REVIEW, [...review]);
  } else {
    review.add(slug);
    write(REVIEW, [...review]);
  }

  const after = snapshot();
  emit();
  return {
    xpEarned,
    leveledUp: after.rank.level > before.rank.level,
    newlyMastered,
  };
}

export function getVariantIndex(slug: string): number {
  const variants = read<Record<string, number>>(VARIANTS, {});
  return typeof variants[slug] === 'number' ? variants[slug] : 0;
}

export function setVariantIndex(slug: string, index: number) {
  const variants = read<Record<string, number>>(VARIANTS, {});
  variants[slug] = index;
  write(VARIANTS, variants);
}

export function setLast(slug: string) {
  write(LAST, { slug, at: Date.now() });
}

export function last(): string | undefined {
  const value = read<{ slug?: unknown }>(LAST, {});
  return typeof value?.slug === 'string' ? value.slug : undefined;
}

/** The page of the handbook read last. It has its own place, apart from lessons and study paths. */
export function handbookPlace(): string | undefined {
  return read<{ slug?: string }>(HANDBOOK, {}).slug;
}

export function rememberHandbookPlace(slug: string) {
  write(HANDBOOK, { slug });
}

/** The lessons that somebody put aside to read later. */
export const savedLessons = () => readSet(SAVED);

export function saveLesson(slug: string, saved: boolean) {
  const all = savedLessons();
  if (saved) all.add(slug);
  else all.delete(slug);
  write(SAVED, [...all]);
}

export interface LessonMemory {
  /** Where the visitor stopped: the step, its place in the lesson and the number of steps. */
  step?: { id: string; title: string; at: number; of: number };
}

export function lessonMemory(slug: string): LessonMemory {
  return read<Record<string, LessonMemory>>(LESSONS, {})[slug] ?? {};
}

export function rememberLesson(slug: string, patch: LessonMemory) {
  const all = read<Record<string, LessonMemory>>(LESSONS, {});
  all[slug] = { ...all[slug], ...patch };
  write(LESSONS, all);
}

export interface PathLesson {
  slug: string;
  name: string;
  taglineHtml: string;
  minutes: number;
  demoScripts?: string;
}

export interface StudyPath {
  name: string;
  url: string;
  lessons: PathLesson[];
  /** Whether "next" on a lesson page follows this path or the order of the course. */
  following: boolean;
}

export function studyPath(): StudyPath | undefined {
  const path = read<Partial<StudyPath>>(PATH, {});
  return path.name && path.lessons?.length ? (path as StudyPath) : undefined;
}

export function followPath(path: Omit<StudyPath, 'following'>) {
  write(PATH, { ...path, following: true });
}

export function leavePath() {
  const path = studyPath();
  if (path) write(PATH, { ...path, following: false });
}

export function lessonsView(): 'map' | 'list' {
  try {
    return localStorage.getItem(LESSONS_VIEW) === 'list' ? 'list' : 'map';
  } catch {
    return 'map';
  }
}

export function rememberLessonsView(view: 'map' | 'list') {
  try {
    localStorage.setItem(LESSONS_VIEW, view);
  } catch {
    /* storage unavailable */
  }
}

export function resetAllProgress() {
  for (const key of [DONE, PASSED, REVIEW, BONUS, VARIANTS, LAST, STREAK, LESSONS, PATH, HANDBOOK, SAVED]) removeKey(key);
  emit();
}

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND) === 'true';
  } catch {
    return false;
  }
}

export function setSoundEnabled(enabled: boolean) {
  try {
    localStorage.setItem(SOUND, String(enabled));
  } catch {
    /* storage unavailable */
  }
}

let sharedAudio: AudioContext | undefined;

export function playChime(kind: 'pass' | 'miss' | 'levelup') {
  if (!isSoundEnabled()) return;
  try {
    sharedAudio ??= new AudioContext();
    if (sharedAudio.state === 'suspended') void sharedAudio.resume();
    const notes = kind === 'levelup' ? [523.25, 659.25, 783.99, 1046.5] : kind === 'pass' ? [440, 659.25, 880] : [293.66, 220];
    for (const [index, freq] of notes.entries()) {
      const osc = sharedAudio.createOscillator();
      const gain = sharedAudio.createGain();
      const start = sharedAudio.currentTime + index * 0.065;
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
      osc.connect(gain).connect(sharedAudio.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    }
  } catch {
    /* Web Audio unavailable */
  }
}

export function onProgress(callback: () => void) {
  addEventListener(CHANGE, callback);
  addEventListener('storage', (event) => {
    if (event.key && [DONE, PASSED, REVIEW, BONUS, STREAK].includes(event.key)) callback();
  });
}

export const streakText = (days: number) => (days === 1 ? words.progress.day : fill(words.progress.days, { count: days }));

/**
 * Paints unified progress into server-rendered markup:
 *  - [data-lesson-slug] gets data-done, data-mastered, and data-review;
 *  - <progress data-progress-of="slug …"> gets its value and max;
 *  - [data-progress-count="slug …"] gets "n of m done" / "Complete" text;
 *  - HUD placeholders [data-xp-total], [data-rank-title], [data-rank-level],
 *    [data-streak-days], [data-daily-count], [data-review-count] stay synced.
 */
export function paintProgress(root: ParentNode = document) {
  const snap = snapshot();
  root.querySelectorAll<HTMLElement>('[data-lesson-slug]').forEach((item) => {
    const slug = item.dataset.lessonSlug!;
    item.toggleAttribute('data-done', snap.done.has(slug));
    item.toggleAttribute('data-mastered', snap.passed.has(slug));
    item.toggleAttribute('data-review', snap.review.has(slug));
  });
  root.querySelectorAll<HTMLProgressElement>('progress[data-progress-of]').forEach((meter) => {
    const slugs = meter.dataset.progressOf!.split(' ').filter(Boolean);
    meter.max = slugs.length || 1;
    meter.value = slugs.filter((slug) => snap.done.has(slug)).length;
  });
  root.querySelectorAll<HTMLElement>('[data-progress-count]').forEach((label) => {
    const slugs = label.dataset.progressCount!.split(' ').filter(Boolean);
    const count = slugs.filter((slug) => snap.done.has(slug)).length;
    label.textContent = count === slugs.length && count > 0 ? words.progress.complete : fill(words.progress.count, { done: count, all: slugs.length });
    label.toggleAttribute('data-complete', count === slugs.length && count > 0);
    label.toggleAttribute('data-started', count > 0);
  });
  root.querySelectorAll<HTMLElement>('[data-xp-total]').forEach((el) => {
    el.textContent = `${snap.xp.toLocaleString()} XP`;
  });
  root.querySelectorAll<HTMLElement>('[data-rank-title]').forEach((el) => {
    el.textContent = snap.rank.title;
  });
  root.querySelectorAll<HTMLElement>('[data-rank-level]').forEach((el) => {
    el.textContent = `Lv. ${snap.rank.level}`;
  });
  root.querySelectorAll<HTMLElement>('[data-streak-days]').forEach((el) => {
    el.textContent = streakText(snap.streak.days);
  });
  root.querySelectorAll<HTMLElement>('[data-daily-count]').forEach((el) => {
    el.textContent = `${Math.min(snap.streak.todayCount, snap.streak.goal)}/${snap.streak.goal}`;
  });
  root.querySelectorAll<HTMLElement>('[data-review-count]').forEach((el) => {
    el.textContent = String(snap.review.size);
  });
  return snap.done;
}
