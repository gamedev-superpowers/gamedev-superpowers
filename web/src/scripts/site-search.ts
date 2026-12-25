import type { SearchEntry } from '../pages/search.json';
import { rankSymptoms, type SymptomEntry } from './symptom-search';

const GROUPS: [SearchEntry['kind'] | 'symptom', string, number][] = [
  ['page', 'Go to', 3],
  ['lesson', 'Lessons', 6],
  ['art', 'Art', 4],
  ['symptom', 'What it looks like when it goes wrong', 4],
  ['build', 'Build it', 3],
  ['case', 'Games', 4],
  ['person', 'People', 3],
  ['console', 'Consoles', 3],
];
const SYMPTOM_LETTERS = 4;

type Result = Pick<SearchEntry, 'name' | 'note' | 'url'>;

/** How well an entry answers: every word must be found, and a name counts for more than the text around it. */
function score(entry: SearchEntry, terms: string[]) {
  const name = entry.name.toLowerCase();
  let total = 0;
  for (const term of terms) {
    const starts = (text: string) => text.split(/[^a-z0-9]+/).some((word) => word.startsWith(term));
    if (name.startsWith(term)) total += 4;
    else if (starts(name)) total += 3;
    else if (starts(entry.words)) total += 1;
    else return 0;
  }
  return total + (name === terms.join(' ') ? 4 : 0);
}

export function mountSiteSearch(dialog: HTMLDialogElement) {
  const input = dialog.querySelector('input')!;
  const list = dialog.querySelector<HTMLElement>('[data-results]')!;
  const status = dialog.querySelector<HTMLElement>('[role=status]')!;
  let entries: Promise<SearchEntry[]> | undefined;
  let symptoms: Promise<SymptomEntry[]> | undefined;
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

  function row({ name, note, url }: Result, id: string) {
    const link = document.createElement('a');
    Object.assign(link, { href: url, id, tabIndex: -1 });
    link.setAttribute('role', 'option');
    for (const [tag, text] of [['b', name], ['span', note]]) {
      const cell = document.createElement(tag);
      cell.textContent = text;
      link.append(cell);
    }
    return link;
  }

  async function update() {
    const query = input.value.trim().toLowerCase();
    const terms = query.split(/[^a-z0-9]+/).filter(Boolean);
    const all = await (entries ??= load<SearchEntry[]>(dialog.dataset.entries!));
    const wrong = query.length >= SYMPTOM_LETTERS ? rankSymptoms(await (symptoms ??= load<SymptomEntry[]>(dialog.dataset.symptoms!)), query) : [];
    if (query !== input.value.trim().toLowerCase()) return;

    const found = (kind: string): { best: number; results: Result[] } => {
      if (kind === 'symptom') {
        return { best: wrong.length && terms.length > 1 ? 2.5 * terms.length : 0, results: wrong.map(({ symptom, lesson, slug }) => ({ name: symptom, note: lesson, url: `${dialog.dataset.lessons}${slug}/` })) };
      }
      if (!terms.length) return { best: 0, results: kind === 'page' ? all.filter((entry) => entry.kind === 'page') : [] };
      const ranked = all.filter((entry) => entry.kind === kind).map((entry) => ({ entry, points: score(entry, terms) })).filter(({ points }) => points);
      ranked.sort((a, b) => b.points - a.points);
      return { best: ranked[0]?.points ?? 0, results: ranked.map(({ entry }) => entry) };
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
    status.textContent = terms.length ? `${count} results` : '';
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
