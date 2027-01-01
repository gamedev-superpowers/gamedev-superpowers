import { fill, words } from './words';

export interface LibraryStory {
  title: string;
  kind: string;
  url: string;
  problem: string;
  trick: string;
  price: string;
  play: [name: string, url: string, still: string][];
}

export interface LibraryGame {
  cover: string;
  game: string;
  studio: string;
  stories: LibraryStory[];
}

export interface LibraryLaunch {
  slug: string;
  game: string;
  studio: string;
  cover: string;
  total: string;
  url: string;
  clip: string;
  play: string;
  catch: string;
  steal: string;
  points: [date: string, total: number, event: string][];
}

export interface LibraryConsole {
  slug: string;
  name: string;
  url: string;
  year: number;
  where: string;
  price: string;
  sold: number | null;
  line: string;
  cpu: string;
  ram: string;
  show: string;
  src: string;
  w: number;
  h: number;
}

export interface LibraryPerson {
  slug: string;
  name: string;
  url: string;
  role: string;
  known: string;
  craft: string;
  pic: string;
  work: boolean;
}

export interface LibraryBook {
  title: string;
  shortTitle: string;
  by: string;
  shortBy: string;
  year: string;
  url: string;
  blurb: string;
  look: 'dark' | 'red' | 'grey' | 'cream';
  learn: [name: string, url: string, still: string][];
}

export type LibraryFindRow = [title: string, subtitle: string, url: string, picture: string, fit?: boolean];

export interface LibraryData {
  tag: string;
  coversBase: string;
  footageBase: string;
  games: LibraryGame[];
  launches: LibraryLaunch[];
  consoles: LibraryConsole[];
  people: LibraryPerson[];
  books: LibraryBook[];
  find: LibraryFindRow[];
}

const esc = (text: string) => text.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase();

export function mountLibrary(root: HTMLElement) {
  const data = JSON.parse(root.querySelector('[data-library-data]')!.textContent!) as LibraryData;
  const text = words.library;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cover = (slug: string) => `${data.coversBase}${slug}.webp`;
  const num = (value: number) => value.toLocaleString(data.tag);

  mountRooms(root);
  mountSearch(root, data, text.nothingFound, cover);
  mountGames(root, data.games, text, cover);
  mountLaunches(root, data, text, cover, num, still);
  mountConsoles(root, data.consoles, text, data.tag, num, still);
  mountBroken(root, still);
  mountPeople(root, data.people);
  mountBooks(root, data.books, text);
}

function mountRooms(root: HTMLElement) {
  const bar = root.querySelector<HTMLElement>('.lib-switch')!;
  const rooms = [...root.querySelectorAll<HTMLElement>('[data-room]')];
  const links = [...bar.querySelectorAll<HTMLAnchorElement>('a')];

  const show = (resetScroll: boolean) => {
    const key = location.hash.slice(1);
    const room = rooms.find((item) => item.dataset.room === key) ?? rooms[0];
    for (const item of rooms) item.hidden = item !== room;
    for (const link of links) {
      const current = link.hash.slice(1) === room.dataset.room;
      if (current) {
        link.setAttribute('aria-current', 'page');
        const track = link.parentElement;
        if (track) track.scrollLeft = Math.max(0, link.offsetLeft - 60);
      } else {
        link.removeAttribute('aria-current');
      }
    }
    if (resetScroll) scrollTo({ top: 0, behavior: 'instant' });
    dispatchEvent(new Event('resize'));
  };

  addEventListener('hashchange', () => show(true));
  show(false);
}

