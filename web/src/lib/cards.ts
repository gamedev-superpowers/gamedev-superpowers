// The picture a page shows when somebody shares its link: what it says and what it shows. card-image.ts draws it.
import { builds, buildPreviewSlug } from './builds';
import { releaseYear } from './consoles';
import {
  caseSlug,
  caseTitle,
  cases,
  chapterIconRows,
  chapterTitle,
  consoles,
  courseChapters,
  firstSentences,
  getCase,
  launches,
  launchStudy,
  lessons,
  posterFile,
  symptomFamilies,
  type CaseStudy,
  type Lesson,
} from './handbook';
import { stripMarks } from './markdown';
import { READY_PATHS } from './paths';
import { peopleProfiles } from './people';
import { url } from './site';
import { lessonsIn, otherLanguages, pageLanguage, words } from './translations';

export type CardArt =
  /** The PC of the home page. */
  | { kind: 'pc' }
  /** The monitor with the still of a demo on its glass. */
  | { kind: 'demo'; slug: string }
  /** The monitor with a sign of # and . on its glass. */
  | { kind: 'sign'; rows: string[] }
  | { kind: 'cartridges'; studies: CaseStudy[] }
  | { kind: 'console'; slug: string }
  /** One of the objects of the studio, src/assets/studio-<name>.png. */
  | { kind: 'object'; name: 'bug' | 'daily' | 'learn' | 'people' | 'sources' };

export interface Card {
  title: string;
  line: string;
  art: CardArt;
}

const demo = (slug: string): CardArt => ({ kind: 'demo', slug });
/** A lesson without a demo has the sign of its chapter. */
const lessonArt = ({ slug, category_id }: Lesson): CardArt => (posterFile(slug) ? demo(slug) : { kind: 'sign', rows: chapterIconRows(category_id) });
const object = (name: Extract<CardArt, { kind: 'object' }>['name']): CardArt => ({ kind: 'object', name });

const shelf: CardArt = {
  kind: 'cartridges',
  studies: [
    "Skyrim's Modular Approach to Level Design",
    'Breaking Conventions with The Legend of Zelda: Breath of the Wild',
    'Rendering the Hellscape of Doom Eternal',
  ].map(getCase),
};

const home: Card = { title: 'How games actually work', line: 'Change the demo, see the cause, then read what it costs.', art: { kind: 'pc' } };

const sections: Record<string, Card> = {
  home,
  learn: { title: 'What do you want to make?', line: 'Pick a game and get the lessons it needs, in the right order.', art: object('learn') },
  'learn/build': { title: 'Build your own path', line: 'Choose the lessons, put them in order and share the list.', art: object('learn') },
  lessons: { title: 'All lessons', line: 'Every technique on one page, most with a demo you can play with.', art: demo('what-is-game-feel') },
  handbook: { title: 'The handbook', line: 'Every lesson as plain reading, with the demos on the page.', art: demo('weather-effects') },
  demos: { title: 'Play with the demos', line: 'Change a number and watch what it does to the game.', art: demo('mode-7') },
  art: { title: 'Make your game look good', line: 'Find what is wrong with its look, repair it, and train your eye.', art: demo('value-grouping') },
  'art/fix': { title: 'Fix it', line: 'Repair a level, a boss or an item card, one decision at a time.', art: demo('composition-and-focal-point') },
  'art/flaws': { title: 'What looks wrong', line: 'Start from what bothers you in your game and find the cause.', art: demo('tangents-and-depth-clarity') },
  'art/paintings': { title: 'Paintings to study', line: 'Old pictures, and what a game artist can learn from each.', art: demo('color-harmony-and-saturation-budgets') },
  'art/process': { title: 'How artists work, and a plan', line: 'Processes to follow, and twelve weeks of practice.', art: demo('thumbnails-and-iteration') },
  'art/xray': { title: 'X-ray your screenshot', line: 'Your own picture in gray, blurred, small and as edges.', art: demo('squint-test') },
  'art/words': { title: 'The words of art', line: 'What artists mean when they talk about a picture.', art: demo('shape-language') },
  build: { title: 'Build it from scratch', line: 'Projects in learning order, from a game loop to a renderer.', art: demo('raycast-rendering') },
  symptoms: { title: 'Fix a bug', line: 'Start from what feels wrong and find the cause.', art: object('bug') },
  library: { title: 'The library', line: 'Case studies, people, consoles and sources.', art: shelf },
  'case-studies': { title: 'Case studies', line: 'What shipped games did, told by the people who made them.', art: shelf },
  'case-studies/marketing': {
    title: 'How indie games found their players',
    line: 'Post by post, with the wishlists each step brought.',
    art: { kind: 'cartridges', studies: launches.slice(0, 3).map(launchStudy) },
  },
  people: { title: 'People', line: 'The designers, artists and engineers behind the lessons, and their talks.', art: object('people') },
  sources: { title: 'Sources', line: 'The papers, talks, books and code to read first on each topic.', art: object('sources') },
  consoles: { title: 'Consoles', line: 'The machines games ran on, and what each one asked of their makers.', art: { kind: 'console', slug: 'snes' } },
  'consoles/compare': { title: 'Compare game hardware', line: 'Consoles, arcade boards and computers side by side.', art: { kind: 'console', slug: 'nintendo-64' } },
  'consoles/one-scene': { title: 'One scene on sixteen consoles', line: 'The same small world as each machine could draw it.', art: { kind: 'console', slug: 'nes' } },
  plugin: { title: 'Give your agent superpowers', line: 'A free plugin that teaches your coding agent how games are made.', art: { kind: 'pc' } },
  daily: { title: 'Guess the game from how it was made', line: 'Five secrets, six guesses and a new game every day.', art: object('daily') },
};

