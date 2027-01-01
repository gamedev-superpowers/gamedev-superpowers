import type { SearchEntry } from '../pages/search.json';
import { doneSet, followPath, isDone, onProgress, paintProgress, setDone, type StudyPath } from './progress';
import { rank, searchTerms } from './search-rank';
import { fill, words } from './words';

/** Passing over a row on the way to another one does not change the picture. */
const PEEK_MS = 70;
const MAX_HITS = 7;

export function mountCoursePage(root: HTMLElement) {
  const course = JSON.parse(root.querySelector('[data-course-data]')!.textContent!) as Omit<StudyPath, 'following'>;
  const route = root.querySelector<HTMLElement>('[data-course-route]')!;
  const start = root.querySelector<HTMLAnchorElement>('[data-course-start]')!;
  const place = root.querySelector<HTMLElement>('[data-course-place]')!;
  const meter = root.querySelector('progress')!;
  const about = place.textContent;
  const rows = [...route.querySelectorAll<HTMLLIElement>('li')];
  const linkOf = (slug: string) => rows.find((row) => row.dataset.lessonSlug === slug)!.querySelector('a')!;

  const paint = () => {
    paintProgress(root);
    const done = doneSet();
    const next = course.lessons.find(({ slug }) => !done.has(slug));
    const started = course.lessons.some(({ slug }) => done.has(slug));
    for (const row of rows) {
      const slug = row.dataset.lessonSlug!;
      row.toggleAttribute('data-now', started && slug === next?.slug);
      row.querySelector('button')!.setAttribute('aria-pressed', String(done.has(slug)));
    }
    meter.hidden = !started;
    start.href = linkOf((next ?? course.lessons[0]).slug).href;
    start.firstElementChild!.textContent = !next ? words.course.again : started ? words.course.continue : words.course.start;
    place.textContent = !next ? words.course.finished : started ? fill(words.course.next, { name: next.name }) : about;
  };

  start.addEventListener('click', () => followPath(course));
  route.addEventListener('click', ({ target }) => {
    followPath(course);
    const slug = (target as Element).closest('button')?.closest('li')!.dataset.lessonSlug;
    if (slug) setDone(slug, !isDone(slug));
  });
  onProgress(paint);
  paint();

  for (const row of root.querySelectorAll<HTMLElement>('[data-course-row]')) {
    const current = row.querySelector<HTMLElement>('[aria-current]');
    if (current) row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }
  mountPeek(route, root.querySelector<HTMLElement>('[data-course-peek]')!);
  mountFind(root.querySelector<HTMLElement>('[data-course-find]')!);
}

/** Pointing at a lesson shows its picture over the one of the course, or its line when it has no picture. */
function mountPeek(route: HTMLElement, box: HTMLElement) {
  let shown: HTMLLIElement | null = null;
  let wait = 0;

  const show = async (row: HTMLLIElement) => {
    let view: HTMLElement = document.createElement('p');
    if (row.dataset.still) {
      const picture = new Image();
      picture.src = row.dataset.still;
      try {
        await picture.decode();
      } catch {
        return;
      }
      view = picture;
    } else view.textContent = row.querySelector('a > span')!.textContent;
    if (shown !== row) return;
    box.replaceChildren(view);
    box.dataset.on = '';
  };

  route.addEventListener('pointerover', ({ target, pointerType }) => {
    const row = (target as Element).closest('li');
    if (!row || row === shown || pointerType !== 'mouse') return;
    shown = row;
    clearTimeout(wait);
    wait = window.setTimeout(() => void show(row), PEEK_MS);
  });
  route.addEventListener('pointerleave', () => {
    clearTimeout(wait);
    shown = null;
    delete box.dataset.on;
  });
}

function mountFind(root: HTMLElement) {
  const input = root.querySelector('input')!;
  const list = root.querySelector<HTMLElement>('[role=listbox]')!;
  let courses: Promise<SearchEntry[]> | undefined;
  let active = 0;

  const options = () => [...list.querySelectorAll<HTMLAnchorElement>('a')];
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  };
  const point = (index: number) => {
    const all = options();
    active = all.length ? (index + all.length) % all.length : 0;
    all.forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
    all[active]?.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', all[active]?.id ?? '');
  };
  const row = ({ name, note, url }: SearchEntry, index: number) => {
    const link = document.createElement('a');
    Object.assign(link, { href: url, id: `course-hit-${index}`, tabIndex: -1 });
    link.setAttribute('role', 'option');
    const picture = new Image();
    picture.src = `${input.dataset.pictures}${new URL(link.href).pathname.split('/').at(-2)}.webp`;
    picture.alt = '';
    const text = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = name;
    text.append(title, note);
    link.append(picture, text);
    return link;
  };

  const update = async () => {
    const query = input.value.trim();
    if (!query) return close();
    courses ??= fetch(input.dataset.entries!)
      .then((response) => response.json())
      .then((entries: SearchEntry[]) => entries.filter(({ kind }) => kind === 'path'));
    const found = rank(await courses, searchTerms(query.toLowerCase())).slice(0, MAX_HITS);
    if (query !== input.value.trim()) return;
    if (found.length) list.replaceChildren(...found.map(({ entry }, index) => row(entry, index)));
    else list.textContent = words.course.none;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    point(0);
  };

  input.addEventListener('input', () => void update().catch(console.error));
  input.addEventListener('focus', () => void update().catch(console.error));
  input.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === 'Escape') close();
    else if (event.key === 'Enter') options()[active]?.click();
    else if (step) point(active + step);
    else return;
    event.preventDefault();
  });
  root.addEventListener('focusout', ({ relatedTarget }) => {
    if (!root.contains(relatedTarget as Node | null)) close();
  });
}
