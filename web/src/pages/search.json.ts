import flaws from '../../../data/art/flaws.json';
import paintings from '../../../data/art/paintings.json';
import words from '../../../data/art/words.json';
import { artAnchor } from '../lib/art';
import { builds } from '../lib/builds';
import { KIND_LABEL, releaseYear } from '../lib/consoles';
import { cases, caseSlug, chapterTitle, consoles, courseOrder, launches } from '../lib/handbook';
import { stripMarks } from '../lib/markdown';
import { peopleProfiles } from '../lib/people';
import { buildPageUrl, casePageUrl, consolePageUrl, launchPageUrl, lessonPageUrl, personPageUrl, url } from '../lib/site';

export interface SearchEntry {
  kind: 'page' | 'art' | 'lesson' | 'build' | 'case' | 'person' | 'console';
  name: string;
  note: string;
  url: string;
  /** More words to find it by, in lowercase. */
  words: string;
}

const page = (name: string, note: string, path: string, words: string): SearchEntry => ({ kind: 'page', name, note, url: url(path), words });
const art = (name: string, note: string, path: string, words: string): SearchEntry => ({ kind: 'art', name, note, url: url(path), words });

const entries: SearchEntry[] = [
  page('Handbook', 'Every lesson, just to read', 'handbook/', 'read articles contents book'),
  page('Learning paths', 'Step by step, in an order that builds up', 'learn/', 'lessons course start'),
  page('All lessons', 'Every chapter as a map or a list', 'lessons/', 'chapters course map list'),
  page('Demos', 'Everything you can play with', 'demos/', 'play interactive simulations'),
  page('Build', 'Projects to make from scratch', 'build/', 'projects make tutorial'),
  page('Fix a bug', 'Say what looks wrong, get the cause', 'symptoms/', 'symptoms problems wrong'),
  page('Library', 'Games, people, consoles and sources', 'library/', ''),
  page('Case studies', 'How shipped games were made', 'case-studies/', 'games talks gdc postmortems'),
  page('How games found players', 'Marketing of indie games, step by step', 'case-studies/marketing/', 'marketing wishlists steam launch indie promotion'),
  page('People', 'Designers, engineers and artists', 'people/', 'makers authors'),
  page('Consoles', 'The machines games ran on', 'consoles/', 'hardware specs'),
  page('Sources', 'Papers, talks and books', 'sources/', 'references books articles'),
  page('GameDev Daily', 'Name a game from the secrets of how it was made', 'daily/', 'game quiz guess puzzle'),
  page('Agent plugin', 'The lessons in your coding agent', '#install', 'claude code codex cursor skill install'),
  page('Roadmap', 'What comes next', 'roadmap/', ''),
  page('Train your eye', 'Two pictures, one flaw: art practice', 'art/', 'art practice pairs drills seeing look'),
  page('What looks wrong', 'Art that feels off, and the cause', 'art/flaws/', 'art flaws problems symptoms off bad'),
  page('Paintings', 'Famous paintings and what games can steal', 'art/paintings/', 'art painters masters museum composition steal'),
  page('Art words', 'Value, chroma, notan: the words, in plain language', 'art/words/', 'art glossary terms vocabulary meaning'),
  page('Fix a weak picture', 'One decision at a time', 'art/fix/', 'art improve critique rescue weak'),
  page('How artists work', 'Step lists and a 12-week art plan', 'art/process/', 'art workflow process plan schedule practice'),
  ...courseOrder.map((lesson): SearchEntry => ({
    kind: 'lesson',
    name: lesson.name,
    note: chapterTitle(lesson.category_id),
    url: lessonPageUrl(lesson.slug),
    words: [stripMarks(lesson.tagline), chapterTitle(lesson.category_id), ...(lesson.terms ?? [])].join(' ').toLowerCase(),
  })),
  ...builds.map((build): SearchEntry => ({
    kind: 'build',
    name: build.name,
    note: build.level,
    url: buildPageUrl(build.slug),
    words: build.level.toLowerCase(),
  })),
  ...cases.map((study): SearchEntry => ({
    kind: 'case',
    name: study.game,
    note: study.title,
    url: casePageUrl(caseSlug(study)),
    words: [study.title, study.by, study.studio, study.year].filter(Boolean).join(' ').toLowerCase(),
  })),
  ...launches.map((launch): SearchEntry => ({
    kind: 'case',
    name: launch.game,
    note: launch.title,
    url: launchPageUrl(launch.slug),
    words: [launch.studio, launch.genre, 'marketing wishlists', ...launch.channels.map(({ name }) => name)].join(' ').toLowerCase(),
  })),
  ...peopleProfiles.map((person): SearchEntry => ({
    kind: 'person',
    name: person.name,
    note: person.knownFor,
    url: personPageUrl(person.slug),
    words: [person.role, person.knownFor].join(' ').toLowerCase(),
  })),
  ...(words as { term: string; text: string }[]).map((word): SearchEntry =>
    art(word.term, 'Art word', `art/words/#${artAnchor(word.term)}`, word.text.toLowerCase())),
  ...(paintings as { id: string; title: string; artist: string; ask: string }[]).map((painting): SearchEntry =>
    art(painting.title, painting.artist, `art/paintings/#${painting.id}`, `painting ${painting.artist} ${painting.ask}`.toLowerCase())),
  ...(flaws as { name: string; area: string }[]).map((flaw): SearchEntry =>
    art(flaw.name, `What looks wrong · ${flaw.area}`, `art/flaws/#${artAnchor(flaw.name)}`, `flaw wrong ${flaw.area}`.toLowerCase())),
  ...consoles.map((item): SearchEntry => ({
    kind: 'console',
    name: item.name,
    note: `${KIND_LABEL[item.kind]}, ${releaseYear(item)}`,
    url: consolePageUrl(item.slug),
    words: [item.maker, item.alsoCalled].filter(Boolean).join(' ').toLowerCase(),
  })),
];

export const GET = () => Response.json(entries);
