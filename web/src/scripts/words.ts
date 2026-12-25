import { client } from '../../../data/translations/en/interface.json';

export { fill } from '../lib/fill';

// A translated page carries its own words. Every other page uses the English ones.
const own = document.getElementById('words')?.textContent;
const page = own ? (JSON.parse(own) as typeof client & { lessons: string[]; home: string }) : undefined;

export const words: typeof client = page ?? client;

/** The address of a lesson in the language of this page, or in English when it has no translation. */
export const lessonHref = (slug: string, english: string) =>
  page?.lessons.includes(slug) ? `${page.home}lessons/${slug}/` : `${english}${slug}/`;

export const isTranslated = Boolean(page);
