import type { PixelKit } from './pixel-kit';
import { mountLessonDemo } from './lesson-demo';
import { doneSet, last, onProgress, paintProgress } from './progress';
import { mountPixelCanvas } from './scenes/pixel-canvas';

/** Everything below is in art pixels. One of them covers this many CSS pixels. */
const ART = 2;
const CELL = 112;
const NARROW_CELL = 74;
const NARROW_VIEW = 300;
const WIDEST_CELL = 150;
const FLOOR = 62;
/** From the top of a block to the ground below it, and the size of its label under the ground. */
const BLOCK_TOP = 72;
const LABEL = 40;

const HERO = 34;
const BOSS = 38;
const DOOR = 56;
const HOP = 30;
const HOP_MS = 280;
const TRIP_MS = 900;
const BUMP_MS = 300;
const BUMP_HEIGHT = 16;
const COIN_MS = 520;
const TORCH = 26;
const FIREFLIES = 10;
const HAZE = 'rgb(8 12 20 / 16%)';
const LIGHT = '#ffd27a';
const BOSS_COLOR = '#8d7bd8';

/** Share of the way the camera covers in a second, and how fast a flick dies out. */
const FOLLOW = 0.995;
const GLIDE = 0.02;
const DRAG_SLACK = 6;
/** A finger that rests this long before it lifts leaves the level where it is. */
const REST_MS = 60;

interface Stop {
  kind: 'lesson' | 'project' | 'door';
  link: HTMLAnchorElement;
  slug?: string;
  x: number;
}

interface World {
  id: string;
  theme: string;
  title: string;
  stops: Stop[];
  lessons: string[];
}

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

/**
 * Turns the lessons on the page into levels, one on screen at a time: a block for every lesson, from left to right.
 * `chapters` hold the lesson rows and name their place in data-theme. With data-title they get a heading.
 */
