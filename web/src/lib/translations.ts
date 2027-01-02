// The site in other languages: which there are, their words, and which pages each one has.
// The text comes from data/translations/. tools/translations.py checks it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import english from '../../../data/translations/en/interface.json';
import roadmapEnglish from '../../../data/roadmap.json';
import { builds, teachers, type Build, type Teacher } from './builds';
import { shelves as englishConsoleShelves } from './consoles';
import {
  caseSlug,
  cases,
  casesFor,
  chapterSummary,
  chapterTitle,
  consoles,
  courseChapters,
  courseOrder,
  demoText,
  launches,
  library,
  questions,
  stages,
  symptomFamilies,
  translations,
  type CaseStudy,
  type ConsoleRecord,
  type Launch,
  type Lesson,
  type LessonTranslation,
  type TranslatedPainting,
} from './handbook';
import { READY_PATHS } from './paths';
import { peopleProfiles, type PersonProfile } from './people';
import { handbookPageUrl, lessonPageUrl, url } from './site';

export type Words = typeof english;

const ALL_LANGUAGES = [
  { id: 'en', tag: 'en', name: 'English', open: 'en_US' },
  { id: 'zh', tag: 'zh-Hans', name: '简体中文', open: 'zh_CN' },
  { id: 'pt-br', tag: 'pt-BR', name: 'Português (Brasil)', open: 'pt_BR' },
  { id: 'ja', tag: 'ja', name: '日本語', open: 'ja_JP' },
];
export const languages = ALL_LANGUAGES.filter(({ id }) => id === 'en' || translations[id]);
export const otherLanguages = languages.slice(1);

export const words = (language = 'en') => (translations[language]?.interface as Words | undefined) ?? english;

/** The address of a page without its language, as in "lessons/easing/". */
function splitPath(pathname: string) {
  const path = pathname.slice(url().length);
  const language = otherLanguages.find(({ id }) => path === id || path.startsWith(`${id}/`))?.id;
  return { language: language ?? 'en', path: language ? path.slice(language.length + 1) : path };
}

/** The language of a page, and the words for it. */
export function pageLanguage(pathname: string) {
  const { language, path } = splitPath(pathname);
  const { tag, open } = languages.find(({ id }) => id === language)!;
  return { language, path, tag, open, t: words(language).page };
}

export const langUrl = (language: string, path = '') => url(language === 'en' ? path : `${language}/${path}`);

function translate(lesson: Lesson, text: LessonTranslation, language: string): Lesson {
  const { brain, family, sections, ...rest } = text;
  return {
    ...lesson,
    ...rest,
    language,
    sections: lesson.sections.flatMap(([title]): Lesson['sections'] => {
      const own = sections[title];
      return !own ? [] : typeof own === 'string' ? [[title, own]] : [[title, own[1], own[0]]];
    }),
    brain: brain && lesson.brain && { ...brain, source: lesson.brain.source },
    family: family && lesson.family && { intro: family.intro, rows: family.rows.map((row, index) => ({ ...row, src: lesson.family!.rows[index].src })) },
  };
}

const lessonsByLanguage = new Map<string, Lesson[]>();
const lessonMapByLanguage = new Map<string, Map<string, Lesson>>();

/** The lessons that exist in a language, in course order. */
export function lessonsIn(language: string): Lesson[] {
  let list = lessonsByLanguage.get(language);
  if (!list) {
    const texts = translations[language]?.lessons;
    list = language === 'en' || !texts
      ? courseOrder
      : courseOrder.filter(({ slug }) => texts[slug]).map((lesson) => translate(lesson, texts[lesson.slug], language));
    lessonsByLanguage.set(language, list);
    lessonMapByLanguage.set(language, new Map(list.map((l) => [l.slug, l])));
  }
  return list;
}

export function lessonIn(language: string, slug: string): Lesson | undefined {
  lessonsIn(language);
  return lessonMapByLanguage.get(language)!.get(slug);
}

/** Translated lesson when available, else the English lesson. */
export const lessonOrFallback = (language: string, slug: string): Lesson =>
  lessonIn(language, slug) ?? lessonIn('en', slug)!;

export const chapterTitleIn = (language: string, id: string) => translations[language]?.chapters[id] ?? chapterTitle(id);
export const chapterSummaryIn = (language: string, id: string) =>
  translations[language]?.stages?.chapterDescriptions?.[id] ?? chapterSummary(id);
