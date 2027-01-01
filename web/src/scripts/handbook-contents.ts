import { handbookPlace, onProgress, paintProgress, savedLessons } from './progress';
import { fill, words } from './words';

const MAX_HITS = 12;
const COVER_MS = 900;

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase();

/** The contents of the handbook. #part-3 opens the first chapter of a topic, and the id of a chapter opens that one. */
export function mountHandbookContents(root: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const topics = find('[data-topics]');
  const reader = find('[data-reader]');
  const side = find('[data-side]');
  const chapters = [...root.querySelectorAll<HTMLElement>('[data-chapter]')];

  function open() {
    const hash = location.hash.slice(1);
    const part = hash.match(/^part-(\d+)$/)?.[1];
    const chapter = chapters.find(({ id, dataset }) => (part ? dataset.part === part : id === hash));
    const wasOpen = !reader.hidden;
    topics.hidden = Boolean(chapter);
    reader.hidden = !chapter;
    root.classList.toggle('hb-reading', Boolean(chapter));
    chapters.forEach((other) => (other.hidden = other !== chapter));
    if (chapter) {
      side.querySelectorAll<HTMLElement>('li[data-part]').forEach((item) => {
        const here = item.dataset.part === chapter.dataset.part;
        item.querySelector('ul')!.hidden = !here;
        item.querySelector('a')!.toggleAttribute('data-on', here);
      });
      side.querySelector('[aria-current]')?.removeAttribute('aria-current');
      const link = side.querySelector<HTMLAnchorElement>(`a[href="#${chapter.id}"]`)!;
      link.setAttribute('aria-current', 'page');
      // On a phone both lists are strips that scroll sideways.
      for (const shown of [link, side.querySelector<HTMLElement>('[data-on]')!]) {
        const strip = shown.closest('ul')!;
        strip.scrollLeft = shown.offsetLeft - strip.clientWidth / 4;
      }
    }
    if (chapter || wasOpen) scrollTo({ top: 0, behavior: 'instant' });
  }
  addEventListener('hashchange', open);
  // "All topics" has an empty address. Without this the page keeps a lone # and does not always say that it changed.
  find('.hb-back').addEventListener('click', (event) => {
    event.preventDefault();
    history.pushState(null, '', location.pathname);
    open();
  });
  addEventListener('popstate', open);
  open();

  mountSearch(root, chapters);
  mountTopics(topics);

  const place = handbookPlace();
  const last = place && root.querySelector<HTMLElement>(`[data-lesson-slug="${CSS.escape(place)}"]`);
  if (last) {
    const link = find<HTMLAnchorElement>('[data-continue]');
    link.href = last.querySelector('a')!.href;
    link.textContent = fill(words.handbook.continueAt, { name: last.querySelector('b')!.lastChild!.textContent! });
    link.hidden = false;
  }
  onProgress(() => paintProgress(reader));
  paintProgress(reader);
}

