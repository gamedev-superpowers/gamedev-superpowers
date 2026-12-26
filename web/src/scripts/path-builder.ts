import type { LearnPayload } from '../lib/learn';
import { esc } from './html';
import { doneSet, followPath, onProgress } from './progress';

const STORE = 'gfg.customPath';
const MOST_RESULTS = 12;

interface CustomPath {
  name: string;
  lessons: string[];
}

export async function mountPathBuilder(root: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const response = await fetch(root.dataset.catalog!);
  if (!response.ok) throw new Error(`Failed to load ${root.dataset.catalog}: ${response.status}`);
  const catalog = (await response.json()) as LearnPayload;
  const lessons = new Map(catalog.lessons.map((lesson) => [lesson.slug, lesson]));
  const ready = JSON.parse(find('[data-ready-paths]').textContent!) as Record<string, CustomPath>;

  const search = find<HTMLInputElement>('[data-builder-search]');
  const chapter = find<HTMLSelectElement>('[data-builder-chapter]');
  const results = find('[data-builder-results]');
  const name = find<HTMLInputElement>('[data-builder-name]');
  const list = find('[data-builder-list]');
  const start = find<HTMLAnchorElement>('[data-builder-start]');
  const status = find('[data-builder-status]');

  const known = (slugs: unknown) =>
    Array.isArray(slugs) ? [...new Set(slugs.map((slug) => String(slug).trim()))].filter((slug) => lessons.has(slug)) : [];

  function load(): CustomPath {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Partial<CustomPath> | null;
      return { name: typeof saved?.name === 'string' ? saved.name : '', lessons: known(saved?.lessons) };
    } catch {
      return { name: '', lessons: [] };
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(path));
    } catch {
      // Storage blocked: the path lasts until the page closes.
    }
  }

  let path = load();
  let undo: CustomPath | undefined;

  // A shared link or a ready path replaces what is here, so the earlier one stays one click away.
  function replaceWith(next: CustomPath, message: string) {
    undo = path.lessons.length && path.lessons.join() !== next.lessons.join() ? path : undefined;
    path = next;
    save();
    say(message, undo && 'Bring back the one I had');
  }

  function say(message: string, undoLabel?: string) {
    status.textContent = message;
    if (!undoLabel) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'learn-quiet';
    button.textContent = undoLabel;
    button.addEventListener('click', () => {
      path = undo!;
      save();
      paint();
      say('');
    });
    status.append(' ', button);
  }

  function paintResults() {
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = catalog.lessons
      .filter(({ slug, searchText }) => !path.lessons.includes(slug) && terms.every((term) => searchText.includes(term)))
      .slice(0, MOST_RESULTS);
    results.innerHTML =
      matches
        .map(
          (lesson) => `<li><button type="button" data-add="${esc(lesson.slug)}">
            <span><strong>${esc(lesson.name)}</strong><small>${esc(lesson.chapter)} · ${lesson.minutes} min</small></span>
            <span aria-hidden="true">+</span><span class="visually-hidden">Add</span>
          </button></li>`,
        )
        .join('') || '<li class="builder-empty">No lesson matches. Try another word.</li>';
  }

  function paintPlan() {
    if (name.value !== path.name) name.value = path.name;
    const done = doneSet();
    const next = path.lessons.find((slug) => !done.has(slug)) ?? path.lessons[0];
    find('[data-builder-empty]').hidden = path.lessons.length > 0;
    find('[data-builder-actions]').hidden = !path.lessons.length;
    if (next) start.href = `${catalog.lessonBaseUrl}${next}/`;
    list.innerHTML = path.lessons
      .map((slug, index) => {
        const lesson = lessons.get(slug)!;
        const label = esc(lesson.name);
        return `<li>
          <span class="builder-number">${done.has(slug) ? '✓' : index + 1}</span>
          <span><strong>${label}</strong><small>${esc(lesson.chapter)} · ${lesson.minutes} min</small></span>
          <button type="button" data-move="${index}" data-by="-1" aria-label="Move ${label} up" ${index ? '' : 'disabled'}>↑</button>
          <button type="button" data-move="${index}" data-by="1" aria-label="Move ${label} down" ${index < path.lessons.length - 1 ? '' : 'disabled'}>↓</button>
          <button type="button" data-remove="${index}" aria-label="Remove ${label}">×</button>
        </li>`;
      })
      .join('');
  }

  function paint() {
    paintResults();
    paintPlan();
  }

  function change(edit: () => void) {
    edit();
    save();
    paint();
    say('');
  }

  search.addEventListener('input', paintResults);
  name.addEventListener('input', () => {
    path.name = name.value;
    save();
  });
  chapter.addEventListener('change', () => {
    const picked = catalog.chapters.find(({ id }) => id === chapter.value);
    if (picked) change(() => (path.lessons = [...new Set([...path.lessons, ...picked.lessons])]));
    chapter.value = '';
  });
  results.addEventListener('click', ({ target }) => {
    const slug = (target as Element).closest<HTMLElement>('[data-add]')?.dataset.add;
    if (slug) change(() => path.lessons.push(slug));
  });
  list.addEventListener('click', ({ target }) => {
    const button = (target as Element).closest<HTMLElement>('button');
    if (!button) return;
    if (button.dataset.remove) return change(() => path.lessons.splice(Number(button.dataset.remove), 1));
    const from = Number(button.dataset.move);
    const to = from + Number(button.dataset.by);
    change(() => path.lessons.splice(to, 0, ...path.lessons.splice(from, 1)));
    list.querySelector<HTMLElement>(`[data-move="${to}"][data-by="${button.dataset.by}"]`)?.focus();
  });
  find('[data-builder-clear]').addEventListener('click', () => {
    replaceWith({ name: '', lessons: [] }, 'Path cleared.');
    paint();
  });
  find('[data-builder-share]').addEventListener('click', async () => {
    const link = new URL(root.dataset.page!, location.href);
    link.searchParams.set('path', path.lessons.join(','));
    if (path.name.trim()) link.searchParams.set('name', path.name.trim());
    try {
      await navigator.clipboard.writeText(link.href);
      say('Link copied.');
    } catch {
      history.replaceState(null, '', link);
      say('Copy the link from the address bar.');
    }
  });
  start.addEventListener('click', () =>
    followPath({ name: path.name.trim() || 'My path', url: root.dataset.page!, lessons: path.lessons.map((slug) => lessons.get(slug)!) }),
  );
  onProgress(paintPlan);

  const query = new URLSearchParams(location.search);
  const shared = known(query.get('path')?.split(','));
  const from = ready[query.get('from') ?? ''];
  if (shared.length) replaceWith({ name: query.get('name')?.trim() || 'Shared path', lessons: shared }, 'Opened from a link.');
  else if (from) replaceWith({ name: `${from.name}, my way`, lessons: known(from.lessons) }, `Started from “${from.name}”.`);
  if (query.size) history.replaceState(null, '', root.dataset.page!);
  paint();
}
