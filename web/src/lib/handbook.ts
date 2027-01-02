import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { parse, resolve } from 'node:path';
import sharp from 'sharp';
import { stripMarks } from './markdown';
import { chapterIcons } from './chapter-icons';
import { url } from './site';

export interface Reference {
  kind?: string;
  title: string;
  first?: boolean;
  by?: string;
  year?: number | string;
  venue?: string;
  where?: string;
  why?: string;
  url: string;
  doi?: string;
  check?: string;
  bookId?: string;
}

export type PersonDiscipline =
  | 'design'
  | 'levels'
  | 'narrative'
  | 'art'
  | 'animation'
  | 'audio'
  | 'production'
  | 'accessibility'
  | 'engines'
  | 'engineering'
  | 'rendering';

export interface PersonRecord {
  slug: string;
  name: string;
  discipline: PersonDiscipline;
  role: string;
  knownFor: string;
  bio: string;
  aliases?: string[];
  bookKeys: string[];
  sourceKeys: string[];
  caseIndices: number[];
  lessonSlugs: string[];
  totalWorks: number;
}

export type ConsoleKind = 'home' | 'handheld' | 'hybrid' | 'addon' | 'arcade' | 'computer';

export interface ConsoleSource {
  title: string;
  url: string;
  by?: string;
}

export interface ConsoleRecord {
  slug: string;
  name: string;
  alsoCalled?: string;
  maker: string;
  kind: ConsoleKind;
  /** Only for an add-on: the slug of the console it plugs into. */
  plugsInto?: string;
  /** Arcade boards and computers have none. */
  generation?: number;
  tagline: string;
  text: string;
  /** Dates are YYYY, YYYY-MM or YYYY-MM-DD, as exact as the source. */
  released: { region: string; date: string }[];
  discontinued?: string;
  price?: string;
  sold?: { millions: number; note?: string };
  specs: Partial<Record<'cpu' | 'graphics' | 'memory' | 'video' | 'display' | 'sound' | 'controls' | 'media' | 'storage', string>>;
  ramBytes?: number;
  models?: ConsoleModel[];
  lessons: string[];
  refs: ConsoleSource[];
  /** Only for the controllers that changed how games are designed. */
  controller?: { text: string; lessons: string[]; refs: ConsoleSource[] };
  games?: { game: string; year: number; text: string; source: ConsoleSource; lesson?: string; case?: string }[];
  limits?: {
    around: string[];
    memory: { at: string; holds: string }[];
    bus: string;
    tools: string;
    claims: string;
    refs: ConsoleSource[];
  };
  photo: PhotoCredit;
}

export interface PhotoCredit {
  /** What the picture shows, when that is not the machine as first sold. */
  caption?: string;
  author: string;
  license: string;
  licenseUrl?: string;
  page: string;
}

/** A regional version or a later model of a console. */
export interface ConsoleModel {
  name: string;
  year: number;
  region?: string;
  /** What the model changed for the people making its games. */
  note?: string;
  photo?: PhotoCredit & { slug: string };
}

export interface SourceLessonLink {
  slug: string;
  name: string;
  chapterId: string;
  terms?: string[];
  first?: boolean;
  where?: string;
  why?: string;
}

export interface SourceRow {
  id: string;
  key: string;
  kind?: string;
  title: string;
  url: string;
  by?: string;
  year?: string | number;
  venue?: string;
  why?: string;
  where?: string;
  doi?: string;
  check?: string;
  first?: boolean;
  personSlugs: string[];
  lessons: SourceLessonLink[];
}

export interface BookLessonLink {
  slug: string;
  name: string;
  chapterId: string;
  terms?: string[];
  where?: string;
}

export interface BookRow {
  key: string;
  title: string;
  url: string;
  by?: string;
  year?: string | number;
  publisher?: string;
  isbn?: string;
  blurb?: string;
  free?: boolean;
  personSlugs: string[];
  lessons: BookLessonLink[];
}

