import { builds } from '../lib/builds';
import { READY_PATHS } from '../lib/paths';
import { translatedPages, versionsOf } from '../lib/translations';
import { caseSlug, cases, chapterIds, consoles, launches, lessons, peopleRecords, symptomFamilies } from '../lib/handbook';

const pages = [
  '',
  'lessons/',
  'handbook/',
  'build/',
  'symptoms/',
  'library/',
  'case-studies/',
  'case-studies/marketing/',
  'daily/',
  'plugin/',
  'newsletter/',
  'roadmap/',
  'learn/',
  'learn/build/',
  ...READY_PATHS.map(({ id }) => `learn/${id}/`),
  'demos/',
  'art/',
  'art/fix/',
  'art/flaws/',
  'art/paintings/',
  'art/process/',
  'art/words/',
  'art/xray/',
  'sources/',
  'people/',
  'consoles/',
  'consoles/compare/',
  'consoles/one-scene/',
  ...chapterIds.map((id) => `sources/${id}/`),
  ...lessons.map(({ slug }) => `lessons/${slug}/`),
  ...builds.map(({ slug }) => `build/${slug}/`),
  ...symptomFamilies.map(({ slug }) => `symptoms/${slug}/`),
  ...cases.map((study) => `case-studies/${caseSlug(study)}/`),
  ...launches.map(({ slug }) => `case-studies/marketing/${slug}/`),
  ...peopleRecords.map(({ slug }) => `people/${slug}/`),
  ...consoles.map(({ slug }) => `consoles/${slug}/`),
];

const entry = (address: string, path: string, site: URL) => {
  const versions = versionsOf(path);
  const links = versions.length > 1 ? versions.map((version) => `<xhtml:link rel="alternate" hreflang="${version.tag}" href="${new URL(version.address, site).href}"/>`) : [];
  return `  <url><loc>${new URL(address, site).href}</loc>${links.join('')}</url>`;
};

const indexed = new Set(pages);

export const GET = ({ site }: { site: URL }) =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[
      ...pages.map((page) => entry(page, page, site)),
      ...translatedPages.filter(({ path }) => indexed.has(path)).map(({ language, path }) => entry(`${language}/${path}`, path, site)),
    ]
      .join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
