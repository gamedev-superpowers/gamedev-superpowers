import { builds } from '../lib/builds';
import { KIND_LABEL, releaseYear } from '../lib/consoles';
import { cases, caseSlug, chapterTitle, consoles, courseOrder, launches } from '../lib/handbook';
import { stripMarks } from '../lib/markdown';
import { peopleProfiles } from '../lib/people';
import { buildPageUrl, casePageUrl, consolePageUrl, launchPageUrl, lessonPageUrl, personPageUrl, url } from '../lib/site';
import { pathIn, words } from '../lib/translations';

export interface SearchEntry {
  kind: 'page' | 'lesson' | 'build' | 'case' | 'person' | 'console';
  name: string;
  note: string;
  url: string;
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

export const entries: SearchEntry[] = [
  ...sitePages('en'),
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
  ...consoles.map((item): SearchEntry => ({
    kind: 'console',
    name: item.name,
    note: `${KIND_LABEL[item.kind]}, ${releaseYear(item)}`,
    url: consolePageUrl(item.slug),
    words: [item.maker, item.alsoCalled].filter(Boolean).join(' ').toLowerCase(),
  })),
];

export const GET = () => Response.json(entries);