export interface LibraryBook {
  id: string;
  title: string;
  by?: string;
  year?: number | string;
  publisher?: string;
  isbn?: string;
  url: string;
  blurb?: string;
  cited: string[];
}

export interface FamilyRow {
  name: string;
  when: string;
  idea: string;
  cost: string;
  good: string;
  bad: string;
  src?: Reference;
}

export type Level = 'intro' | 'core' | 'deep';

export interface Lesson {
  slug: string;
  name: string;
  /** What a search engine and the browser tab show. It fits in 60 characters. */
  title: string;
  level?: Level | string;
  tagline: string;
  text: string;
  prompt: string;
  category: string;
  category_id: string;
  symptoms: string[];
  refs: Reference[];
  terms?: string[];
  /** In a translation the title stays English, as the name of the section, and `shown` is what a reader sees. */
  sections: [title: string, body: string, shown?: string][];
  /** A note for the web only where browser games differ or a library does the job. */
  engines: Record<'unity' | 'unreal' | 'godot', string> & { web?: string };
  vr?: string;
  avoid?: string;
  verify?: string;
  related?: [slug: string, name: string][];
  family?: { intro: string; rows: FamilyRow[] };
  brain?: { fact: string; caveat?: string; source: Reference };
  personSlugs?: string[];
  /** Only in a translation: its language, its question and what it says about the demo. */
  language?: string;
  question?: LessonQuestion;
  hint?: string;
}

/** A lesson in another language, as data/translations/ holds it. */
export interface LessonTranslation {
  name: string;
  title: string;
  tagline: string;
  text: string;
  /** By the English title. A section with a title of its own has it first. */
  sections: Record<string, string | [title: string, body: string]>;
  brain?: { fact: string; caveat?: string };
  family?: { intro: string; rows: Omit<FamilyRow, 'src'>[] };
  question: LessonQuestion;
  hint?: string;
}

/** `text` is what a translation had before the explanation came in points. */
export interface TranslatedPainting {
  title: string;
  year: string;
  ask: string;
  choices?: string[];
  points?: string[];
  text?: string;
  steal: string;
}

export interface CaseTranslation {
  takeaway: string;
  title?: string;
  searchTitle?: string;
  problem?: string;
  tradeoff?: string;
}

export interface CaseStoryTranslation {
  title: string;
  searchTitle?: string;
  tldr: { problem: string; trick: string; price: string; steal: string };
  facts: [label: string, value: string, detail: string][];
  steps: { title: string; text: string[]; number?: [big: string, unit: string] }[];
  tried?: string[];
  copy: string[];
  avoid: string[];
  quotes?: string[];
  sources?: Record<string, string>;
}

export interface LaunchTranslation {
  genre: string;
  title: string;
  searchTitle?: string;
  strategy: string;
  takeaway: string;
  wishlists: { total: string; when: string; events?: (string | null)[] };
  setup: [label: string, value: string | null, detail?: string][];
  tldr: { play: string; payoff: string; catch: string; steal: string };
  story: { title: string; when?: string; gain?: [big: string, unit: string]; watch?: string[]; text: string[] }[];
  channels: { name: string; did: string; brought: string }[];
  misses: string[];
  luck: string[];
  copy: string[];
  quotes?: string[];
  sources?: Record<string, string>;
}