export const stageIn = (language: string, name: string, pitch: string) => {
  const own = translations[language]?.stages?.stages?.[name];
  return own ? { name: own[0], pitch: own[1] } : { name, pitch };
};
export const questionOf = (lesson: Lesson) => lesson.question ?? questions[lesson.slug];
export const hintOf = (lesson: Lesson) => (lesson.language ? lesson.hint : demoText(lesson.slug).hint);

export function caseIn(language: string, study: CaseStudy): CaseStudy {
  if (language === 'en') return study;
  const tr = translations[language];
  const entry = tr?.cases?.[study.title];
  const meta = typeof entry === 'string' ? { takeaway: entry } : entry;
  const slug = caseSlug(study);
  const storyTr = study.story ? tr?.caseStories?.[slug] : undefined;
  const story =
    study.story && storyTr
      ? {
          ...study.story,
          title: storyTr.title,
          searchTitle: storyTr.searchTitle ?? study.story.searchTitle,
          tldr: storyTr.tldr,
          facts: study.story.facts.map((row, i): [string, string, string, string] =>
            storyTr.facts[i] ? [storyTr.facts[i][0], storyTr.facts[i][1], storyTr.facts[i][2], row[3]] : row,
          ),
          steps: study.story.steps.map((step, i) =>
            storyTr.steps[i]
              ? { ...step, title: storyTr.steps[i].title, text: storyTr.steps[i].text, number: storyTr.steps[i].number ?? step.number }
              : step,
          ),
          tried: study.story.tried?.map((item, i) => (storyTr.tried?.[i] ? { ...item, text: storyTr.tried[i] } : item)),
          copy: storyTr.copy ?? study.story.copy,
          avoid: storyTr.avoid ?? study.story.avoid,
          quotes: study.story.quotes?.map((q, i) => (storyTr.quotes?.[i] ? { ...q, text: storyTr.quotes[i] } : q)),
          sources: study.story.sources.map((s) => (storyTr.sources?.[s.id] ? { ...s, why: storyTr.sources[s.id] } : s)),
        }
      : study.story;
  const { title: _ignoredTitle, ...safeMeta } = meta ?? {};
  return {
    ...study,
    ...safeMeta,
    story,
  };
}

export const casesAllIn = (language: string): CaseStudy[] =>
  language === 'en' ? cases : cases.map((study) => caseIn(language, study));

export const casesIn = (language: string, slug: string): CaseStudy[] =>
  casesFor(slug).map((study) => caseIn(language, study));

export function launchIn(language: string, launch: Launch): Launch {
  if (language === 'en') return launch;
  const tr = translations[language]?.launches?.[launch.slug];
  if (!tr) return launch;
  return {
    ...launch,
    genre: tr.genre,
    title: tr.title,
    searchTitle: tr.searchTitle ?? launch.searchTitle,
    strategy: tr.strategy,
    takeaway: tr.takeaway,
    wishlists: {
      total: tr.wishlists.total,
      when: tr.wishlists.when,
      points: launch.wishlists.points.map((pt, i) => {
        const ev = tr.wishlists.events?.[i];
        if (ev == null) return pt;
        return pt.length > 4 ? [pt[0], pt[1], pt[2], ev, pt[4]] : [pt[0], pt[1], pt[2], ev];
      }),
    },
    setup: launch.setup.map((row, i) => {
      const tRow = tr.setup[i];
      if (!tRow) return row;
      return [tRow[0], tRow[1], tRow[2] ?? row[2], row[3]];
    }),
    tldr: tr.tldr,
    story: launch.story.map((step, i) => {
      const tStep = tr.story[i];
      if (!tStep) return step;
      return {
        ...step,
        title: tStep.title,
        when: tStep.when ?? step.when,
        gain: tStep.gain ?? step.gain,
        watch: step.watch?.map((w, wi) => (tStep.watch?.[wi] ? { ...w, what: tStep.watch[wi] } : w)),
        text: tStep.text,
      };
    }),
    channels: launch.channels.map((ch, i) => (tr.channels[i] ? { ...ch, ...tr.channels[i] } : ch)),
    misses: launch.misses.map((m, i) => (tr.misses[i] ? { ...m, text: tr.misses[i] } : m)),
    luck: tr.luck,
    copy: tr.copy,
    quotes: launch.quotes?.map((q, i) => (tr.quotes?.[i] ? { ...q, text: tr.quotes[i] } : q)),
    sources: launch.sources.map((s) => (tr.sources?.[s.id] ? { ...s, why: tr.sources[s.id] } : s)),
  };
}

export const launchesIn = (language: string): Launch[] =>
  language === 'en' ? launches : launches.map((item) => launchIn(language, item));

