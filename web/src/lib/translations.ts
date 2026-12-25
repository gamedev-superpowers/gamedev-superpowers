// The site in other languages: which there are, their words, and which pages each one has.
// The text comes from data/translations/. tools/translations.py checks it.
import english from '../../../data/translations/en/interface.json';
import {
  casesFor,
  chapterTitle,
  courseOrder,
  demoText,
  questions,
  stages,
  translations,
  type CaseStudy,
  type Lesson,
  type LessonTranslation,
} from './handbook';
import { lessonPageUrl, url } from './site';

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

const lessonsByLanguage = new Map(
  languages.map(({ id }) => {
    const texts = translations[id]?.lessons;
    return [id, id === 'en' ? courseOrder : courseOrder.filter(({ slug }) => texts[slug]).map((lesson) => translate(lesson, texts[lesson.slug], id))];
  }),
);

/** The lessons that exist in a language, in course order. */
export const lessonsIn = (language: string) => lessonsByLanguage.get(language)!;
export const lessonIn = (language: string, slug: string) => lessonsIn(language).find((lesson) => lesson.slug === slug);
export const chapterTitleIn = (language: string, id: string) => translations[language]?.chapters[id] ?? chapterTitle(id);
export const questionOf = (lesson: Lesson) => lesson.question ?? questions[lesson.slug];
export const hintOf = (lesson: Lesson) => (lesson.language ? lesson.hint : demoText(lesson.slug).hint);

export const casesIn = (language: string, slug: string): CaseStudy[] =>
  casesFor(slug).map((study) => ({ ...study, takeaway: translations[language]?.cases[study.title] ?? study.takeaway }));

/** The translated lessons of a language by chapter, in course order. */
export const chaptersIn = (language: string) =>
  stages
    .flatMap(({ chapters }) => chapters)
    .map(({ id }) => ({ id, title: chapterTitleIn(language, id), lessons: lessonsIn(language).filter((lesson) => lesson.category_id === id) }))
    .filter(({ lessons }) => lessons.length > 0);

const pages = new Map(
  otherLanguages.map(({ id }) => [id, new Set(['', 'learn/', 'daily/', ...lessonsIn(id).map(({ slug }) => `lessons/${slug}/`)])]),
);

/** The address of a page in another language, or undefined when it has no translation. */
export const pathIn = (language: string, path: string) =>
  language === 'en' ? url(path) : pages.get(language)!.has(path) ? url(`${language}/${path}`) : undefined;

/** Every language a page exists in. A page that is only in English has one. */
export const versionsOf = (path: string) =>
  languages.flatMap((language) => {
    const address = pathIn(language.id, path);
    return address === undefined ? [] : [{ ...language, address }];
  });

export const translatedPages = otherLanguages.flatMap(({ id }) => [...pages.get(id)!].map((path) => ({ language: id, path })));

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