export interface Translation {
  interface: unknown;
  lessons: Record<string, LessonTranslation>;
  cases: Record<string, string | CaseTranslation>;
  chapters: Record<string, string>;
  /** The name and the line of each path by its id, and the names of the shelves by their English name. */
  paths: Record<string, [name: string, pitch: string] | string>;
  /** The Daily: the texts of each day by game, the techniques by their English name, and the names of games. */
  daily: Record<string, { about: string; by: string; secrets: string[] }>;
  techniques: Record<string, string>;
  games: Record<string, string>;
  stages?: {
    stages?: Record<string, [name: string, pitch: string]>;
    chapterDescriptions?: Record<string, string>;
    pathDetails?: Record<string, { description: string; terms?: string[] }>;
  };
  roadmap?: { title: string; items: { title: string; text: string }[] }[];
  symptoms?: Record<string, { name: string; question: string; check: string }>;
  builds?: {
    teachers?: Record<string, { what: string; best_for: string }>;
    builds?: Record<
      string,
      {
        name: string;
        tagline: string;
        level: string;
        time: string;
        why: string;
        result: string;
        starter?: { note: string; plain: string };
        steps: { title: string; do: string; check: string; sources?: string[] }[];
        stretch?: string[];
      }
    >;
  };
  art?: {
    topics?: Record<string, string>;
    fixes?: Record<string, { name: string; steps: { title: string; text: string }[] }>;
    flaws?: { name: string; area: string; causes: { cause: string; see?: string; check: string; fix: string }[] }[];
    paintings?: Record<string, TranslatedPainting>;
    plan?: { name: string; exercise: string; time?: string; make?: string; check: string }[];
    processes?: Record<string, { name: string; text: string; time: string; steps: { title: string; text: string }[] }>;
    words?: Record<string, { term?: string; text: string; game?: string }>;
  };
  books?: Record<string, string>;
  people?: Record<string, { role: string; bio: string }>;
  consoles?: {
    shelves?: Record<string, [name: string, summary: string]>;
    items?: Record<
      string,
      {
        tagline: string;
        text: string;
        alsoCalled?: string;
        price?: string;
        discontinued?: string;
        soldNote?: string;
        photoCaption?: string;
        specs?: Partial<Record<keyof ConsoleRecord['specs'], string>>;
        models?: Record<string, string>;
        controller?: string;
        games?: string[];
        limits?: {
          around: string[];
          memory: { at: string; holds: string }[];
          bus: string;
          tools: string;
          claims: string;
        };
      }
    >;
  };
  caseStories?: Record<string, CaseStoryTranslation>;
  launches?: Record<string, LaunchTranslation>;
}

export interface CaseStudy {
  game: string;
  studio?: string;
  engine?: string;
  title: string;
  /** What a search engine shows, when the title of the talk is too long for it. */
  searchTitle?: string;
  by: string;
  year?: number;
  venue: string;
  url: string;
  problem?: string;
  takeaway: string;
  tradeoff?: string;
  concepts: string[];
  /** Slug of the console in data/consoles.json that the game shipped on, when one is certain. */
  console?: string;
  personSlugs?: string[];
  cartridge?: { cover: string; shell: string };
  story?: CaseStory;
}

/** One part of a case study, with a demo to play, a minute of a talk or a moment of a trailer to watch. */
export interface CaseStep {
  title: string;
  text: string[];
  number?: [big: string, unit: string];
  /** Slug of the lesson whose demo shows the idea. */
  lesson?: string;
  /** Slug of a lesson to link whose demo shows something else. */
  read?: string;
  watch?: [source: string, at: string];
  clip?: [trailer: number, second: number, length?: number];
}

/** How the makers of a game did one thing, from data/cases/. `[[id]]` in a step cites a source. */
export interface CaseStory {
  title: string;
  searchTitle?: string;
  tldr: { problem: string; trick: string; price: string; steal: string };
  facts: [label: string, value: string, detail: string, source: string][];
  steps: CaseStep[];
  tried?: { text: string; source: string }[];
  copy: string[];
  avoid: string[];
  quotes?: { text: string; by: string; source: string }[];
  steam?: number;
  sources: Source[];
}

/** A total that was published, on the day it was true or about then. */
export type WishlistPoint = [date: string, total: number, source: string, event?: string, about?: boolean];

/** A source of a case study, which the text cites by its id. */
export interface Source {
  id: string;
  kind: string;
  title: string;
  by: string;
  year?: number;
  url: string;
  why: string;
  first?: boolean;
}

