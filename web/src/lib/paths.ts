import { findDemoScripts, getLesson, lessonMinutes, pathShelves, placeFor, translations, type PathRecord } from './handbook';
import { renderInline } from './markdown';
import { url } from './site';

export interface CuratedPath extends PathRecord {
  id: string;
  /** What its page is called: the card "A platformer" answers a question, and its page says "Make a platformer". */
  title: string;
  /** The same for somebody who searches the web. */
  search: string;
  /** The world its lessons are drawn in on the map. */
  place: string;
  url: string;
  minutes: number;
}

export const pathPageUrl = (id: string) => url(`learn/${id}/`);
export const lessonsOf = (path: PathRecord) => path.lessons.map(getLesson);

/** The shelf whose paths are games to make. */
const GAMES = 'Make a game';
const pathOrder = pathShelves.flatMap(({ paths }) => Object.keys(paths));

/** The shelves of ready paths in order, with their names on the cards in one language. */
export const pathShelvesIn = (language: string) => {
  const own = translations[language]?.paths ?? {};
  const details = translations[language]?.stages?.pathDetails ?? {};
  return pathShelves.map((shelf) => ({
    id: shelf.name.toLowerCase().replaceAll(' ', '-'),
    name: (own[shelf.name] as string | undefined) ?? shelf.name,
    paths: Object.entries(shelf.paths).map(([id, path]): CuratedPath => {
      const [name, pitch] = (own[id] as [string, string] | undefined) ?? [path.name, path.pitch];
      const extra = details[id];
      const game = shelf.name === GAMES && path.name[0].toLowerCase() + path.name.slice(1);
      return {
        ...path,
        id,
        name,
        pitch,
        description: extra?.description ?? path.description,
        terms: extra?.terms?.length ? extra.terms : path.terms,
        title: language === 'en' ? (game ? `Make ${game}` : path.name) : name,
        search: language === 'en' ? (game ? `How to make ${game}` : path.name) : name,
        place: placeFor(pathOrder.indexOf(id)),
        url: pathPageUrl(id),
        minutes: lessonsOf(path).reduce((sum, lesson) => sum + lessonMinutes(lesson), 0),
      };
    }),
  }));
};
export const READY_PATHS = pathShelvesIn('en').flatMap(({ paths }) => paths);
export const getPath = (id: string, language = 'en') =>
  pathShelvesIn(language).flatMap(({ paths }) => paths).find((path) => path.id === id)!;

export function formatMinutes(minutes: number, unit = 'min') {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} ${unit}`].filter(Boolean).join(' ');
}

/** The title in two parts, of which the second is set slanted: "Make" and "a platformer". Chinese and Japanese have no slant. */
export function titleParts(path: CuratedPath, language: string): [string, string] {
  if (language === 'zh' || language === 'ja') return [path.title, ''];
  const words = path.title.split(' ');
  const upright = words.length < 4 || path.title !== path.name ? 1 : words.length - 2;
  return [words.slice(0, upright).join(' '), words.slice(upright).join(' ')];
}

/** What a lesson page needs to follow a path: see StudyPath in scripts/progress.ts. */
export function studyPathData(path: CuratedPath) {
  return {
    name: path.title,
    url: path.url,
    lessons: lessonsOf(path).map((lesson) => ({
      slug: lesson.slug,
      name: lesson.name,
      taglineHtml: renderInline(lesson.tagline),
      minutes: lessonMinutes(lesson),
      demoScripts: findDemoScripts(lesson.slug),
    })),
  };
}