function mountSearch(
  root: HTMLElement,
  data: LibraryData,
  nothingFound: string,
  cover: (slug: string) => string,
) {
  const input = root.querySelector<HTMLInputElement>('#lib-q')!;
  const hits = root.querySelector<HTMLUListElement>('#lib-hits')!;
  const rows = data.find.map((row) => ({ row, a: fold(row[0]), b: fold(row[1]) }));
  let active = 0;

  const mark = () => {
    const items = [...hits.querySelectorAll<HTMLLIElement>('li')];
    items.forEach((li, index) => {
      li.classList.toggle('is-on', index === active);
      if (index === active) li.scrollIntoView({ block: 'nearest' });
    });
  };

  const close = () => {
    hits.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  };

  const show = () => {
    const terms = fold(input.value).split(/\s+/).filter(Boolean);
    active = 0;
    if (!terms.length) return close();
    const score = (item: (typeof rows)[number]) =>
      terms.every((word) => item.a.includes(word))
        ? item.a.startsWith(terms[0]) ? 0 : 1
        : terms.every((word) => item.a.includes(word) || item.b.includes(word)) ? 2 : 9;
    const found = rows
      .map((item) => [score(item), item.row] as const)
      .filter(([rank]) => rank < 9)
      .sort((x, y) => x[0] - y[0])
      .slice(0, 12);

    hits.innerHTML = found.length
      ? found
          .map(([, [title, sub, href, pic, fit]]) => {
            const media = pic
              ? `<img${fit ? ' class="is-fit"' : ''} src="${esc(fit ? pic : cover(pic))}" alt="">`
              : '<i></i>';
            return `<li><a href="${esc(href)}">${media}<span><b>${esc(title)}</b>${esc(sub)}</span></a></li>`;
          })
          .join('')
      : `<p>${esc(nothingFound)}</p>`;
    hits.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    mark();
  };

  input.addEventListener('input', show);
  input.addEventListener('focus', show);
  input.addEventListener('keydown', (event) => {
    const count = hits.querySelectorAll('li').length;
    if (event.key === 'Escape') return close();
    if (event.key === 'Enter') {
      hits.querySelector<HTMLAnchorElement>('.is-on a')?.click();
      return;
    }
    const delta = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (delta && count) {
      event.preventDefault();
      active = (active + delta + count) % count;
      mark();
    }
  });
  document.addEventListener('pointerdown', (event) => {
    if (!(event.target as Element).closest('.lib-find')) close();
  });
}

function mountGames(
  root: HTMLElement,
  games: LibraryGame[],
  text: typeof words.library,
  cover: (slug: string) => string,
) {
  const room = root.querySelector<HTMLElement>('[data-room="built"]')!;
  const wall = room.querySelector<HTMLUListElement>('.lib-wall')!;
  const more = room.querySelector<HTMLButtonElement>('#lib-more-games')!;
  const dialog = room.querySelector<HTMLDialogElement>('.lib-look')!;
  const pills = [...room.querySelectorAll<HTMLButtonElement>('.lib-kinds button')];
  const coverEl = dialog.querySelector<HTMLImageElement>('#t-cover')!;
  const gameEl = dialog.querySelector<HTMLElement>('#t-game')!;
  const othersEl = dialog.querySelector<HTMLElement>('#t-others')!;
  const titleEl = dialog.querySelector<HTMLElement>('#t-title')!;
  const problemEl = dialog.querySelector<HTMLElement>('#t-problem')!;
  const trickEl = dialog.querySelector<HTMLElement>('#t-trick')!;
  const priceEl = dialog.querySelector<HTMLElement>('#t-price')!;
  const playEl = dialog.querySelector<HTMLElement>('#t-play')!;
  const goEl = dialog.querySelector<HTMLAnchorElement>('#t-go')!;
  const taleEl = dialog.querySelector<HTMLElement>('.lib-tale')!;
  const navButtons = [...dialog.querySelectorAll<HTMLButtonElement>('[data-go]')];

  let kind = '';
  let rows = 3;
  let shown: LibraryGame[] = [];
  let at = 0;
  let nth = 0;

  const storiesOf = (game: LibraryGame) => game.stories.filter((story) => !kind || story.kind === kind);
  const cols = () => Math.max(1, getComputedStyle(wall).gridTemplateColumns.split(' ').length);

  const lay = () => {
    shown = games.filter((game) => storiesOf(game).length > 0);
    const limit = cols() * rows;
    wall.innerHTML = shown
      .slice(0, limit)
      .map((game, index) => {
        const list = storiesOf(game);
        const extra = list.length - 1;
        const note = extra > 0
          ? `<span>${esc(extra === 1 ? text.moreStory : fill(text.moreStories, { count: extra }))}</span>`
          : '';
        return `<li><button type="button" data-i="${index}"><img src="${esc(cover(game.cover))}" alt="" loading="lazy"><b>${esc(list[0].title)}</b>${note}</button></li>`;
      })
      .join('');
    more.hidden = shown.length <= limit;
  };

  const tell = () => {
    const game = shown[at];
    const story = game.stories[nth];
    const rest = game.stories.map((item, idx) => [item, idx] as const).filter(([, idx]) => idx !== nth);
    const coverSrc = cover(game.cover);
    coverEl.src = coverSrc;
    gameEl.innerHTML = `<b>${esc(game.game)}</b>${esc(game.studio)}`;
    titleEl.textContent = story.title;
    problemEl.innerHTML = story.problem;
    trickEl.innerHTML = story.trick;
    priceEl.innerHTML = story.price;
    goEl.href = story.url;
    othersEl.innerHTML = rest.length
      ? `<h3>${esc(text.moreAboutIt)}</h3>${rest.map(([item, idx]) => `<button type="button" data-n="${idx}">${esc(item.title)}</button>`).join('')}`
      : '';
    playEl.innerHTML = story.play.length
      ? `<h3>${esc(text.tryItYourself)}</h3><div>${story.play
          .map(([name, href, still]) => `<a href="${esc(href)}"><img src="${esc(still)}" alt="">${esc(name)}</a>`)
          .join('')}</div>`
      : '';
    taleEl.scrollTop = 0;
    for (const button of navButtons) {
      button.disabled = !shown[at + Number(button.dataset.go)];
    }
    dialog.style.setProperty('--art', `url("${new URL(coverSrc, location.href).href}")`);
  };

  const open = (index: number) => {
    at = index;
    nth = shown[index].stories.indexOf(storiesOf(shown[index])[0]);
    tell();
  };

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      kind = pill.dataset.kind ?? '';
      rows = 3;
      pills.forEach((item) => item.setAttribute('aria-pressed', String(item === pill)));
      lay();
    });
  });

  more.addEventListener('click', () => {
    const from = wall.querySelectorAll('li').length;
    rows += 4;
    lay();
    wall.querySelectorAll<HTMLButtonElement>('button')[from]?.focus({ preventScroll: true });
  });

  wall.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (button) {
      open(Number(button.dataset.i));
      dialog.showModal();
    }
  });

  dialog.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (target === dialog || target.closest('.lib-shut')) {
      dialog.close();
      return;
    }
    const go = target.closest<HTMLButtonElement>('[data-go]');
    if (go && !go.disabled) open(at + Number(go.dataset.go));
    const pick = target.closest<HTMLButtonElement>('[data-n]');
    if (pick) {
      nth = Number(pick.dataset.n);
      tell();
    }
  });

  dialog.addEventListener('keydown', (event) => {
    const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (delta && shown[at + delta]) open(at + delta);
  });

  let prevCols = cols();
  addEventListener('resize', () => {
    if (wall.offsetParent && cols() !== prevCols) {
      prevCols = cols();
      lay();
    }
  });
  lay();
}