/** One move of a campaign. `clip` is a moment of a trailer on Steam. */
export interface LaunchStep {
  title: string;
  at: string;
  when?: string;
  gain?: [big: string, unit: string];
  clip?: [trailer: number, second: number];
  watch?: { where: string; what: string; url: string }[];
  text: string[];
}

/** How a game found its players, from data/launches/. `[[id]]` in the story cites a source. */
export interface Launch {
  slug: string;
  game: string;
  studio: string;
  genre: string;
  steam: number;
  /** Empty when the game is not out. */
  released: string;
  title: string;
  searchTitle?: string;
  strategy: string;
  takeaway: string;
  wishlists: { total: string; when: string; points: WishlistPoint[] };
  /** Who made it and with what. A row without a value is not public. */
  setup: [label: string, value: string | null, detail?: string, source?: string][];
  tldr: { play: string; payoff: string; catch: string; steal: string };
  story: LaunchStep[];
  channels: { name: string; did: string; brought: string; source: string }[];
  misses: { text: string; source: string }[];
  luck: string[];
  copy: string[];
  quotes?: { text: string; by: string; source: string }[];
  lessons: string[];
  sources: Source[];
  cartridge: { cover: string; shell: string };
}

export interface LessonQuestion {
  question: string;
  answers: string[];
  why: string;
  practice?: { question: string; answers: string[]; why: string }[];
}

/** A learning path, as data/paths.json has it. */
export interface PathRecord {
  name: string;
  pitch: string;
  description: string;
  /** What else people type when they look for it. */
  terms: string[];
  /** The lesson whose demo is the picture of the path, and the part of that demo to show: left, top and width. */
  cover: string;
  frame: [left: number, top: number, width: number];
  lessons: string[];
  /** The paths to follow after this one. */
  next: string[];
}

interface Handbook {
  questions: Record<string, LessonQuestion>;
  stages: { name: string; pitch: string; ids: string[] }[];
  paths: { name: string; paths: Record<string, PathRecord> }[];
  chapters: Record<string, [title: string, summary: string]>;
  concepts: Lesson[];
  cases: CaseStudy[];
  launches: Launch[];
  library: LibraryBook[];
  sources: SourceRow[];
  books: BookRow[];
  people: PersonRecord[];
  consoles: ConsoleRecord[];
  languages?: string[];
  translations?: Record<string, Translation>;
}

const wishlisted = ({ wishlists: { total } }: Launch) =>
  parseFloat(total.replace(/[^\d.]/g, '')) * (total.includes('million') ? 1_000_000 : 1);

const data = JSON.parse(readFileSync(resolve('src/generated/handbook.json'), 'utf8')) as Handbook;

const translationCache = new Map<string, Translation>();
const availableLanguages = new Set(data.languages ?? Object.keys(data.translations ?? {}));

// Load each language's compiled JSON lazily so Astro workers only parse the languages they actually render.
export const translations: Record<string, Translation> = new Proxy({} as Record<string, Translation>, {
  get(_target, prop) {
    if (typeof prop !== 'string' || !availableLanguages.has(prop)) return undefined;
    let cached = translationCache.get(prop);
    if (!cached) {
      const file = resolve(`src/generated/translations-${prop}.json`);
      cached = existsSync(file)
        ? (JSON.parse(readFileSync(file, 'utf8')) as Translation)
        : data.translations?.[prop];
      if (cached) translationCache.set(prop, cached);
    }
    return cached;
  },
  has(_target, prop) {
    return typeof prop === 'string' && availableLanguages.has(prop);
  },
  ownKeys() {
    return [...availableLanguages];
  },
  getOwnPropertyDescriptor(_target, prop) {
    if (typeof prop === 'string' && availableLanguages.has(prop)) {
      return { enumerable: true, configurable: true, value: translations[prop] };
    }
    return undefined;
  },
});

