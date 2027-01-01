import { mountAgentCopy } from './agent-copy';
import { mountCodeBlocks } from './code-blocks';
import { mountDemo } from './demo-player';
import { isDone, onProgress, paintProgress, rememberHandbookPlace, savedLessons, saveLesson, setDone } from './progress';
import { words } from './words';

/** From this width the controls of a demo stand beside it, and there is room for its text. */
const WIDE = '(width > 77.5rem)';
/** How far down the window, from 0 to 1, a section has to climb to count as the one being read. */
const READING_LINE = 0.35;
/** Code that is taller than this starts folded. A little more than the fold, so that no fold hides three lines. */
const LONG_CODE = 560;

const { handbook: text } = words;

export function mountHandbook(root: HTMLElement) {
  const slug = root.dataset.slug!;
  rememberHandbookPlace(slug);

  const demo = root.querySelector<HTMLElement>('.demo');
  if (demo) {
    mountDemo(demo).then(() => {
      if (matchMedia(WIDE).matches) demo.querySelector<HTMLDetailsElement>('.demo-help')!.open = true;
    }, console.error);
  }

  mountCodeBlocks(root);
  mountAgentCopy(root);
  foldCode(root);
  nameCells(root);
  mountSave(root.querySelector('[data-save]')!, slug);
  const openTab = mountTabs(root.querySelector('[data-more]')!);
  mountContents(root);

  // A link can point at something that waits in a tab.
  const follow = () => {
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const panel = target && target.closest<HTMLElement>('[role="tabpanel"]');
    if (!panel) return;
    openTab(panel.id);
    root.querySelector('[data-more]')!.scrollIntoView();
  };
  addEventListener('hashchange', follow);
  follow();

  // Reaching the end counts as having read it.
  new IntersectionObserver(([{ isIntersecting }]) => {
    if (isIntersecting && !isDone(slug)) setDone(slug, true);
  }).observe(root.querySelector('[data-page-end]')!);
  const side = root.querySelector<HTMLElement>('.hb-side')!;
  onProgress(() => paintProgress(side));
  paintProgress(side);

  // On a phone the chapter is a strip that scrolls sideways.
  const here = side.querySelector<HTMLElement>('[aria-current]')!;
  const strip = here.closest('ul')!;
  strip.scrollLeft = here.offsetLeft - strip.clientWidth / 4;

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (document.activeElement?.matches('input, select, textarea, canvas, pre, .table-wrap, [role="tab"]')) return;
    const turn = { ArrowRight: root.dataset.next, ArrowLeft: root.dataset.previous }[event.key];
    if (turn) location.assign(turn);
  });
}

function foldCode(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.hb-text .code-block').forEach((block) => {
    if (block.querySelector('pre')!.scrollHeight <= LONG_CODE) return;
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sm hb-code-rest', textContent: text.showAllCode });
    block.classList.add('hb-code-long');
    block.append(button);
    button.addEventListener('click', () => {
      const all = block.classList.toggle('hb-code-all');
      button.textContent = all ? text.showLessCode : text.showAllCode;
      if (!all) block.scrollIntoView();
    });
  });
}

/** On a phone every row of a table is a small list, and each value needs the name of its column. */
function nameCells(root: HTMLElement) {
  root.querySelectorAll('.hb-text table').forEach((table) => {
    const names = [...table.querySelectorAll('thead th')].map((cell) => cell.textContent!);
    table.querySelectorAll('tbody tr').forEach((row) => [...row.children].forEach((cell, index) => cell.setAttribute('data-of', names[index] ?? '')));
  });
}

function mountSave(button: HTMLButtonElement, slug: string) {
  const show = () => {
    const saved = savedLessons().has(slug);
    button.setAttribute('aria-pressed', String(saved));
    button.querySelector('span')!.textContent = saved ? text.saved : text.save;
  };
  button.addEventListener('click', () => {
    saveLesson(slug, !savedLessons().has(slug));
    show();
  });
  show();
}

function mountTabs(more: HTMLElement) {
  const tabs = [...more.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const open = (id: string) =>
    tabs.forEach((tab) => {
      const on = tab.getAttribute('aria-controls') === id;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')!)!.hidden = !on;
      if (on) tab.parentElement!.scrollLeft = tab.offsetLeft - tab.parentElement!.clientWidth / 4;
    });
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => open(tab.getAttribute('aria-controls')!));
    tab.addEventListener('keydown', ({ key }) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
      if (!step) return;
      const next = tabs[(index + step + tabs.length) % tabs.length];
      open(next.getAttribute('aria-controls')!);
      next.focus();
    });
  });
  return open;
}

/** The list beside the text follows the reading. */
function mountContents(root: HTMLElement) {
  const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-toc] a')];
  const targets = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1)))!);
  const light = () => {
    const at = Math.max(0, targets.findLastIndex((target) => target.getBoundingClientRect().top < innerHeight * READING_LINE));
    links.forEach((link, index) => {
      if (index === at) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll', light, { passive: true });
  light();
}