function mountLaunches(
  root: HTMLElement,
  data: LibraryData,
  text: typeof words.library,
  cover: (slug: string) => string,
  num: (value: number) => string,
  still: boolean,
) {
  const room = root.querySelector<HTMLElement>('[data-room="sold"]')!;
  const list = room.querySelector<HTMLUListElement>('.lib-list')!;
  const box = room.querySelector<HTMLElement>('.lib-chart')!;
  const svg = box.querySelector<SVGSVGElement>('svg')!;
  const tip = box.querySelector<HTMLElement>('.lib-tip')!;
  const clip = room.querySelector<HTMLVideoElement>('.lib-after video')!;
  const after = room.querySelector<HTMLElement>('.lib-after')!;
  const gameEl = room.querySelector<HTMLElement>('#m-game')!;
  const studioEl = room.querySelector<HTMLElement>('#m-studio')!;
  const totalEl = room.querySelector<HTMLElement>('#m-n')!;
  const whenEl = room.querySelector<HTMLElement>('#m-when')!;
  const playEl = room.querySelector<HTMLElement>('#m-play')!;
  const catchEl = room.querySelector<HTMLElement>('#m-catch')!;
  const stealEl = room.querySelector<HTMLElement>('#m-steal')!;
  const goEl = room.querySelector<HTMLAnchorElement>('#m-go')!;

  if (!data.launches.length) return;

  const dayFmt = new Intl.DateTimeFormat(data.tag, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const briefFmt = new Intl.DateTimeFormat(data.tag, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const shortDayFmt = new Intl.DateTimeFormat(data.tag, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const shortNum = (value: number) =>
    value >= 1e6 ? `${+(value / 1e6).toFixed(1)}M` : value >= 1e3 ? `${+(value / 1e3).toFixed(value < 1e4 ? 1 : 0)}K` : String(value);

  list.innerHTML = data.launches
    .map(
      (launch, index) =>
        `<li><button type="button" data-i="${index}"><img src="${esc(cover(launch.cover))}" alt="" loading="lazy"><b>${esc(launch.game)}</b><span>${esc(launch.total)}</span></button></li>`,
    )
    .join('');

  interface PlotPoint {
    t: number;
    v: number;
    what: string;
    x: number;
    y: number;
  }

  let at = -1;
  let current = data.launches[0];
  let dots: (PlotPoint & { el: SVGCircleElement })[] = [];
  let hot = -1;
  let lastSize = '';

  const aim = (index: number) => {
    hot = index;
    const point = dots[index];
    box.classList.toggle('is-aimed', Boolean(point));
    dots.forEach((item) => item.el.classList.toggle('is-on', item === point));
    if (!point) return;
    const hair = svg.querySelector<SVGLineElement>('.hair');
    if (hair) hair.style.transform = `translateX(${point.x}px)`;
    tip.innerHTML = `<b>${esc(num(point.v))}</b>${esc(dayFmt.format(point.t))}${point.what ? `<span>${esc(point.what)}</span>` : ''}`;
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const x = point.x + 16 + width > box.clientWidth ? point.x - width - 16 : point.x + 16;
    const y = point.y + 16 + height > box.clientHeight - 30 ? point.y - height - 40 : point.y + 16;
    tip.style.transform = `translate(${Math.max(0, x)}px, ${Math.max(0, y)}px)`;
  };

  const draw = (fresh: boolean) => {
    const width = box.clientWidth;
    const height = box.clientHeight;
    if (!width || (!fresh && lastSize === `${width} ${height}`)) return;
    lastSize = `${width} ${height}`;

    const points: PlotPoint[] = current.points.map(([date, value, what]) => ({
      t: Date.parse(date),
      v: value,
      what,
      x: 0,
      y: 0,
    }));
    const t0 = points[0].t;
    const t1 = points.at(-1)!.t;
    const span = Math.max(1, t1 - t0);
    const peak = points.reduce((best, point) => Math.max(best, point.v), 1);
    const step = [1, 2, 2.5, 5, 10]
      .map((k) => k * 10 ** Math.floor(Math.log10(Math.max(1, peak / 3))))
      .find((candidate) => peak / candidate <= 4.2) ?? peak;
    const max = Math.max(peak * 1.12, step);
    const left = 8;
    const right = width - 54;
    const bottom = height - 34;
    const top = 26;
    const xOf = (t: number) => left + ((t - t0) / span) * (right - left);
    const yOf = (v: number) => bottom - (v / max) * (bottom - top);
    for (const point of points) {
      point.x = xOf(point.t);
      point.y = yOf(point.v);
    }

    // Monotone cubic so the curve never dips below a published figure.
    const slopes = points.slice(1).map((point, index) => (point.y - points[index].y) / Math.max(0.01, point.x - points[index].x));
    const tangents = points.map((_, index) =>
      index === 0
        ? slopes[0]
        : index === points.length - 1
          ? slopes.at(-1)!
          : slopes[index - 1] * slopes[index] <= 0
            ? 0
            : 2 / (1 / slopes[index - 1] + 1 / slopes[index]),
    );
    let path = `M${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const dx = (b.x - a.x) / 3;
      path += `C${a.x + dx} ${a.y + tangents[i - 1] * dx} ${b.x - dx} ${b.y - tangents[i] * dx} ${b.x} ${b.y}`;
    }

    let out =
      '<defs><linearGradient id="lib-chart-g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--color-accent)" stop-opacity=".3"/><stop offset="1" stop-color="var(--color-accent)" stop-opacity="0"/></linearGradient></defs>';
    for (let value = 0; value <= max; value += step) {
      out += `<line class="rule" x1="${left}" x2="${right}" y1="${yOf(value)}" y2="${yOf(value)}"/><text x="${width}" y="${yOf(value) + 4}" text-anchor="end">${shortNum(value)}</text>`;
    }

    const months = span / 2.63e9;
    const count = Math.max(2, Math.min(Math.floor(width / 150), Math.ceil(months) + 1));
    let prevLabel = '';
    for (let i = 0; i < count; i++) {
      const t = t0 + (span * i) / (count - 1);
      const label = months < count ? shortDayFmt.format(t) : briefFmt.format(t);
      if (label !== prevLabel) {
        const anchor = i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle';
        out += `<text x="${xOf(t)}" y="${height - 8}" text-anchor="${anchor}">${esc(label)}</text>`;
      }
      prevLabel = label;
    }

    interface LabelBox {
      x0: number;
      x1: number;
      y0: number;
      y1: number;
      at: number;
      py: number;
    }

    const boxes: LabelBox[] = [];
    const tags = points
      .slice()
      .reverse()
      .filter((point) => point.what)
      .slice(0, width < 520 ? 2 : 9)
      .map((point) => {
        const wide = point.what.length * 7 + 6;
        for (let y = point.y - 26; y > 10; y -= 6) {
          const start = point.x - wide < left;
          const candidate = {
            x0: start ? left : point.x - wide,
            x1: start ? left + wide : point.x,
            y0: y - 14,
            y1: y + 7,
          };
          const hits = boxes.some(
            (other) => candidate.x0 < other.x1 + 12 && candidate.x1 > other.x0 - 12 && candidate.y0 < other.y1 && candidate.y1 > other.y0,
          );
          const cuts =
            points.some((other) => other !== point && other.x > candidate.x0 && other.x < candidate.x1 && other.y < candidate.y1 + 8) ||
            boxes.some((other) => other.at > candidate.x0 - 6 && other.at < candidate.x1 + 6 && other.py > candidate.y0 && other.y1 < candidate.y1);
          if (!hits && !cuts) {
            boxes.push({ ...candidate, at: point.x, py: point.y });
            return `<g class="tag"><line x1="${point.x}" x2="${point.x}" y1="${y + 8}" y2="${point.y - 9}"/><text x="${start ? left : point.x}" y="${y}" text-anchor="${start ? 'start' : 'end'}">${esc(point.what)}</text></g>`;
          }
        }
        return '';
      });

    out += `<path class="fill" fill="url(#lib-chart-g)" d="${path}L${points.at(-1)!.x} ${bottom}L${points[0].x} ${bottom}Z"/>${tags.join('')}<line class="hair" y1="0" y2="${bottom}"/><path class="line" pathLength="1" d="${path}"/>${points.map((point) => `<circle class="dot" cx="${point.x}" cy="${point.y}" r="5"/>`).join('')}`;
    svg.innerHTML = out;
    svg.setAttribute('aria-label', `${current.game}: ${points.map((point, idx) => `${current.points[idx][0]} ${num(point.v)}`).join(', ')}`);
    dots = [...svg.querySelectorAll<SVGCircleElement>('.dot')].map((el, idx) => ({ el, ...points[idx] }));
    box.classList.toggle('is-draw', fresh && !still);
    aim(fresh ? -1 : hot);
  };

  const pick = (index: number) => {
    if (index === at) return;
    at = index;
    current = data.launches[index];
    list.querySelectorAll<HTMLButtonElement>('button').forEach((button, idx) => {
      button.setAttribute('aria-pressed', String(idx === index));
    });
    gameEl.textContent = current.game;
    studioEl.textContent = current.studio;
    playEl.innerHTML = current.play;
    catchEl.innerHTML = current.catch;
    stealEl.innerHTML = current.steal;
    goEl.href = current.url;
    if (current.clip) {
      const base = `${data.footageBase}${current.slug}/${current.clip}`;
      clip.poster = `${base}.webp`;
      clip.src = `${base}.mp4`;
      clip.hidden = false;
      if (!still) clip.play().catch(() => {});
    } else {
      clip.removeAttribute('src');
      clip.hidden = true;
    }
    box.classList.remove('is-draw');
    void box.offsetWidth;
    draw(true);
    const [date, value] = current.points.at(-1)!;
    totalEl.textContent = num(value);
    whenEl.textContent = fill(text.wishlistsOn, { date: dayFmt.format(Date.parse(date)) });
  };

  list.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (button) pick(Number(button.dataset.i));
  });

  const trackPointer = (event: PointerEvent) => {
    if (!dots.length) return;
    const x = event.clientX - box.getBoundingClientRect().left;
    const nearest = dots.reduce(
      (best, point, idx) => (Math.abs(point.x - x) < Math.abs(dots[best].x - x) ? idx : best),
      0,
    );
    if (nearest !== hot) aim(nearest);
  };
  box.addEventListener('pointermove', trackPointer);
  box.addEventListener('pointerdown', trackPointer);
  box.addEventListener('pointerleave', () => aim(-1));

  new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !still && clip.src) clip.play().catch(() => {});
      else clip.pause();
    },
    { rootMargin: '60px' },
  ).observe(after);

  new ResizeObserver(() => draw(false)).observe(box);
  pick(0);
}

function mountConsoles(
  root: HTMLElement,
  consoles: LibraryConsole[],
  text: typeof words.library,
  tag: string,
  num: (value: number) => string,
  still: boolean,
) {
  const room = root.querySelector<HTMLElement>('[data-room="consoles"]')!;
  const stage = room.querySelector<HTMLElement>('.lib-stage')!;
  const range = room.querySelector<HTMLInputElement>('.lib-years input')!;
  const canvas = room.querySelector<HTMLCanvasElement>('.lib-years canvas')!;
  const ctx = canvas.getContext('2d')!;
  const nameEl = room.querySelector<HTMLAnchorElement>('#c-name')!;
  const lineEl = room.querySelector<HTMLElement>('#c-line')!;
  const specEl = room.querySelector<HTMLElement>('#c-spec')!;
  const stepButtons = [...room.querySelectorAll<HTMLButtonElement>('[data-step]')];

  if (!consoles.length) return;

  const nodes = new Map<number, HTMLElement>();
  let goal = Math.max(0, consoles.findIndex((item) => item.slug === 'snes'));
  let position = goal;
  let at = -1;
  let held: { x: number; p: number; moved: number } | null = null;
  let busy = false;
  range.max = String(consoles.length - 1);

  const sizeOf = (item: LibraryConsole): [number, number] => {
    const area = 340 * 200;
    const roomScale = Math.min(1.25, Math.max(120, stage.clientHeight - 66) / 262);
    const scale = Math.min(Math.sqrt(area / (item.w * item.h)), 236 / item.h, 390 / item.w) * Math.min(roomScale, innerWidth / 760);
    return [item.w * scale, item.h * scale];
  };

  const ruler = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = devicePixelRatio;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const style = getComputedStyle(canvas);
    const ink = style.color;
    const faint = style.borderTopColor;
    const accent = style.caretColor;
    ctx.font = '500 13px "Inter Variable", Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    let lastDecade = 0;
    consoles.forEach((item, index) => {
      const x = 14 + (index / Math.max(1, consoles.length - 1)) * (width - 28);
      const near = Math.max(0, 1 - Math.abs(index - position) / 5);
      const tall = 8 + near * near * 16;
      ctx.fillStyle = index === at ? accent : near > 0.2 ? ink : faint;
      ctx.fillRect(x - 1, 32 - tall, 2, tall);
      const decade = Math.floor(item.year / 10) * 10;
      if (decade !== lastDecade) {
        lastDecade = decade;
        ctx.fillStyle = faint;
        ctx.fillText(String(decade === 1970 ? consoles[0].year : decade), Math.max(18, x), 54);
      }
    });
  };

  const tell = () => {
    const item = consoles[at];
    nameEl.textContent = item.name;
    nameEl.href = item.url;
    lineEl.textContent = item.line;
    const soldText = item.sold == null
      ? ''
      : item.sold >= 1
        ? fill(text.soldMillion, { count: item.sold.toLocaleString(tag, { maximumFractionDigits: 2 }) })
        : num(Math.round(item.sold * 1e6));
    const specs: [string, string][] = [
      [text.released, item.where ? `${item.year}, ${item.where}` : String(item.year)],
      [text.price, item.price],
      [text.sold, soldText],
      [text.processor, item.cpu],
      [text.memory, item.ram || item.show],
    ];
    specEl.innerHTML = specs
      .map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${value ? esc(value) : `<span class="lib-soft">${esc(text.noNumber)}</span>`}</dd></div>`)
      .join('');
    range.value = String(at);
    stepButtons.forEach((button) => {
      button.disabled = Number(button.dataset.step) < 0 ? at === 0 : at === consoles.length - 1;
    });
  };

  const place = () => {
    if (!stage.clientHeight) {
      const now = Math.max(0, Math.min(consoles.length - 1, Math.round(position)));
      if (now !== at) {
        at = now;
        tell();
      }
      return;
    }
    const gap = Math.min(300, innerWidth * 0.36);
    for (let i = Math.max(0, Math.floor(position - 5)); i <= Math.min(consoles.length - 1, position + 5); i++) {
      if (!nodes.has(i)) {
        const item = consoles[i];
        const figure = document.createElement('figure');
        const [w, h] = sizeOf(item);
        figure.innerHTML = `<img src="${esc(item.src)}" alt="${esc(item.name)}" style="height:${h}px;width:${w}px">`;
        figure.dataset.i = String(i);
        figure.style.marginLeft = `${-w / 2}px`;
        stage.append(figure);
        nodes.set(i, figure);
      }
    }
    for (const [index, figure] of nodes) {
      const delta = index - position;
      const dist = Math.abs(delta);
      if (dist > 6) {
        figure.remove();
        nodes.delete(index);
        continue;
      }
      const near = Math.max(0, 1 - dist);
      const ease = near * near * (3 - 2 * near);
      const scale = 0.5 + 0.6 * ease;
      const x = Math.sign(delta) * (Math.min(dist, 1) * gap * 1.12 + Math.max(0, dist - 1) * gap * 0.72);
      figure.style.transform = `translateX(${x}px) scale(${scale})`;
      figure.style.filter = `brightness(${0.62 + 0.38 * ease})`;
      figure.style.zIndex = String(10 - Math.round(dist));
    }
    const now = Math.max(0, Math.min(consoles.length - 1, Math.round(position)));
    if (now !== at) {
      at = now;
      tell();
    }
    ruler();
  };

  const run = () => {
    position += (goal - position) * (still ? 1 : 0.16);
    if (Math.abs(goal - position) < 0.002 && !held) {
      position = goal;
      place();
      busy = false;
      return;
    }
    place();
    requestAnimationFrame(run);
  };

  const go = (target: number) => {
    goal = Math.max(0, Math.min(consoles.length - 1, target));
    if (!busy) {
      busy = true;
      requestAnimationFrame(run);
    }
  };

  stage.addEventListener('pointerdown', (event) => {
    held = { x: event.clientX, p: goal, moved: 0 };
    stage.setPointerCapture(event.pointerId);
    stage.classList.add('is-held');
  });
  stage.addEventListener('pointermove', (event) => {
    if (!held) return;
    const dx = event.clientX - held.x;
    held.moved = Math.max(held.moved, Math.abs(dx));
    go(held.p - dx / 230);
  });
  const release = (event: PointerEvent) => {
    if (!held) return;
    const tap = held.moved < 5;
    held = null;
    stage.classList.remove('is-held');
    if (tap) {
      const figure = document
        .elementsFromPoint(event.clientX, event.clientY)
        .map((el) => el.closest<HTMLElement>('.lib-stage figure'))
        .find(Boolean);
      const offset = (event.clientX - innerWidth / 2) / Math.min(300, innerWidth * 0.36);
      go(
        figure
          ? Number(figure.dataset.i)
          : Math.abs(offset) < 0.5
            ? goal
            : Math.round(position) + (offset < 0 ? Math.floor(offset + 0.5) : Math.ceil(offset - 0.5)),
      );
    } else {
      go(Math.round(goal));
    }
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  let settle = 0;
  stage.addEventListener(
    'wheel',
    (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      go(goal + event.deltaX / 230);
      clearTimeout(settle);
      settle = window.setTimeout(() => go(Math.round(goal)), 140);
    },
    { passive: false },
  );

  stage.addEventListener('keydown', (event) => {
    const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (delta) {
      event.preventDefault();
      go(Math.round(goal) + delta);
    }
  });

  range.addEventListener('input', () => go(Number(range.value)));
  stepButtons.forEach((button) => {
    button.addEventListener('click', () => go(Math.round(goal) + Number(button.dataset.step)));
  });

  addEventListener('resize', () => {
    if (!stage.clientHeight) return;
    nodes.forEach((figure) => figure.remove());
    nodes.clear();
    place();
  });
  new MutationObserver(ruler).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.fonts.ready.then(ruler);
  place();
}

function mountBroken(root: HTMLElement, still: boolean) {
  const videos = [...root.querySelectorAll<HTMLVideoElement>('[data-room="broken"] video')];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const video = target as HTMLVideoElement;
        if (!isIntersecting) {
          video.pause();
          continue;
        }
        if (!video.src && video.dataset.src) video.src = video.dataset.src;
        if (!still) video.play().catch(() => {});
      }
    },
    { rootMargin: '60px' },
  );
  videos.forEach((video) => observer.observe(video));
}