export const lessons = data.concepts;
export const cases = data.cases;
/** The ones with the most wishlists first. */
export const launches = data.launches.sort((a, b) => wishlisted(b) - wishlisted(a));
export const questions = data.questions;
export const pathShelves = data.paths;
export const library = data.library;
export const canonicalSources = data.sources;
export const canonicalBooks = data.books;
export const peopleRecords = data.people;
export const consoles = data.consoles;

export const lessonsBySlug = new Map(lessons.map((lesson) => [lesson.slug, lesson]));

export function getLesson(slug: string): Lesson {
  const lesson = lessonsBySlug.get(slug);
  if (!lesson) throw new Error(`Unknown lesson: ${slug}`);
  return lesson;
}

export function getCase(title: string): CaseStudy {
  const study = cases.find((item) => item.title === title);
  if (!study) throw new Error(`Unknown case study: ${title}`);
  return study;
}

export const chapterTitle = (id: string) => data.chapters[id]?.[0] ?? id;
export const chapterSummary = (id: string) => data.chapters[id]?.[1] ?? '';
export const chapterIds = data.stages.flatMap((stage) => stage.ids);
export const casesFor = (slug: string) => cases.filter((study) => study.concepts.includes(slug));

export const consolesFor = (slug: string) => consoles.filter((item) => item.lessons.includes(slug));

export const getConsole = (slug: string) => consoles.find((item) => item.slug === slug)!;

/** A launch as its cartridge shows it. */
export const launchStudy = (launch: Launch): CaseStudy => ({
  game: launch.game,
  title: launch.title,
  by: launch.studio,
  venue: '',
  url: launch.sources[0].url,
  takeaway: launch.takeaway,
  concepts: launch.lessons,
  cartridge: launch.cartridge,
});

/** What the game did, or the name of the talk while nobody has told its story yet. */
export const caseTitle = (study: CaseStudy) => study.story?.title ?? study.title;

export const caseSlug = (study: CaseStudy) =>
  study.title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’‘"“”]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

interface SymptomFamily {
  slug: string;
  name: string;
  question: string;
  check: string;
  match: string[];
  skip: string[];
}

const families = JSON.parse(readFileSync(resolve('../data/symptoms.json'), 'utf8')) as SymptomFamily[];

export const symptomFamilies = families.map((family) => {
  const wanted = new RegExp(`\\b(?:${family.match.join('|')})`, 'i');
  const skipped = family.skip.map((skip) => new RegExp(skip, 'i'));
  const rows = lessons
    .map((lesson) => ({
      lesson,
      symptoms: lesson.symptoms.filter((symptom) => wanted.test(symptom) && !skipped.some((skip) => skip.test(symptom))),
    }))
    .filter(({ symptoms }) => symptoms.length > 0);
  const areas = [...new Set(rows.map(({ lesson }) => lesson.category_id))].map((id) => ({
    id,
    title: data.chapters[id][0],
    rows: rows.filter(({ lesson }) => lesson.category_id === id),
  }));
  return { ...family, areas };
});

export const stages = data.stages.map((stage) => ({
  name: stage.name,
  pitch: stage.pitch,
  chapters: stage.ids.map((id) => ({
    id,
    title: data.chapters[id][0],
    lessonCount: lessons.filter((lesson) => lesson.category_id === id).length,
  })),
}));

export const totals = {
  lessons: lessons.length,
  chapters: Object.keys(data.chapters).length,
  sources: lessons.reduce((sum, lesson) => sum + lesson.refs.length, 0),
  cases: cases.length,
};

export function firstSentences(text: string, count: number): string {
  const sentences = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)];
  return sentences.slice(0, count).map((part) => part.segment).join('').trim();
}

const SNIPPET_LENGTH = 160;

