import { defineMiddleware } from 'astro:middleware';
import { pageLanguage, translateLinks } from './lib/translations';

export const onRequest = defineMiddleware(async ({ url }, next) => {
  const { language } = pageLanguage(url.pathname);
  const response = await next();
  if (language === 'en' || !response.headers.get('content-type')?.startsWith('text/html')) return response;
  return new Response(translateLinks(await response.text(), language), response);
});