function mountWall<T>(
  room: HTMLElement,
  render: (item: T, index: number) => string,
  initialRows: number,
  stepRows: number,
) {
  const listEl = room.querySelector<HTMLUListElement>('ul')!;
  const more = room.querySelector<HTMLButtonElement>('[data-more]')!;
  const cols = () => Math.max(1, getComputedStyle(listEl).gridTemplateColumns.split(' ').length);
  let items: T[] = [];
  let rows = initialRows;
  let prevCols = 0;

  const lay = () => {
    const limit = cols() * rows;
    listEl.innerHTML = items.slice(0, limit).map(render).join('');
    more.hidden = items.length <= limit;
  };

  more.addEventListener('click', () => {
    const from = listEl.querySelectorAll('li').length;
    rows += stepRows;
    lay();
    listEl.querySelectorAll('li')[from]?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true });
  });

  addEventListener('resize', () => {
    if (listEl.offsetParent && cols() !== prevCols) {
      prevCols = cols();
      lay();
    }
  });

  return (next: T[]) => {
    items = next;
    rows = initialRows;
    prevCols = cols();
    lay();
  };
}

function mountPeople(root: HTMLElement, people: LibraryPerson[]) {
  const room = root.querySelector<HTMLElement>('[data-room="people"]')!;
  const pills = [...room.querySelectorAll<HTMLButtonElement>('.lib-kinds button')];
  const show = mountWall<LibraryPerson>(
    room,
    (person) => {
      const media = person.work && person.pic
        ? `<i style="--art:url('${esc(new URL(person.pic, location.href).href)}')"><img src="${esc(person.pic)}" alt="" loading="lazy"></i>`
        : person.pic
          ? `<img src="${esc(person.pic)}" alt="" loading="lazy">`
          : `<q>${esc(person.known)}</q>`;
      return `<li><a href="${esc(person.url)}">${media}<b>${esc(person.name)}</b><span>${esc(person.known)}</span><small>${esc(person.role)}</small></a></li>`;
    },
    3,
    5,
  );

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const craft = pill.dataset.kind ?? '';
      pills.forEach((item) => item.setAttribute('aria-pressed', String(item === pill)));
      show(people.filter((person) => !craft || person.craft === craft));
    });
  });

  show(people);
}