/** The description a search engine shows under the title: as many sentences as fit, and part of the next one if they are few. */
export function searchDescription(text: string, language = 'en'): string {
  const wide = /^(zh|ja)/.test(language);
  const limit = wide ? SNIPPET_LENGTH / 2 : SNIPPET_LENGTH;
  const sentences = [...new Intl.Segmenter(language, { granularity: 'sentence' }).segment(stripMarks(text).replace(/\s+/g, ' '))].map(({ segment }) => segment.trim());
  let shown = '';
  for (const sentence of sentences) {
    const longer = `${shown}${wide ? '' : ' '}${sentence}`.trim();
    if (longer.length <= limit) {
      shown = longer;
      continue;
    }
    if (shown.length >= limit * 0.7) return shown;
    const cut = longer.slice(0, limit);
    return `${wide ? cut : cut.replace(/[\s,;:.]*\s\S*$/, '')}…`;
  }
  return shown;
}

const demoDirectory = resolve('public/handbook/demos');

// Pages outside the handbook load only the scripts a demo needs, not the whole handbook,
// so each demo carries its own list: paths under handbook/ without .js, in load order.
// core.js and world.js always load first. A demo file needs another file when it uses
// one of the shared pieces below, or when it names the file in a header line such as
// "// needs: light" (for example to reuse a demo that file defines).
const sharedPieces: [RegExp, string[]][] = [
  [/\b(GL|Diorama)\b/, ['vendor/three.min', 'demos/gl', 'demos/diorama']],
  [/\bFX\b/, ['demos/post']],
];
const demoSources = new Map(
  readdirSync(demoDirectory)
    .sort()
    .map((file) => [parse(file).name, readFileSync(resolve(demoDirectory, file), 'utf8')]),
);

function scriptsFor(name: string): string[] {
  const source = demoSources.get(name);
  if (source === undefined) throw new Error(`Unknown demo file: ${name}.js`);
  const shared = sharedPieces.flatMap(([pattern, paths]) => (pattern.test(source) ? paths : []));
  const named = source.match(/^\/\/ needs: (.+)$/m)?.[1].split(/[\s,]+/).filter(Boolean) ?? [];
  // A file that is itself a shared piece keeps its place in the shared order.
  return [...new Set([...shared, ...named.flatMap(scriptsFor), `demos/${name}`])];
}

const demoScripts = new Map(
  [...demoSources].flatMap(([name, source]) => {
    const scripts = scriptsFor(name).join(' ');
    return [...source.matchAll(/(?:define|timeline|sceneView)\('([a-z0-9-]+)'/g)].map(([, slug]) => [slug, scripts] as const);
  }),
);

const posters = new Set(readdirSync(resolve('public/posters')));

/** The talk among the sources of a lesson that plays on the page, from the minute the lesson cites. */
export function lessonTalk({ refs }: Lesson) {
  const talks = refs.flatMap((ref) => {
    const video = ref.url.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/)([\w-]{11})/)?.[1];
    if (!video) return [];
    const at = ref.where?.match(/\b(?:\d+:)?\d+:\d\d\b/)?.[0];
    const start = at?.split(':').reduce((total, part) => total * 60 + Number(part), 0) ?? Number(ref.url.match(/[?&]t=(\d+)/)?.[1] ?? 0);
    return [{ video, start, at, title: ref.title, by: ref.by }];
  });
  return talks.find(({ start }) => start) ?? talks[0];
}

/** The still picture of a demo, or undefined when tools/posters.py has not made one yet. */
export const posterUrl = (slug: string) => (posters.has(`${slug}.webp`) ? url(`posters/${slug}.webp`) : undefined);

const stills = new Set(readdirSync(resolve('public/stills')));
/** A bigger picture of the scene alone. A demo that is a diagram has none. */
export const stillUrl = (slug: string) => (stills.has(`${slug}.webp`) ? url(`stills/${slug}.webp`) : undefined);

/** The same picture as a file, for the build. */
export const posterFile = (slug: string) => (posters.has(`${slug}.webp`) ? resolve(`public/posters/${slug}.webp`) : undefined);

/** Its width and height as a CSS ratio, so that the page can keep the place of the demo free. */
export async function posterShape(slug: string) {
  const { width, height } = await sharp(posterFile(slug)).metadata();
  return `${width} / ${height}`;
}

