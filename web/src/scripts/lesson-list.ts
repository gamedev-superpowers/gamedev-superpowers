import { mountLessonMap } from './lesson-map';
import { doneSet, last, leavePath, lessonsView, lessonStatus, onProgress, paintProgress, rememberLessonsView } from './progress';

/** Chapters that were split up, and the one that got most of their lessons. public/_redirects has the same for their sources. */
const MOVED: Record<string, string> = { art: 'composition', 'design-problems': 'design', 'play-history': 'history', retro: 'art2d' };

export function mountLessonList(root: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const rows = [...root.querySelectorAll<HTMLElement>('.lesson-row')];
  const chapters = [...root.querySelectorAll<HTMLElement>('[data-list-chapter]')];
  const areas = [...root.querySelectorAll<HTMLElement>('[data-list-area]')];
  const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-chapter-link]')];
  const consoles = [...root.querySelectorAll<HTMLElement>('[data-list-consoles] li')];
  const search = find<HTMLInputElement>('[data-list-search]');
  const jump = find<HTMLSelectElement>('[data-list-jump]');
  const level = find<HTMLSelectElement>('[data-list-level]');
  const show = find<HTMLSelectElement>('[data-list-show]');
  const start = find<HTMLAnchorElement>('[data-course-start]');
  const choices = [...root.querySelectorAll<HTMLButtonElement>('[data-view-choice]')];
  let map: ReturnType<typeof mountLessonMap> | undefined;

  const shows: Record<string, (row: HTMLElement) => boolean> = {
    todo: (row) => !doneSet().has(row.dataset.lessonSlug!),
    mastered: (row) => lessonStatus(row.dataset.lessonSlug!) === 'mastered',
    review: (row) => lessonStatus(row.dataset.lessonSlug!) === 'review',
    deep: (row) => 'deep' in row.dataset,
  };

  function filter() {
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtering = terms.length > 0 || Boolean(level.value || show.value);
    let count = 0;
    // The map has no filters. Searching shows the list, and clearing the search brings the map back.
    const view = filtering ? 'list' : lessonsView();
    root.dataset.view = view;
    choices.forEach((choice) => choice.setAttribute('aria-pressed', String(choice.dataset.viewChoice === view)));
    if (view === 'map' && !map) {
      const place = find('[data-lesson-map]');
      place.addEventListener('chapter', (event) => {
        const id = (event as CustomEvent<string>).detail;
        jump.value = id;
        if (map) history.replaceState(null, '', `#${id}`);
      });
      map = mountLessonMap(place, chapters);
    }
    if (view === 'list') map?.close();
    rows.forEach((row) => {
      const match =
        terms.every((term) => row.dataset.search!.includes(term)) &&
        (!level.value || row.dataset.levelId === level.value) &&
        (!show.value || shows[show.value](row));
      row.hidden = !match;
      if (match) count++;
    });
    // Consoles answer words only: a level or a progress filter is about lessons.
    const named = terms.join('').length > 1 && !level.value && !show.value;
    consoles.forEach((item) => (item.hidden = !(named && terms.every((term) => item.dataset.search!.includes(term)))));
    find('[data-list-consoles]').hidden = consoles.every((item) => item.hidden);
    chapters.forEach((chapter) => (chapter.hidden = !chapter.querySelector('.lesson-row:not([hidden])')));
    areas.forEach((area) => (area.hidden = !area.querySelector('[data-list-chapter]:not([hidden])')));
    links.forEach((link) => (link.parentElement!.hidden = document.getElementById(link.dataset.chapterLink!)!.hidden));
    root.querySelectorAll<HTMLElement>('[data-list-project]').forEach((line) => (line.hidden = filtering));
    find('[data-list-empty]').hidden = count > 0;
    find('[data-list-count]').textContent = filtering ? `${count} of ${rows.length}` : '';

    const query = new URLSearchParams();
    if (level.value) query.set('level', level.value);
    if (show.value) query.set('show', show.value);
    history.replaceState(null, '', `${location.pathname}${query.size ? `?${query}` : ''}${location.hash}`);
  }

  function paint() {
    paintProgress(root);
    const done = doneSet();
    const from = rows.findIndex((row) => row.dataset.lessonSlug === last()) + 1;
    const next = [...rows.slice(from), ...rows].find((row) => !done.has(row.dataset.lessonSlug!));
    const { href } = (next ?? rows[0]).querySelector('a')!;
    start.href = href;
    start.firstElementChild!.textContent = done.size ? 'Continue in order' : 'Go through them in order';
  }

  function openSearch() {
    if (root.dataset.view === 'map') find('[data-view-choice="list"]').click();
    search.focus();
  }

  function goTo(id: string) {
    history.replaceState(null, '', `#${id}`);
    if (root.dataset.view === 'map') map!.showChapter(id);
    else document.getElementById(id)?.scrollIntoView();
  }

  const query = new URLSearchParams(location.search);
  const choose = (select: HTMLSelectElement, value: string | null) => {
    if ([...select.options].some((option) => option.value === value)) select.value = value!;
  };
  choose(level, query.get('level'));
  choose(show, query.get('show'));

  search.addEventListener('input', filter);
  level.addEventListener('change', filter);
  show.addEventListener('change', filter);
  jump.addEventListener('change', () => {
    if (jump.value) goTo(jump.value);
  });
  choices.forEach((choice) =>
    choice.addEventListener('click', () => {
      rememberLessonsView(choice.dataset.viewChoice as 'map' | 'list');
      search.value = level.value = show.value = '';
      filter();
    }),
  );
  find('[data-list-clear]').addEventListener('click', () => {
    search.value = level.value = show.value = '';
    filter();
  });
  // Opened from here, a lesson leads to the next one in the course, not along a study path.
  root.addEventListener('click', ({ target }) => {
    if ((target as Element).closest('.lesson-row a, [data-course-start], [data-course-link]')) leavePath();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.matches('input, select, textarea')) return;
    event.preventDefault();
    openSearch();
  });

  const reading = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        links.forEach((link) => link.toggleAttribute('data-current', link.dataset.chapterLink === target.id));
      }),
    { rootMargin: '-25% 0px -70%' },
  );
  chapters.forEach((chapter) => reading.observe(chapter));

  onProgress(() => {
    paint();
    filter();
  });
  paint();
  filter();
  const asked = location.hash.slice(1);
  if (asked === 'search') openSearch();
  else if (asked in MOVED) goTo(MOVED[asked]);
  else if (asked) map?.showChapter(asked);
}