function mountBooks(root: HTMLElement, books: LibraryBook[], text: typeof words.library) {
  const room = root.querySelector<HTMLElement>('[data-room="books"]')!;
  const dialog = room.querySelector<HTMLDialogElement>('.lib-look')!;
  const jacketEl = dialog.querySelector<HTMLElement>('#b-jacket')!;
  const titleEl = dialog.querySelector<HTMLElement>('#b-title')!;
  const byEl = dialog.querySelector<HTMLElement>('#b-by')!;
  const blurbEl = dialog.querySelector<HTMLElement>('#b-blurb')!;
  const playEl = dialog.querySelector<HTMLElement>('#b-play')!;
  const goEl = dialog.querySelector<HTMLAnchorElement>('#b-go')!;
  const navButtons = [...dialog.querySelectorAll<HTMLButtonElement>('[data-go]')];
  let at = 0;

  const jacket = (book: LibraryBook) =>
    `<div class="lib-jacket" data-look="${book.look}"><strong>${esc(book.shortTitle)}</strong><small>${esc(book.shortBy)}</small></div>`;

  const tell = (index: number) => {
    at = index;
    const book = books[index];
    jacketEl.innerHTML = jacket(book);
    titleEl.textContent = book.title;
    byEl.textContent = `${book.by}${book.year ? `, ${book.year}` : ''}`;
    blurbEl.textContent = book.blurb;
    goEl.href = book.url;
    playEl.innerHTML = book.learn.length
      ? `<h3>${esc(text.lessonsFromBook)}</h3><div>${book.learn
          .map(([name, href, still]) => `<a href="${esc(href)}"><img src="${esc(still)}" alt="">${esc(name)}</a>`)
          .join('')}</div>`
      : '';
    for (const button of navButtons) {
      button.disabled = !books[index + Number(button.dataset.go)];
    }
  };

  mountWall<LibraryBook>(
    room,
    (book, index) =>
      `<li><button type="button" data-i="${index}">${jacket(book)}<b>${esc(book.shortTitle)}</b><span>${esc(book.shortBy)}</span></button></li>`,
    2,
    3,
  )(books);

  room.querySelector('ul')!.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (button) {
      tell(Number(button.dataset.i));
      dialog.showModal();
    }
  });

  dialog.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (target === dialog || target.closest('.lib-shut')) {
      dialog.close();
      return;
    }
    const go = target.closest<HTMLButtonElement>('[data-go]');
    if (go && !go.disabled) tell(at + Number(go.dataset.go));
  });

  dialog.addEventListener('keydown', (event) => {
    const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (delta && books[at + delta]) tell(at + delta);
  });
}
