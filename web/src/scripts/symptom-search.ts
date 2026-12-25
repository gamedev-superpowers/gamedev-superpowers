import { fill, lessonHref, words as texts } from './words';

export interface SymptomEntry {
  symptom: string;
  slug: string;
  lesson: string;
  chapter: string;
  stage?: string;
  level?: string;
  tagline?: string;
}

const RESULT_LIMIT = 6;
const STOP_WORDS = new Set(['the', 'and', 'when', 'with', 'that', 'this', 'are', 'is', 'my', 'in', 'on', 'of', 'to', 'it', 'a', 'i', 'at', 'for', 'from', 'get', 'gets', 'not', 'out', 'too']);

const TITLE_WEIGHT = 0.6;
const TYPE_INTERVAL = 45;
const READ_TIME = 3200;

const words = (text: string) => (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((word) => !STOP_WORDS.has(word));
const stem = (word: string) => (word.length > 4 ? word.replace(/(ing|ers|es|ed|s)$/, '') : word);
const contains = (text: string, term: string) => words(text).some((word) => word.startsWith(term));

export function rankSymptoms(entries: SymptomEntry[], query: string, limit = RESULT_LIMIT): SymptomEntry[] {
  const terms = [...new Set(words(query).map(stem))].map((term) => {
    const frequency = entries.filter(({ symptom, lesson }) => contains(`${symptom} ${lesson}`, term)).length;
    return { term, weight: Math.log(1 + entries.length / (frequency + 1)) };
  });
  if (terms.length === 0) return [];
  const best = new Map<string, { entry: SymptomEntry; score: number }>();

  for (const entry of entries) {
    const score = terms.reduce((sum, { term, weight }) => {
      if (contains(entry.symptom, term)) return sum + weight;
      return contains(entry.lesson, term) ? sum + weight * TITLE_WEIGHT : sum;
    }, 0);
    if (score > (best.get(entry.slug)?.score ?? 0)) best.set(entry.slug, { entry, score });
  }

  const ranked = [...best.values()].sort((a, b) => b.score - a.score);
  const cutoff = (ranked[0]?.score ?? 0) / 2;
  return ranked
    .filter(({ score }) => score >= cutoff)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

export function mountSymptomSearch(root: HTMLElement) {
  const input = root.querySelector('input')!;
  const list = root.querySelector('ul')!;
  const status = root.querySelector('[role=status]')!;
  const empty = root.querySelector<HTMLElement>('[data-empty]')!;
  const suggestions = [...root.querySelectorAll('button')];

  let entries: Promise<SymptomEntry[]> | undefined;
  const loadEntries = () => (entries ??= fetch(root.dataset.symptoms!).then((response) => response.json()));

  let rows = new Map<string, HTMLLIElement>();
  let demoTimer = 0;
  let userTyped = false;

  const resultRow = ({ symptom, slug, lesson, chapter }: SymptomEntry, index: number) => {
    const link = document.createElement('a');
    link.href = lessonHref(slug, root.dataset.lessonUrl!);
    for (const text of [lesson, chapter, symptom]) {
      const cell = document.createElement('span');
      cell.textContent = text;
      link.append(cell);
    }
    const row = document.createElement('li');
    row.toggleAttribute('data-fresh', !rows.has(slug));
    row.dataset.i = String(Math.min(index, 63));
    row.append(link);
    return row;
  };

  const syncSuggestions = () => {
    const query = input.value.trim().toLowerCase();
    suggestions.forEach((button) => {
      const active = Boolean(query) && button.textContent?.trim().toLowerCase() === query;
      button.toggleAttribute('data-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  };

  // `preview` fills the list for a demo query before its typing finishes.
  const update = async (preview?: string) => {
    const query = preview ?? input.value;
    if (preview === undefined) syncSuggestions();
    const results = rankSymptoms(await loadEntries(), query);
    if (preview === undefined ? query !== input.value : userTyped) return;
    rows = new Map(results.map((entry, index) => [entry.slug, resultRow(entry, index)]));
    list.replaceChildren(...rows.values());
    empty.hidden = !query.trim() || results.length > 0;
    if (userTyped) status.textContent = query.trim() ? fill(texts.search.found, { count: results.length }) : '';
  };

  const stopDemo = () => {
    userTyped = true;
    clearTimeout(demoTimer);
    syncSuggestions();
  };

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const typeSuggestion = (index: number, length = 0) => {
    const button = suggestions[index];
    const text = button.textContent!;
    suggestions.forEach((other) => {
      const active = other === button;
      other.toggleAttribute('data-active', active);
      other.setAttribute('aria-pressed', String(active));
    });
    if (reducedMotion) {
      input.value = text;
      update();
      return;
    }
    input.value = text.slice(0, length);
    if (length === 0 && !list.children.length) update(text);
    if (length < text.length) {
      demoTimer = window.setTimeout(typeSuggestion, TYPE_INTERVAL, index, length + 1);
      return;
    }
    update();
    demoTimer = window.setTimeout(typeSuggestion, READ_TIME, (index + 1) % suggestions.length);
  };

  input.addEventListener('input', () => update());
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && input.value) {
      event.preventDefault();
      stopDemo();
      input.value = '';
      update();
    }
  });
  input.addEventListener('focus', () => {
    if (!userTyped) input.value = '';
    stopDemo();
  });
  suggestions.forEach((button) =>
    button.addEventListener('click', () => {
      stopDemo();
      input.value = button.textContent!;
      update();
    }),
  );

  new IntersectionObserver(([entry], observer) => {
    clearTimeout(demoTimer);
    if (userTyped) return observer.disconnect();
    if (!entry.isIntersecting) return;
    typeSuggestion(0);
  }).observe(root);
}
