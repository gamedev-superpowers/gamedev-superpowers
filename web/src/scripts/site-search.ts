import type { SearchEntry } from '../pages/search.json';
import { rank, type Ranked, searchTerms } from './search-rank';
import { rankSymptoms, type SymptomEntry } from './symptom-search';
import { fill, isTranslated, lessonHref, words } from './words';

const GROUPS: [SearchEntry['kind'] | 'symptom', string, number][] = [
  ['page', words.search.page, 3],
  ['path', words.search.path, 3],
  ['lesson', words.search.lesson, 6],
  ['art', words.search.art, 4],
  ['symptom', words.search.symptom, 4],
  ['build', words.search.build, 3],
  ['case', words.search.case, 4],
  ['person', words.search.person, 3],
  ['console', words.search.console, 3],
  ['source', words.search.source, 4],
];
const SYMPTOM_LETTERS = 4;
/** Where symptoms stand between the groups: under a name that has every word, over one that has some. */
const SYMPTOM_POINTS = 5;

/** For one word, sources stand under anything on the site that has it in its name. */
const ONE_WORD_SOURCE = 7;

/** How many lessons the matching symptoms may add to the lessons found by name. */
const LESSONS_FROM_SYMPTOMS = 3;

type Result = Pick<SearchEntry, 'name' | 'note' | 'url' | 'english'>;

export function mountSiteSearch(dialog: HTMLDialogElement) {
  const input = dialog.querySelector('input')!;
  const list = dialog.querySelector<HTMLElement>('[data-results]')!;
  const status = dialog.querySelector<HTMLElement>('[role=status]')!;
  let entries: Promise<SearchEntry[]> | undefined;
  let symptoms: Promise<SymptomEntry[]> | undefined;
  let sources: SearchEntry[] = [];
  let sourcesAsked = false;
  let active = 0;

  const load = <T>(address: string): Promise<T> => fetch(address).then((response) => response.json());
  const options = () => [...list.querySelectorAll<HTMLAnchorElement>('a')];

  function point(index: number) {
    const all = options();
    active = all.length ? (index + all.length) % all.length : 0;
    all.forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
    all[active]?.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', all[active]?.id ?? '');
  }

  function row({ name, note, url, english }: Result, id: string) {
    const link = document.createElement('a');
    Object.assign(link, { href: url, id, tabIndex: -1 });
    link.setAttribute('role', 'option');
    if (english) link.hreflang = 'en';
    if (link.origin !== location.origin) Object.assign(link, { target: '_blank', rel: 'noopener' });
    for (const [tag, text] of [['b', name], ['span', note]]) {
      const cell = document.createElement(tag);
      cell.textContent = text;
      link.append(cell);
    }
    return link;
  }

  async function update() {
    const query = input.value.trim().toLowerCase();
    const terms = searchTerms(query);
    if (terms.length && !sourcesAsked) {
      sourcesAsked = true;
      // The rest of the results do not wait for these.
      load<SearchEntry[]>(dialog.dataset.sources!).then((rows) => {
        sources = rows.map((row) => ({ ...row, words: `${row.note} ${row.words}`, english: isTranslated || undefined }));
        update();
      }, () => (sourcesAsked = false));
    }
    const all = [...(await (entries ??= load<SearchEntry[]>(dialog.dataset.entries!))), ...sources];
    const wrong = query.length >= SYMPTOM_LETTERS ? rankSymptoms(await (symptoms ??= load<SymptomEntry[]>(dialog.dataset.symptoms!)), query) : [];
    if (query !== input.value.trim().toLowerCase()) return;

    /** A lesson whose symptom matches goes before lessons that only have some of the words. */
    const addFromSymptoms = (ranked: Ranked<SearchEntry>[], from: SearchEntry[]) => {
      if (terms.length < 2) return;
      for (const { slug } of wrong.slice(0, LESSONS_FROM_SYMPTOMS)) {
        const url = lessonHref(slug, dialog.dataset.lessons!);
        const known = ranked.find(({ entry }) => entry.url === url);
        const entry = known?.entry ?? from.find((lesson) => lesson.url === url);
        if (known) known.points += 1;
        else if (entry) ranked.push({ entry, points: SYMPTOM_POINTS });
      }
      ranked.sort((a, b) => b.points - a.points);
    };
    const found = (kind: string): { best: number; results: Result[] } => {
      if (kind === 'symptom') {
        return { best: wrong.length && terms.length > 1 ? SYMPTOM_POINTS : 0, results: wrong.map(({ symptom, lesson, slug }) => ({ name: symptom, note: lesson, url: lessonHref(slug, dialog.dataset.lessons!) })) };
      }
      if (!terms.length) return { best: 0, results: kind === 'page' ? all.filter((entry) => entry.kind === 'page') : [] };
      const ranked = rank(all.filter((entry) => entry.kind === kind), terms);
      if (kind === 'lesson') addFromSymptoms(ranked, all);
      const best = ranked[0]?.points ?? 0;
      return { best: kind === 'source' && terms.length === 1 ? Math.min(best, ONE_WORD_SOURCE) : best, results: ranked.map(({ entry }) => entry) };
    };
    const groups = GROUPS.map(([kind, title, limit]) => ({ title, ...found(kind), limit: terms.length ? limit : Infinity }))
      .filter(({ results }) => results.length)
      .sort((a, b) => b.best - a.best);

    let count = 0;
    list.replaceChildren(
      ...groups.map(({ title, results, limit }) => {
        const group = document.createElement('div');
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', title);
        const heading = document.createElement('p');
        heading.textContent = title;
        group.append(heading, ...results.slice(0, limit).map((result) => row(result, `search-result-${count++}`)));
        return group;
      }),
    );
    dialog.querySelector<HTMLElement>('[data-none]')!.hidden = count > 0;
    status.textContent = terms.length ? fill(words.search.results, { count }) : '';
    list.scrollTop = 0;
    point(0);
  }

  function open() {
    if (dialog.open) return input.select();
    dialog.showModal();
    input.select();
    update();
  }

  input.addEventListener('input', update);
  input.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      point(active + step);
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      options()[active]?.click();
    }
  });
  list.addEventListener('pointermove', ({ target }) => {
    const option = (target as Element).closest('a');
    if (option && option.getAttribute('aria-selected') !== 'true') point(options().indexOf(option));
  });
  dialog.addEventListener('click', ({ target }) => {
    if (target === dialog || (target as Element).closest('a, [data-close]')) dialog.close();
  });

  document.querySelectorAll('[data-open-search]').forEach((link) =>
    link.addEventListener('click', (event) => {
      event.preventDefault();
      open();
    }),
  );
  // Ctrl/Cmd+K anywhere, and "/" on pages without a search field of their own.
  document.addEventListener('keydown', (event) => {
    const focused = document.activeElement as HTMLElement | null;
    const typing = /INPUT|SELECT|TEXTAREA/.test(focused?.tagName ?? '') || focused?.isContentEditable;
    const palette = (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k';
    const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !typing && !document.querySelector('input[type="search"]');
    if (!palette && !slash) return;
    event.preventDefault();
    open();
  });
}