export function mountLessonMap(map: HTMLElement, chapters: HTMLElement[]) {
  const canvas = element('canvas', 'scene');
  canvas.setAttribute('aria-hidden', 'true');
  const track = element('div', 'map-track');
  const card = element('div', 'map-card');
  card.setAttribute('role', 'dialog');
  card.hidden = true;
  map.append(canvas, track, card);

  let done = doneSet();
  let next: Stop;
  let world!: World;
  let width = 0;
  let height = 0;
  let length = 0;
  let camera = 0;
  let speed = 0;
  /** The camera follows the hero until someone drags the level. */
  let follows = true;
  let hero!: Stop;
  let from = 0;
  let started = -Infinity;
  let bumps = false;
  let opened: Stop | undefined;

  // ---- levels ----
  const worlds = chapters.map((chapter, index): World => {
    const rows = [...chapter.querySelectorAll<HTMLElement>('.lesson-row')];
    const { id = '', title = '', theme = 'night' } = chapter.dataset;
    const addStop = (kind: Stop['kind'], href: string, name: string, mark: string, row?: HTMLElement): Stop => {
      const link = element('a', 'map-stop');
      link.href = href;
      link.dataset.kind = kind;
      const block = element('span', 'map-block');
      block.append(element('span', '', mark));
      if (kind !== 'door') link.append(block);
      link.append(element('strong', '', name));
      if (row) link.dataset.lessonSlug = row.dataset.lessonSlug;
      const stop: Stop = { kind, link, slug: row?.dataset.lessonSlug, x: 0 };
      link.addEventListener('click', (event) => {
        if (kind === 'project' || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        if (kind === 'door') return enter(worlds[index + 1]);
        walk(stop, true);
        openCard(stop, row!);
      });
      link.addEventListener('focus', () => {
        if (link.matches(':focus-visible') && stop !== hero) walk(stop, false);
      });
      return stop;
    };
    const stops = rows.map((row, place) =>
      addStop('lesson', row.querySelector('a')!.href, row.querySelector('strong')!.textContent!, String(place + 1), row),
    );
    const project = chapter.querySelector<HTMLAnchorElement>('[data-list-project] a');
    if (project) stops.push(addStop('project', project.href, `Project: ${project.textContent}`, '!'));
    const following = chapters[index + 1]?.dataset;
    if (following) stops.push(addStop('door', `#${following.id}`, `Next: ${following.title}`, ''));
    return { id, theme, title, stops, lessons: rows.map((row) => row.dataset.lessonSlug!) };
  });
  const lessons = worlds.flatMap(({ stops }) => stops.filter(({ kind }) => kind === 'lesson'));
  const worldOf = (stop: Stop) => worlds.find(({ stops }) => stops.includes(stop))!;

  const heading = element('header', 'map-title');
  const previous = element('button', 'map-turn', '←');
  const following = element('button', 'map-turn', '→');
  const name = element('h2', '');
  const count = element('p', '');
  if (worlds.length > 1) {
    const words = element('div', '');
    words.append(name, count);
    heading.append(previous, words, following);
    map.append(heading);
    previous.addEventListener('click', () => enter(worlds[worlds.indexOf(world) - 1]));
    following.addEventListener('click', () => enter(worlds[worlds.indexOf(world) + 1]));
  }

  function enter(target: World, at?: Stop) {
    closeCard();
    world = target;
    const index = worlds.indexOf(world);
    name.textContent = world.title;
    count.dataset.progressCount = world.lessons.join(' ');
    [previous, following].forEach((button, side) => {
      const neighbour = worlds[index + (side ? 1 : -1)];
      button.disabled = !neighbour;
      button.setAttribute('aria-label', neighbour ? `Go to ${neighbour.title}` : 'No more chapters');
    });
    track.replaceChildren(...world.stops.map(({ link }) => link));
    paintProgress(map);
    hero = at ?? world.stops.find(({ slug }) => slug && !done.has(slug)) ?? world.stops[0];
    started = -Infinity;
    follows = true;
    arrange();
    camera = goal();
    track.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    map.dispatchEvent(new CustomEvent('chapter', { detail: world.id }));
  }

  function arrange() {
    width = Math.floor(map.clientWidth / ART);
    height = Math.floor(map.clientHeight / ART);
    if (!width || !world) return;
    const { stops } = world;
    const cell = Math.min(WIDEST_CELL, Math.max(width < NARROW_VIEW ? NARROW_CELL : CELL, width / stops.length));
    length = Math.max(width, cell * stops.length);
    const left = (length - cell * stops.length) / 2;
    stops.forEach((stop, index) => {
      stop.x = Math.round(left + (index + 0.5) * cell);
      Object.assign(stop.link.style, {
        left: `${Math.round(stop.x - cell / 2) * ART}px`,
        top: `${(height - FLOOR - BLOCK_TOP) * ART}px`,
        width: `${Math.floor(cell) * ART}px`,
        height: `${(BLOCK_TOP + LABEL) * ART}px`,
      });
    });
    camera = Math.min(camera, length - width);
    closeCard();
  }

  // ---- hero and camera ----
  const tripMs = () => Math.min(TRIP_MS, (Math.abs(hero.x - from) / CELL) * HOP_MS);

  function pose() {
    const since = performance.now() - started;
    const trip = tripMs();
    if (since >= trip) {
      const rest = since - trip;
      const lift = bumps && rest < BUMP_MS ? Math.sin((rest / BUMP_MS) * Math.PI) * BUMP_HEIGHT : 0;
      return { x: hero.x, lift, face: 1, coin: bumps ? (rest - BUMP_MS / 2) / COIN_MS : 1 };
    }
    const way = since / trip;
    const hops = Math.max(1, Math.round(trip / HOP_MS));
    return { x: from + (hero.x - from) * way, lift: Math.abs(Math.sin(way * hops * Math.PI)) * HOP, face: hero.x < from ? -1 : 1, coin: 1 };
  }

  const limit = (x: number) => Math.min(Math.max(x, 0), length - width);
  const goal = () => limit(pose().x - width / 2);

  let bumping = 0;
  function walk(target: Stop, bump: boolean) {
    from = pose().x;
    hero = target;
    follows = true;
    bumps = bump;
    started = performance.now();
    clearTimeout(bumping);
    if (!bumps) return;
    bumping = window.setTimeout(() => {
      target.link.dataset.bump = '';
      target.link.addEventListener('animationend', () => target.link.removeAttribute('data-bump'), { once: true });
    }, tripMs() + BUMP_MS / 3);
  }

  let drag: { id: number; x: number; camera: number; moved: boolean; at: number } | undefined;
  map.addEventListener('pointerdown', (event) => {
    if (event.button || card.contains(event.target as Node) || heading.contains(event.target as Node)) return;
    drag = { id: event.pointerId, x: event.clientX, camera, moved: false, at: 0 };
    speed = 0;
  });
  map.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const travelled = event.clientX - drag.x;
    if (!drag.moved && Math.abs(travelled) < DRAG_SLACK) return;
    if (!drag.moved) {
      drag.moved = true;
      follows = false;
      map.setPointerCapture(event.pointerId);
      closeCard();
    }
    camera = limit(drag.camera - travelled / ART);
    speed = (-event.movementX / ART) * 60;
    drag.at = performance.now();
  });
  const release = () => {
    if (drag?.moved && performance.now() - drag.at > REST_MS) speed = 0;
    drag = undefined;
  };
  map.addEventListener('pointerup', release);
  map.addEventListener('pointercancel', release);
  track.addEventListener('dragstart', (event) => event.preventDefault());
  map.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || length <= width) return;
    event.preventDefault();
    follows = false;
    closeCard();
    camera = limit(camera + event.deltaX / ART);
  }, { passive: false });

  // ---- drawing ----
  mountPixelCanvas(canvas, (kit) => ({
    update(dt) {
      if (drag?.moved) return;
      if (follows) camera += (goal() - camera) * (1 - (1 - FOLLOW) ** dt);
      else {
        camera = limit(camera + speed * dt);
        speed *= GLIDE ** dt;
      }
    },
    draw: (context) => paintWorld(kit, context),
  }));

  function paintWorld(kit: PixelKit, context: CanvasRenderingContext2D) {
    if (!width || !height) return;
    const time = performance.now() / 1000;
    const line = height - FLOOR;
    const scroll = Math.round(camera);
    const seen = world.stops.filter(({ x }) => x > scroll - CELL && x < scroll + width + CELL);
    const seed = worlds.indexOf(world) + 2;
    // The blocks are page elements, so they move in the same frame as the picture behind them.
    track.style.transform = `translateX(${-scroll * ART}px)`;
    context.save();
    context.scale(ART, ART);
    // Lamps light the scenery only while the camera rests. A camera that is never quite still keeps that from popping in and out.
    kit.world(context, 0, 0, width + 1, height + 1, { theme: world.theme, line, camera: scroll + (performance.now() % 100) / 1e4, seed });
    context.fillStyle = HAZE;
    context.fillRect(0, 0, width + 1, line);
    context.translate(-scroll, 0);

    for (const [index, stop] of seen.entries()) if (stop.slug && done.has(stop.slug)) kit.torch(context, stop.x + TORCH, line, time + index, 1);
    const complete = world.lessons.every((slug) => done.has(slug));
    for (const { kind, x } of seen) {
      if (kind === 'door') {
        if (complete) kit.glow(context, x, line - DOOR / 2, DOOR, LIGHT, 0.5);
        kit.prop(context, complete ? 'doorOpen' : 'door', x, line + 1, DOOR);
      } else if (kind === 'project') {
        const breath = Math.sin(time * 2) * 0.03;
        kit.shadow(context, x, line, 0, 34);
        kit.hero(context, x, line + 1, { h: BOSS, kind: 'brute', color: BOSS_COLOR, sx: 1 - breath, sy: 1 + breath });
      }
    }
    const ground = 640;
    for (let x = Math.floor(scroll / ground) * ground; x < scroll + width; x += ground) kit.platform(context, x, line, ground, FLOOR + 1, { open: true });

    const { x, lift, face, coin } = pose();
    const breath = lift ? 0 : Math.sin(time * 2.4) * 0.03;
    kit.shadow(context, x, line, lift, 24);
    kit.hero(context, x, line + 1 - lift, { h: HERO, color: kit.C.accent, face, air: lift > 2, sx: 1 - breath, sy: 1 + breath });
    if (coin > 0 && coin < 1) kit.prop(context, 'coin', x, line - BLOCK_TOP - Math.sin(coin * Math.PI * 0.6) * 20, 15, { alpha: Math.min(1, (1 - coin) * 3) });
    context.translate(scroll, 0);

    context.fillStyle = LIGHT;
    for (let index = 0; index < FIREFLIES; index++) {
      context.globalAlpha = 0.2 + 0.5 * Math.abs(Math.sin(time * 0.8 + index * 1.7));
      const drift = kit.hash(index, 7) * width + Math.sin(time * 0.4 + index * 2) * 16;
      context.fillRect(Math.round(drift), Math.round(line - 12 - kit.hash(index, 5) * line * 0.6 + Math.sin(time * 0.6 + index) * 8), 1, 1);
    }
    context.restore();
  }

  // ---- card ----
  function closeCard() {
    if (!opened) return;
    const { link } = opened;
    if (card.contains(document.activeElement)) link.focus({ preventScroll: true });
    link.removeAttribute('data-open');
    opened = undefined;
    card.hidden = true;
    card.replaceChildren();
  }

  function openCard(stop: Stop, row: HTMLElement) {
    if (opened === stop) return closeCard();
    closeCard();
    opened = stop;
    stop.link.dataset.open = '';
    const title = element('h3', '', row.querySelector('strong')!.textContent!);
    title.id = 'map-card-title';
    card.setAttribute('aria-labelledby', title.id);
    const tagline = element('p', '');
    tagline.append(...row.querySelector('.row-tagline')!.cloneNode(true).childNodes);
    const start = element('a', 'cta-primary');
    const verb = 'review' in stop.link.dataset ? 'Review' : done.has(stop.slug!) ? 'Play again' : 'Start';
    start.textContent = `${verb} · ${row.querySelector('.row-minutes')!.textContent}`;
    start.href = stop.link.href;
    start.dataset.courseLink = '';
    const close = element('button', 'map-card-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', closeCard);
    card.append(close, title, tagline, start);
    card.hidden = false;
    if (row.dataset.scripts) {
      const media = element('span', 'map-card-media');
      const demo = element('canvas', '');
      Object.assign(demo.dataset, { demo: stop.slug, scripts: row.dataset.scripts, rate: '30' });
      demo.style.background = `center / contain no-repeat url(${row.dataset.poster})`;
      demo.dataset.still = '';
      media.append(demo);
      card.prepend(media);
      mountLessonDemo(demo);
    }
    // The camera is on its way to the hero, so the card goes where the block will be.
    const edge = card.offsetWidth / 2 + DRAG_SLACK * 2;
    const block = (stop.x - limit(stop.x - width / 2)) * ART;
    const x = Math.min(Math.max(block, edge), map.clientWidth - edge);
    const top = (height - FLOOR - BLOCK_TOP) * ART - card.offsetHeight;
    card.style.left = `${x - card.offsetWidth / 2}px`;
    card.style.top = `${Math.max(top, 0)}px`;
    card.style.setProperty('--tip', `${block - x + card.offsetWidth / 2}px`);
    start.focus({ preventScroll: true });
  }

  document.addEventListener('pointerdown', ({ target }) => {
    if (opened && !card.contains(target as Node) && !opened.link.contains(target as Node)) closeCard();
  });

  document.addEventListener('keydown', (event) => {
    if (!map.clientWidth || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape') return closeCard();
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (document.activeElement?.matches('input, select, textarea')) return;
    event.preventDefault();
    closeCard();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const target = world.stops[world.stops.indexOf(hero) + step];
    if (target) {
      walk(target, false);
      target.link.focus({ preventScroll: true });
      return;
    }
    const neighbour = worlds[worlds.indexOf(world) + step];
    if (!neighbour) return;
    enter(neighbour, step > 0 ? neighbour.stops[0] : neighbour.stops.at(-1));
    hero.link.focus({ preventScroll: true });
  });

  // ---- progress ----
  function paint() {
    done = doneSet();
    if (next) next.link.querySelector<HTMLElement>('.map-block')!.removeAttribute('data-tag');
    const place = lessons.findIndex(({ slug }) => slug === last());
    const open = lessons[place] && !done.has(lessons[place].slug!) ? lessons[place] : undefined;
    next = open ?? [...lessons.slice(place + 1), ...lessons].find(({ slug }) => !done.has(slug!)) ?? lessons[0];
    next.link.querySelector<HTMLElement>('.map-block')!.dataset.tag = done.size || last() ? 'Next' : 'Start';
    paintProgress(map);
  }

  paint();
  enter(worldOf(next!), next!);
  onProgress(paint);
  new ResizeObserver(() => {
    arrange();
    camera = follows ? goal() : limit(camera);
  }).observe(map);

  return {
    showChapter(id: string) {
      const target = worlds.find((one) => one.id === id);
      if (target && target !== world) enter(target);
    },
    close: closeCard,
  };
}