export const findDemoScripts = (slug: string) => demoScripts.get(slug);

// What a demo says about itself: `hint` is for somebody who uses it, `watch` for somebody who only looks.
const demoTexts = new Map(
  [...demoSources.values()].flatMap((source) =>
    source.split(/(?=\b(?:define|timeline|sceneView)\('[a-z0-9-]+')/).flatMap((definition) => {
      const slug = definition.match(/^\w+\('([a-z0-9-]+)'/)?.[1];
      const quoted = "'((?:[^'\\\\]|\\\\.)+)'";
      const find = (pattern: string) => definition.match(new RegExp(pattern, 'm'))?.[1].replace(/\\(.)/g, '$1');
      const text = (field: string) => find(`\\b${field}: ?${quoted}`);
      // A demo made by a helper gives its hint as an argument, on a line of its own.
      const argument = find(`^ +${quoted},(?: \\(|$)`);
      // Some demos change their hint with the settings, so it stays with the settings.
      const changes = /\bhelp(?:\(p\) {|: \(p\))/i.test(definition);
      return slug ? [[slug, { hint: changes ? undefined : text('hint') ?? argument, watch: text('watch') }] as const] : [];
    }),
  ),
);

export const demoText = (slug: string): { hint?: string; watch?: string } => demoTexts.get(slug) ?? {};

export function getDemoScripts(slug: string): string {
  const scripts = demoScripts.get(slug);
  if (!scripts) throw new Error(`No demo for lesson: ${slug}`);
  return scripts;
}

export const lessonSection = (lesson: Lesson, title: string) => lesson.sections.find(([name]) => name === title)?.[1] ?? '';

const deepLessonsDirectory = resolve('../data/lessons');
export const deepDiveSlugs = new Set(
  existsSync(deepLessonsDirectory)
    ? readdirSync(deepLessonsDirectory)
        .filter((file) => file.endsWith('.md'))
        .map((file) => parse(file).name)
    : [],
);

export const isDeepDive = (slug: string) => deepDiveSlugs.has(slug);

export const relatedLessons = (lesson: Lesson) =>
  (lesson.related ?? [])
    .map(([slug]) => lessonsBySlug.get(slug))
    .filter((item): item is Lesson => Boolean(item));

// The text the "Copy for your agent" button copies. The page adds the demo settings the
// reader changed, if any, when they copy it.
export function agentBrief(lesson: Lesson): string {
  const source = lesson.refs.find((ref) => ref.first) ?? lesson.refs[0];
  const pitfalls = (lessonSection(lesson, 'Common mistakes') || lessonSection(lesson, 'Common myths')).replace(/\s+/g, ' ');
  return [
    `Implement: ${lesson.name} (${lesson.tagline})`,
    `Spec: ${lesson.prompt}`,
    `Unity: ${lesson.engines.unity}`,
    `Unreal: ${lesson.engines.unreal}`,
    `Godot: ${lesson.engines.godot}`,
    lesson.engines.web && `Web: ${lesson.engines.web}`,
    lesson.vr && `If the game targets VR: ${lesson.vr}`,
    pitfalls && `Pitfalls: ${pitfalls}`,
    lesson.avoid && `Before building it, check it fits: ${lesson.avoid}`,
    lesson.symptoms.length
      ? `Done when these symptoms are gone: ${lesson.symptoms.join('; ')}.`
      : 'Done when the demo behaves as described in the spec.',
    lesson.verify && `Check it worked: ${lesson.verify}`,
    source && `Reference: ${source.title} (${[source.by, source.year].filter(Boolean).join(', ')}) ${source.url}`,
  ]
    .filter(Boolean)
    .map((line) => stripMarks(String(line)))
    .join('\n');
}

// ---- Course structure ---------------------------------------------------------------
// Everything below is computed from data/: never hardcode lesson or chapter counts.

export const LEVELS: Record<Level, { label: string; rank: number; reader: string }> = {
  intro: { label: 'Intro', rank: 1, reader: 'What you see and feel, one idea, one demo' },
  core: { label: 'Core', rank: 2, reader: 'The standard technique, its cost and common mistakes' },
  deep: { label: 'Deep', rank: 3, reader: 'Internals, hardware numbers, papers and full code' },
};

/** The lesson's level, or undefined when the data has none (or an unknown value). */
export const lessonLevel = (lesson: Lesson): Level | undefined =>
  lesson.level && lesson.level in LEVELS ? (lesson.level as Level) : undefined;

/** Chapters in course order that have at least one lesson, each with its lessons in order. */
export const courseChapters = chapterIds
  .map((id, index) => ({
    id,
    number: index + 1,
    title: chapterTitle(id),
    summary: chapterSummary(id),
    stage: data.stages.findIndex(({ ids }) => ids.includes(id)) + 1,
    stageName: data.stages.find(({ ids }) => ids.includes(id))?.name ?? '',
    lessons: lessons.filter((lesson) => lesson.category_id === id),
  }))
  .filter((chapter) => chapter.lessons.length > 0)
  .map((chapter, index) => ({ ...chapter, number: index + 1 }));

/** Lessons in course order (chapter by chapter), for "next lesson" across chapter ends. */
export const courseOrder = courseChapters.flatMap((chapter) => chapter.lessons);

export function chapterOf(lesson: Lesson) {
  return courseChapters.find((chapter) => chapter.id === lesson.category_id);
}

export function courseNeighbours(lesson: Lesson, order = courseOrder) {
  const index = order.indexOf(lesson);
  return { previous: order[index - 1], next: order[index + 1], index, total: order.length };
}

/** Stage number to a theme index 1..6, wrapping if more stages are added. */
export const stageTone = (stage: number) => String(((Math.max(stage, 1) - 1) % 6) + 1);

/** Pixel-art world theme for each stage. */
export const STAGE_THEMES = ['night', 'dusk', 'snow', 'cavern', 'lab', 'space'] as const;

/** Every pixel-art world, in an order where neighbours differ. */
const PLACES = ['dusk', 'castle', 'dawn', 'desert', 'night', 'city', 'snow', 'lab', 'space', 'cavern'] as const;

/** The world that a chapter or a path is drawn as on the map of lessons, by its place in the list. */
export const placeFor = (index: number) => PLACES[index % PLACES.length];

/** Pixel-art 9x8 icon rows for a chapter. */
export function chapterIconRows(chapterId: string): string[] {
  const rows = chapterIcons[chapterId];
  if (!rows) throw new Error(`No icon for the chapter ${chapterId} in chapter-icons.ts`);
  return rows;
}

export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 220));

const deepMarkdownCache = new Map<string, string>();
function deepMarkdown(slug: string) {
  if (!deepMarkdownCache.has(slug)) {
    const path = resolve('../data/lessons', `${slug}.md`);
    // A reader sees the code or its plain-language side, not both.
    deepMarkdownCache.set(slug, existsSync(path) ? readFileSync(path, 'utf8').replace(/^```plain\s.*?^```/gms, '') : '');
  }
  return deepMarkdownCache.get(slug)!;
}

/** Words a reader meets in the lesson, including its deep-dive article when it has one. */
export function lessonWords(lesson: Lesson, deepDiveMarkdown = deepMarkdown(lesson.slug)) {
  const body = [lesson.text, ...lesson.sections.map(([, text]) => text), deepDiveMarkdown].join(' ');
  return body.split(/\s+/).filter(Boolean).length;
}

/** Time a lesson takes: reading, plus a couple of minutes with the demo and one for the check question. */
export function lessonMinutes(lesson: Lesson) {
  const words = lesson.language ? lessonWords(getLesson(lesson.slug), '') : lessonWords(lesson);
  return readingMinutes(words) + (findDemoScripts(lesson.slug) ? 2 : 0) + (questions[lesson.slug] ? 1 : 0);
}
