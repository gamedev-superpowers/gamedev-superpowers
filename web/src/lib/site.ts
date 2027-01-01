const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const repository = 'gamedev-superpowers/gamedev-superpowers';
export const repositoryUrl = `https://github.com/${repository}`;

export const authorUrl = 'https://x.com/vinithegamedev';

export const url = (path = '') => `${base}/${path}`;
export const casePageUrl = (slug: string) => url(`case-studies/${slug}/`);
export const launchPageUrl = (slug: string) => url(`case-studies/marketing/${slug}/`);
export const symptomPageUrl = (slug: string) => url(`symptoms/${slug}/`);
export const lessonPageUrl = (slug: string) => url(`lessons/${slug}/`);
export const lessonUrl = lessonPageUrl;
export const handbookPageUrl = (slug: string) => url(`handbook/${slug}/`);
export const chapterUrl = (id: string) => url(`lessons/#${id}`);
export const buildPageUrl = (slug: string) => url(`build/${slug}/`);
export const personPageUrl = (slug: string) => url(`people/${slug}/`);
export const consolePageUrl = (slug: string) => url(`consoles/${slug}/`);
export const newsletterEndpoint = 'https://uydmwnqsnoeozvkzqiyo.supabase.co/functions/v1/newsletter';