export function symptomFamiliesIn(language: string) {
  if (language === 'en') return symptomFamilies;
  const tr = translations[language]?.symptoms ?? {};
  return symptomFamilies.map((family) => {
    const own = tr[family.slug];
    return {
      ...family,
      ...(own ?? {}),
      areas: family.areas.map((area) => ({
        title: chapterTitleIn(language, area.rows[0]?.lesson.category_id ?? '') || area.title,
        rows: area.rows.map(({ lesson, symptoms }) => ({
          lesson: lessonOrFallback(language, lesson.slug),
          symptoms,
        })),
      })),
    };
  });
}

export function roadmapIn(language: string) {
  if (language === 'en') return roadmapEnglish;
  const tr = translations[language]?.roadmap;
  if (!tr || tr.length !== roadmapEnglish.length) return roadmapEnglish;
  return roadmapEnglish.map((track, i) => ({
    title: tr[i]?.title ?? track.title,
    items: track.items.map((item, j) => ({
      ...item,
      title: tr[i]?.items?.[j]?.title ?? item.title,
      text: tr[i]?.items?.[j]?.text ?? item.text,
    })),
  }));
}

export function buildsIn(language: string): Build[] {
  if (language === 'en') return builds;
  const tr = translations[language]?.builds?.builds ?? {};
  return builds.map((build) => {
    const own = tr[build.slug];
    if (!own) return build;
    return {
      ...build,
      name: own.name,
      tagline: own.tagline,
      level: own.level,
      time: own.time,
      why: own.why,
      result: own.result,
      starter: build.starter && own.starter ? { ...build.starter, ...own.starter } : build.starter,
      steps: build.steps.map((step, i) => {
        const ts = own.steps?.[i];
        if (!ts) return step;
        return {
          ...step,
          title: ts.title,
          do: ts.do,
          check: ts.check,
          sources: step.sources?.map((src, si) => (ts.sources?.[si] ? { ...src, why: ts.sources[si] } : src)),
        };
      }),
      stretch: own.stretch ?? build.stretch,
    };
  });
}

export const getBuildIn = (language: string, slug: string): Build =>
  buildsIn(language).find((b) => b.slug === slug)!;

export function teachersIn(language: string): Teacher[] {
  if (language === 'en') return teachers;
  const tr = translations[language]?.builds?.teachers ?? {};
  return teachers.map((teacher) => (tr[teacher.name] ? { ...teacher, ...tr[teacher.name] } : teacher));
}

const bookIdByUrl = new Map(library.map((book) => [book.url, book.id]));

export const bookBlurbIn = (language: string, keyOrId: string, fallback?: string) => {
  if (language === 'en') return fallback;
  const id = bookIdByUrl.get(keyOrId) ?? keyOrId;
  return translations[language]?.books?.[id] || fallback;
};

export function peopleIn(language: string): PersonProfile[] {
  if (language === 'en') return peopleProfiles;
  const tr = translations[language]?.people ?? {};
  const disc = words(language).page.people.disciplines;
  return peopleProfiles.map((person) => {
    const own = tr[person.slug];
    return {
      ...person,
      role: own?.role ?? person.role,
      bio: own?.bio ?? person.bio,
      disciplineLabel: disc[person.discipline] ?? person.disciplineLabel,
      cases: person.cases.map((c) => caseIn(language, c)),
      books: person.books.map((b) => ({ ...b, blurb: bookBlurbIn(language, b.key, b.blurb) })),
      lessons: person.lessons.map((l) => lessonOrFallback(language, l.slug)),
    };
  });
}

export const getPersonIn = (language: string, slug: string): PersonProfile =>
  peopleIn(language).find((p) => p.slug === slug)!;

export function consoleIn(language: string, item: ConsoleRecord): ConsoleRecord {
  if (language === 'en') return item;
  const own = translations[language]?.consoles?.items?.[item.slug];
  if (!own) return item;
  return {
    ...item,
    tagline: own.tagline,
    text: own.text,
    alsoCalled: own.alsoCalled ?? item.alsoCalled,
    price: own.price ?? item.price,
    discontinued: own.discontinued ?? item.discontinued,
    sold: item.sold && own.soldNote ? { ...item.sold, note: own.soldNote } : item.sold,
    photo: own.photoCaption ? { ...item.photo, caption: own.photoCaption } : item.photo,
    specs: own.specs ? { ...item.specs, ...own.specs } : item.specs,
    models: item.models?.map((m) => (own.models?.[m.name] ? { ...m, note: own.models[m.name] } : m)),
    controller: item.controller && own.controller ? { ...item.controller, text: own.controller } : item.controller,
    games: item.games?.map((g, i) => (own.games?.[i] ? { ...g, text: own.games[i] } : g)),
    limits: item.limits && own.limits ? { ...item.limits, ...own.limits } : item.limits,
  };
}

