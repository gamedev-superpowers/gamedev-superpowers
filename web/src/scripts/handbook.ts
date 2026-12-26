import type { HandbookPayload } from '../pages/handbook.json';
import { mountCodeBlocks } from './code-blocks';
import { mountDemo } from './demo-player';
import { doneSet, isDone, onProgress, paintProgress, rememberHandbookPlace, setDone } from './progress';
import { mountStageBanner } from './scenes/stage-banner';

/** From this width the sidebar stands beside the text. Below, it opens as a panel. */
const WIDE = matchMedia('(width >= 64rem)');
/** How far down the window, from 0 to 1, a section has to climb to count as the one being read. */
const READING_LINE = 0.3;

export function mountHandbook(root: HTMLElement) {
  const { slug } = root.dataset;
  const nav = root.querySelector<HTMLElement>('[data-handbook-nav]')!;

  mountNav(nav).catch(console.error);
  mountPage(root, slug!);

  // An open panel would stay on top of the layout that has room for it.
  WIDE.addEventListener('change', () => root.querySelectorAll<HTMLElement>('[popover]').forEach((panel) => panel.hidePopover()));
}

async function mountNav(nav: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => nav.querySelector<T>(selector)!;
  const list = find('[data-nav-list]');
  const field = find<HTMLInputElement>('[data-find]');
  const results = find('[data-results]');
  const found = results.querySelector('ol')!;

  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.matches('input, select, textarea')) return;
    event.preventDefault();
    if (!WIDE.matches) nav.showPopover();
    field.focus();
  });

  const { chapters }: HandbookPayload = await (await fetch(nav.dataset.catalog!)).json();

  const pageUrl = (slug: string) => `${nav.dataset.base}${slug}/`;

  function lessonItem({ slug, name }: { slug: string; name: string }, chapter: string) {
    const item = document.createElement('li');
    item.dataset.lessonSlug = slug;
    const link = document.createElement('a');
    link.href = pageUrl(slug);
    const place = document.createElement('small');
    place.textContent = chapter;
    link.append(name, place);
    item.append(link);
    return item;
  }

  function paint() {
    paintProgress(nav);
    const done = doneSet();
    for (const { id, lessons } of chapters) {
      const row = find<HTMLAnchorElement>(`[data-chapter="${id}"]`);
      const count = lessons.filter(({ slug }) => done.has(slug)).length;
      row.querySelector('[data-chapter-count]')!.textContent = count === lessons.length ? '✓' : count ? `${count}/${lessons.length}` : String(lessons.length);
      row.href = pageUrl((lessons.find(({ slug }) => !done.has(slug)) ?? lessons[0]).slug);
    }
  }

  function search() {
    const terms = field.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    results.hidden = terms.length === 0;
    find('[data-chapters]').hidden = terms.length > 0;
    if (!terms.length) return;
    const has = (text: string) => terms.every((term) => text.includes(term));
    const all = chapters.flatMap((chapter) => chapter.lessons.map((lesson) => ({ lesson, chapter: chapter.title, name: lesson.name.toLowerCase() })));
    const byName = all.filter(({ name }) => has(name));
    const byTerm = all.filter(({ name, lesson, chapter }) => !has(name) && has(`${name} ${lesson.terms} ${chapter.toLowerCase()}`));
    found.replaceChildren(...[...byName, ...byTerm].map(({ lesson, chapter }) => lessonItem(lesson, chapter)));
    find('[data-no-results]').hidden = found.childElementCount > 0;
    list.scrollTop = 0;
    paintProgress(found);
  }

  field.addEventListener('input', search);
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') found.querySelector('a')?.click();
    if (event.key !== 'Escape' || !field.value) return;
    event.preventDefault();
    field.value = '';
    search();
  });
  onProgress(paint);
  paint();
  if (field.value) search();
}

function mountPage(root: HTMLElement, slug: string) {
  const sections = [...root.querySelectorAll<HTMLElement>('[data-section]')];
  const toc = root.querySelector<HTMLElement>('[data-toc]')!;
  const links = [...toc.querySelectorAll<HTMLAnchorElement>('ol a')];
  const demo = root.querySelector<HTMLElement>('.demo');

  rememberHandbookPlace(slug);
  mountStageBanner(root.querySelector('.page-opening canvas')!);
  mountCodeBlocks(root);
  if (demo) mountDemo(demo).catch(console.error);

  // The section on screen is lit in the list.
  const modeLink = root.querySelector<HTMLAnchorElement>('[data-mode-link]')!;
  const light = (id: string) => {
    // Switching to the steps opens the same section.
    modeLink.hash = id === sections[0].id ? '' : id;
    links.forEach((link) => {
      if (link.hash === `#${id}`) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  const watcher = new IntersectionObserver(
    () => light((sections.findLast((section) => section.getBoundingClientRect().top < innerHeight * READING_LINE) ?? sections[0]).id),
    { rootMargin: `0px 0px ${(READING_LINE - 1) * 100}%` },
  );
  sections.forEach((section) => watcher.observe(section));
  toc.addEventListener('click', ({ target }) => {
    if (!WIDE.matches && (target as Element).closest('a')) toc.hidePopover();
  });

  const meter = toc.querySelector<HTMLProgressElement>('[data-read-meter]')!;
  const end = root.querySelector<HTMLElement>('[data-page-end]')!;
  const measure = () => {
    const top = (element: HTMLElement) => element.getBoundingClientRect().top + scrollY;
    const from = Math.max(0, top(sections[0]) - innerHeight * READING_LINE);
    const length = top(end) - innerHeight - from;
    meter.value = length > 0 ? (scrollY - from) / length : 1;
  };
  addEventListener('scroll', measure, { passive: true });
  measure();

  // Reaching the end counts as having read it.
  new IntersectionObserver(([{ isIntersecting }]) => {
    if (isIntersecting && !isDone(slug)) setDone(slug, true);
  }).observe(end);

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (document.activeElement?.matches('input, select, textarea, canvas, pre, .table-wrap')) return;
    const turn = { ArrowRight: '[data-next]', ArrowLeft: '[data-previous]' }[event.key];
    if (turn) root.querySelector<HTMLAnchorElement>(turn)?.click();
  });
}
