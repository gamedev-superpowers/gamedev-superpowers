import flaws from '../../../data/art/flaws.json';
import paintings from '../../../data/art/paintings.json';
import artWords from '../../../data/art/words.json';
import { artAnchor } from '../lib/art';
import { builds } from '../lib/builds';
import { KIND_LABEL, releaseYear } from '../lib/consoles';
import { cases, caseSlug, caseTitle, chapterTitle, consoles, courseOrder, launches } from '../lib/handbook';
import { stripMarks } from '../lib/markdown';
import { pathShelvesIn } from '../lib/paths';
import { peopleProfiles } from '../lib/people';
import { buildPageUrl, casePageUrl, consolePageUrl, launchPageUrl, lessonPageUrl, personPageUrl, url } from '../lib/site';
import { pathIn, words } from '../lib/translations';

export interface SearchEntry {
  kind: 'page' | 'art' | 'lesson' | 'path' | 'build' | 'case' | 'person' | 'console' | 'source';
  name: string;
  note: string;
  url: string;
  /** What else it is called. */
  names?: string;
  /** More words to find it by, in lowercase. */
  words: string;
  /** On a page in another language: this one is only in English. */
  english?: boolean;
}

/** The pages of the site, by the words of one language. */
export const sitePages = (language: string) =>
  Object.entries(words(language).page.searchPages).map(([path, [name, note, also]]): SearchEntry => {
    const address = path.startsWith('#') ? path : `${path}/`;
    const own = pathIn(language, address);
    return { kind: 'page', name, note, url: own ?? url(address), words: also, english: own === undefined || undefined };
  });

/** The ready paths in one language. */
export const readyPaths = (language: string) =>
  pathShelvesIn(language).flatMap(({ paths }) => paths).map((path): SearchEntry => {
    const own = pathIn(language, `learn/${path.id}/`);
    return {
      kind: 'path',
      name: language === 'en' ? path.title : path.name,
      note: path.pitch,
      url: own ?? path.url,
      names: path.terms.join(' '),
      words: `${path.title} ${path.description}`.toLowerCase(),
      english: own === undefined || undefined,
    };
  });

const art = (name: string, note: string, path: string, words: string): SearchEntry => ({ kind: 'art', name, note, url: url(path), words });

export const entries: SearchEntry[] = [
  ...sitePages('en'),
  ...readyPaths('en'),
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
    note: caseTitle(study),
    url: casePageUrl(caseSlug(study)),
    words: [caseTitle(study), study.title, study.by, study.studio, study.year].filter(Boolean).join(' ').toLowerCase(),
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
  ...(artWords as { term: string; text: string }[]).map((word): SearchEntry =>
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