export const consolesIn = (language: string): ConsoleRecord[] =>
  language === 'en' ? consoles : consoles.map((item) => consoleIn(language, item));

export const getConsoleIn = (language: string, slug: string): ConsoleRecord =>
  consoleIn(language, consoles.find((c) => c.slug === slug)!);

export function consoleShelvesIn(language: string) {
  if (language === 'en') return englishConsoleShelves;
  const shelfTr = translations[language]?.consoles?.shelves ?? {};
  return englishConsoleShelves.map((group) => {
    const own = shelfTr[group.id];
    return {
      ...group,
      name: own?.[0] ?? group.name,
      summary: own?.[1] ?? group.summary,
      items: group.items.map((item) => consoleIn(language, item)),
    };
  });
}

function readArtJson<T>(name: string): T {
  return JSON.parse(readFileSync(resolve(`../data/art/${name}.json`), 'utf8')) as T;
}

/** One thing to see in a painting: x and y are parts of its width and height, `whole` puts the tool over all of it. */
interface PaintingPoint {
  x?: number;
  y?: number;
  view?: 'close' | 'gray' | 'values' | 'blur' | 'edges' | 'mirror' | 'grid';
  whole?: boolean;
  text: string;
}

interface Painting {
  id: string;
  title: string;
  artist: string;
  year: string;
  learn: string[];
  ask: string;
  /** The answers to choose from. Without them the visitor answers by pointing at a place. */
  choices?: string[];
  points: PaintingPoint[];
  steal: string;
  lessons: string[];
  width: number;
  height: number;
  source: string;
  license: string;
}

/** An older translation has one text instead of points. It is then the only point, and it has no place in the painting. */
function translatedPainting(p: Painting, tr: TranslatedPainting | undefined): Painting {
  if (!tr) return p;
  const { text, points, ...words } = tr;
  if (points?.length === p.points.length) return { ...p, ...words, points: p.points.map((point, i) => ({ ...point, text: points[i] })) };
  return { ...p, ...words, choices: undefined, points: [{ text: text ?? '' }] };
}

export function artDataIn(language: string) {
  const topics = readArtJson<{ id: string; name: string; drills?: string; chapters: string[]; lessons?: string[] }[]>('topics');
  const fixes = readArtJson<{ id: string; name: string; steps: { title: string; text: string; lesson: string | null }[] }[]>('fixes');
  const flaws = readArtJson<{ name: string; area: string; causes: { cause: string; see: string; check: string; fix: string; lesson: string; picture: string }[] }[]>('flaws');
  const paintings = readArtJson<Painting[]>('paintings');
  const plan = readArtJson<{ week: number; name: string; lessons: string[]; exercise: string; time: string; make: string; check: string; picture: string }[]>('plan');
  const processes = readArtJson<{ id: string; name: string; text: string; time: string; steps: { title: string; text: string; lesson: string; picture: string }[] }[]>('processes');
  const wordsList = readArtJson<{ term: string; text: string; game: string; lesson: string; picture?: string }[]>('words');

  if (language === 'en') return { topics, fixes, flaws, paintings, plan, processes, words: wordsList };
  const tr = translations[language]?.art;
  if (!tr) return { topics, fixes, flaws, paintings, plan, processes, words: wordsList };

  return {
    topics: topics.map((t) => ({ ...t, name: tr.topics?.[t.id] ?? t.name })),
    fixes: fixes.map((f) => {
      const tf = tr.fixes?.[f.id];
      return tf ? { ...f, name: tf.name, steps: f.steps.map((s, i) => (tf.steps?.[i] ? { ...s, ...tf.steps[i] } : s)) } : f;
    }),
    flaws: flaws.map((fl, i) => {
      const tfl = tr.flaws?.[i];
      return tfl
        ? { ...fl, name: tfl.name, area: tfl.area, causes: fl.causes.map((c, j) => (tfl.causes?.[j] ? { ...c, ...tfl.causes[j] } : c)) }
        : fl;
    }),
    paintings: paintings.map((p) => translatedPainting(p, tr.paintings?.[p.id])),
    // A week is one exercise: half of it in another language would tell people to do two different things.
    plan: plan.map((w, i) => (tr.plan?.[i]?.make ? { ...w, ...tr.plan[i] } : w)),
    processes: processes.map((pr) => {
      const tpr = tr.processes?.[pr.id];
      return tpr
        ? { ...pr, name: tpr.name, text: tpr.text, time: tpr.time, steps: pr.steps.map((s, i) => (tpr.steps?.[i] ? { ...s, ...tpr.steps[i] } : s)) }
        : pr;
    }),
    words: wordsList.map((w) => {
      const tw = tr.words?.[w.term];
      return tw ? { ...w, ...tw } : w;
    }),
  };
}

