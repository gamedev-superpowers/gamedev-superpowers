import { sourceLine, sourceRows } from '../lib/resources';
import type { SearchEntry } from './search.json';

const GDC = /gdcvault|\bgdc\b/i;

/** Books, papers and talks, in a file of their own because they are more than everything else together. */
export const GET = () =>
  Response.json(
    sourceRows.map((row): SearchEntry => ({
      kind: 'source',
      name: row.title,
      note: sourceLine(row),
      url: row.url,
      words: GDC.test(`${row.url} ${row.title} ${row.venue ?? ''}`) ? 'gdc talk' : '',
    })),
  );