// Fonts here hold Latin letters only.
const LATIN = otherLanguages.filter(({ id }) => id === 'pt-br');
const readable = (text: string) => !/[^\u0000-\u024f\u2000-\u206f]/.test(text);

/** The pages of a language that our fonts can write. The others share the English cards. */
const translatedCards = LATIN.flatMap(({ id }): [string, Card][] => {
  const { home: atHome, learn, handbook, plugin } = words(id).page;
  const plain = (heading: string) => stripMarks(heading.replace(/<[^>]+>/g, ''));
  return [
    [id, { ...home, title: atHome.card, line: atHome.cardLine }],
    [`${id}/daily`, { ...sections.daily, title: atHome.dailyTitle, line: atHome.dailyText }],
    [`${id}/learn`, { ...sections.learn, title: learn.card, line: learn.cardLine }],
    [`${id}/handbook`, { ...sections.handbook, title: plain(handbook.headline), line: handbook.lead }],
    [`${id}/plugin`, { ...sections.plugin, title: plain(plugin.heading), line: firstSentences(plugin.lead, 1) }],
    ...lessonsIn(id).map((lesson): [string, Card] => [`${id}/lessons/${lesson.slug}`, { title: lesson.name, line: stripMarks(lesson.tagline), art: lessonArt(lesson) }]),
  ];
});

const entry = (id: string, card: Card): [string, Card] => [id, card];

export const cards = new Map<string, Card>([
  ...Object.entries(sections),
  ...translatedCards,
  ...lessons.map((lesson) => entry(`lessons/${lesson.slug}`, { title: lesson.name, line: stripMarks(lesson.tagline), art: lessonArt(lesson) })),
  ...builds.map((build) => {
    const preview = buildPreviewSlug(build);
    const line = build.tagline.charAt(0).toUpperCase() + build.tagline.slice(1);
    return entry(`build/${build.slug}`, { title: build.name, line: stripMarks(line), art: preview ? demo(preview) : object('learn') });
  }),
  ...cases.map((study) => {
    const line = readable(caseTitle(study)) ? caseTitle(study) : firstSentences(stripMarks(study.takeaway), 1);
    return entry(`case-studies/${caseSlug(study)}`, { title: study.game, line, art: { kind: 'cartridges', studies: [study] } });
  }),
  ...launches.map((launch) => entry(`case-studies/marketing/${launch.slug}`, { title: launch.game, line: launch.title, art: { kind: 'cartridges', studies: [launchStudy(launch)] } })),
  ...consoles.map((item) => entry(`consoles/${item.slug}`, { title: item.name, line: `${item.maker}, ${releaseYear(item)}`, art: { kind: 'console', slug: item.slug } })),
  ...peopleProfiles.map((person) => entry(`people/${person.slug}`, { title: person.name, line: `Known for ${person.knownFor}`, art: object('people') })),
  ...symptomFamilies.map((family) => entry(`symptoms/${family.slug}`, { title: family.question, line: 'Find the cause, then the lesson that fixes it.', art: object('bug') })),
  ...READY_PATHS.map((path) => entry(`learn/${path.id}`, { title: path.title, line: path.description, art: demo(path.cover) })),
  ...courseChapters.map(({ id }) => entry(`sources/${id}`, { title: chapterTitle(id), line: 'What to read on each lesson, and what to open first.', art: object('sources') })),
]);

/** The card of a page. An article of the handbook and the check of a lesson share the card of their lesson. */
export function cardFor(pathname: string) {
  const own = pathname.slice(url().length).replace(/\/$/, '');
  if (own && cards.has(own)) return { id: own, title: cards.get(own)!.title };
  const { language, path: rawPath } = pageLanguage(pathname);
  const path = rawPath.replace(/\/$/, '') || 'home';
  const [section, slug] = path.split('/');
  const localizedLesson = language !== 'en' && slug ? `${language}/lessons/${slug}` : undefined;
  if (localizedLesson && ['handbook', 'lessons'].includes(section) && cards.has(localizedLesson)) {
    return { id: localizedLesson, title: cards.get(localizedLesson)!.title };
  }
  const lesson = `lessons/${slug}`;
  const id = cards.has(path) ? path : ['handbook', 'lessons'].includes(section) && cards.has(lesson) ? lesson : 'home';
  return { id, title: cards.get(id)!.title };
}