/** The translated lessons of a language by chapter, in course order. */
export const chaptersIn = (language: string) =>
  stages
    .flatMap(({ chapters }) => chapters)
    .map(({ id }) => ({ id, title: chapterTitleIn(language, id), lessons: lessonsIn(language).filter((lesson) => lesson.category_id === id) }))
    .filter(({ lessons }) => lessons.length > 0);

const STATIC_PAGES = [
  '',
  'learn/',
  'learn/build/',
  'daily/',
  'plugin/',
  'handbook/',
  'lessons/',
  'demos/',
  'library/',
  'books/',
  'roadmap/',
  'newsletter/',
  'newsletter/confirmed/',
  'build/',
  'symptoms/',
  'art/',
  'art/fix/',
  'art/flaws/',
  'art/paintings/',
  'art/process/',
  'art/words/',
  'art/xray/',
  'case-studies/',
  'case-studies/marketing/',
  'people/',
  'consoles/',
  'consoles/compare/',
  'consoles/one-scene/',
  'sources/',
  ...READY_PATHS.map(({ id }) => `learn/${id}/`),
  ...builds.map(({ slug }) => `build/${slug}/`),
  ...symptomFamilies.map(({ slug }) => `symptoms/${slug}/`),
  ...cases.map((study) => `case-studies/${caseSlug(study)}/`),
  ...launches.map(({ slug }) => `case-studies/marketing/${slug}/`),
  ...peopleProfiles.map(({ slug }) => `people/${slug}/`),
  ...consoles.map(({ slug }) => `consoles/${slug}/`),
  ...courseChapters.map(({ id }) => `sources/${id}/`),
];

const pagesByLanguage = new Map<string, Set<string>>();
function pagesFor(language: string): Set<string> {
  let set = pagesByLanguage.get(language);
  if (!set) {
    const slugs = lessonsIn(language).map(({ slug }) => slug);
    set = new Set([
      ...STATIC_PAGES,
      ...slugs.map((slug) => `lessons/${slug}/`),
      ...slugs.map((slug) => `handbook/${slug}/`),
    ]);
    pagesByLanguage.set(language, set);
  }
  return set;
}

/** The address of a page in another language, or undefined when it has no translation. */
export const pathIn = (language: string, path: string) =>
  language === 'en' ? url(path) : pagesFor(language).has(path) ? url(`${language}/${path}`) : undefined;

/** Every language a page exists in. A page that is only in English has one. */
export const versionsOf = (path: string) =>
  languages.flatMap((language) => {
    const address = pathIn(language.id, path);
    return address === undefined ? [] : [{ ...language, address }];
  });

export const translatedPages = otherLanguages.flatMap(({ id }) => [...pagesFor(id)].map((path) => ({ language: id, path })));

/** What the scripts of a translated page need: their words, and where its lessons are. */
export const clientWords = (language: string) => ({
  ...words(language).client,
  lessons: lessonsIn(language).map(({ slug }) => slug),
  home: url(`${language}/`),
});

/** Sends the links of a translated page to translations, and marks the ones that lead to a page in English. */
export function translateLinks(html: string, language: string) {
  const note = words(language).page.languages.english;
  return html.replace(/<a\b[^>]*>/g, (tag) => {
    const [, address, rest = ''] = tag.match(/\shref="(\/[^"#?]*)([^"]*)"/) ?? [];
    if (address === undefined || /\shreflang=/.test(tag) || splitPath(address).language !== 'en') return tag;
    const translated = pathIn(language, address.slice(url().length));
    if (translated !== undefined) return tag.replace(`href="${address}${rest}"`, `href="${translated}${rest}"`);
    return tag.replace(/^<a/, `<a hreflang="en"${/\stitle=/.test(tag) ? '' : ` title="${note}"`}`);
  });
}

export const lessonAddress = (language: string, slug: string) => pathIn(language, `lessons/${slug}/`) ?? lessonPageUrl(slug);
export const handbookAddress = (language: string, slug: string) => pathIn(language, `handbook/${slug}/`) ?? handbookPageUrl(slug);
