import type { Source } from './handbook';
import { renderInline } from './markdown';

/** Turns the `[[id]]` marks of a story into numbered links to its list of sources. */
export function citer(sources: Source[]) {
  const number = (id: string) => sources.findIndex((source) => source.id === id) + 1;
  const cite = (id: string) => `<a class="cite" href="#source-${number(id)}" aria-label="Source ${number(id)}">${number(id)}</a>`;
  const text = (paragraph: string) =>
    renderInline(paragraph).replace(/(?: ?\[\[\w+\]\])+/g, (marks) =>
      [...marks.matchAll(/\w+/g)].map(([id]) => id).sort((a, b) => number(a) - number(b)).map(cite).join(''),
    );
  return { cite, text };
}