function mountSearch(root: HTMLElement, chapters: HTMLElement[]) {
  const box = root.querySelector<HTMLElement>('[data-find]')!;
  const field = box.querySelector('input')!;
  const hits = box.querySelector<HTMLElement>('.hb-hits')!;
  const list = hits.querySelector('ul')!;
  const none = hits.querySelector('p')!;
  const saved = root.querySelector<HTMLButtonElement>('[data-saved]')!;
  let on = 0;

  const pictures = new Map([...root.querySelectorAll<HTMLElement>('.hb-topic[data-part]')].map((topic) => [topic.dataset.part, topic.querySelector('img')!.src]));
  const names = new Map([...root.querySelectorAll<HTMLElement>('.hb-topic[data-part] b')].map((name) => [name.closest<HTMLElement>('[data-part]')!.dataset.part, name.textContent!]));
  const lessons = chapters.flatMap((chapter) =>
    [...chapter.querySelectorAll<HTMLElement>('[data-lesson-slug]')].map((item) => {
      const link = item.querySelector('a')!;
      const [number, name] = item.querySelector('b')!.childNodes;
      const { part } = chapter.dataset;
      return {
        slug: item.dataset.lessonSlug!,
        href: link.href,
        name: name.textContent!,
        place: fill(root.dataset.ofPart!, { number: number.textContent!, part: names.get(part)! }),
        number: number.textContent!,
        picture: item.querySelector('img')?.getAttribute('src') ?? pictures.get(part)!,
        found: fold(name.textContent!),
        about: fold(`${link.dataset.terms} ${item.querySelector('span, q')!.textContent}`),
      };
    }),
  );

  function mark() {
    [...list.children].forEach((item, index) => {
      item.classList.toggle('on', index === on);
      if (index === on) item.scrollIntoView({ block: 'nearest' });
    });
  }

  function show(found: typeof lessons) {
    on = 0;
    list.replaceChildren(
      ...found.map(({ href, name, place, picture }) => {
        const item = document.createElement('li');
        const link = Object.assign(document.createElement('a'), { href });
        const text = document.createElement('span');
        const title = Object.assign(document.createElement('b'), { textContent: name });
        text.append(title, place);
        link.append(Object.assign(new Image(), { src: picture, alt: '' }), text);
        item.append(link);
        return item;
      }),
    );
    none.hidden = found.length > 0;
    hits.hidden = false;
    field.setAttribute('aria-expanded', 'true');
    mark();
  }

  function close() {
    hits.hidden = true;
    field.setAttribute('aria-expanded', 'false');
  }

  function search() {
    const terms = fold(field.value).split(/\s+/).filter(Boolean);
    if (!terms.length) return close();
    const rank = ({ number, found, about }: (typeof lessons)[number]) => {
      if (number === terms[0]) return 0;
      if (terms.every((term) => found.includes(term))) return found.startsWith(terms[0]) ? 1 : 2;
      return terms.every((term) => found.includes(term) || about.includes(term)) ? 3 : 9;
    };
    show(
      lessons
        .map((lesson) => ({ lesson, rank: rank(lesson) }))
        .filter((hit) => hit.rank < 9)
        .sort((a, b) => a.rank - b.rank)
        .slice(0, MAX_HITS)
        .map(({ lesson }) => lesson),
    );
  }

  field.addEventListener('input', search);
  field.addEventListener('focus', search);
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') return close();
    if (event.key === 'Enter') return list.querySelector<HTMLAnchorElement>('.on a')?.click();
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !list.childElementCount) return;
    event.preventDefault();
    on = (on + step + list.childElementCount) % list.childElementCount;
    mark();
  });
  document.addEventListener('pointerdown', ({ target }) => {
    if (!box.contains(target as Node) && target !== saved) close();
  });

  const kept = savedLessons();
  saved.hidden = !lessons.some(({ slug }) => kept.has(slug));
  saved.addEventListener('click', () => (hits.hidden ? show(lessons.filter(({ slug }) => kept.has(slug))) : close()));
}

/** A topic comes alive under the pointer. Its picture is the first frame of the clip, so the start is not a cut. */
function mountTopics(topics: HTMLElement) {
  if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
  topics.querySelectorAll<HTMLElement>('.hb-topic').forEach((topic) => {
    const video = topic.querySelector('video');
    const covers = [...topic.querySelectorAll('img')];
    let at = 0;
    let timer = 0;
    const turn = () => {
      at = (at + 1) % covers.length;
      covers.forEach((cover, index) => cover.classList.toggle('on', index === at));
    };
    const start = () => {
      clearInterval(timer);
      if (!video) {
        turn();
        timer = window.setInterval(turn, COVER_MS);
        return;
      }
      video.src ||= video.dataset.src!;
      video.play().then(() => video.setAttribute('data-ready', ''), () => {});
    };
    const stop = () => {
      clearInterval(timer);
      if (!video) return;
      video.removeAttribute('data-ready');
      video.pause();
      video.currentTime = 0;
    };
    topic.addEventListener('pointerenter', start);
    topic.addEventListener('focus', start);
    topic.addEventListener('pointerleave', stop);
    topic.addEventListener('blur', stop);
  });
}
