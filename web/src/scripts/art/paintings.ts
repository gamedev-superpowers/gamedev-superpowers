// Paintings room: one big painting to look at, its points one after the other, and the wall where the others hang.
// An arrow key does what "Next" and "Back" do: point after point while somebody reads, otherwise painting after painting.
import { animationLoop, make } from './canvas';

type Tool = 'plain' | 'close' | 'gray' | 'values' | 'blur' | 'edges' | 'mirror' | 'grid';

/** A point without a place explains the whole painting. */
interface Point {
  x?: number;
  y?: number;
  view?: Tool;
  whole?: boolean;
  text: string;
}

interface Painting {
  id: string;
  title: string;
  artist: string;
  year: string;
  ask: string;
  choices?: string[];
  points: Point[];
  steal: string;
  ar: number;
  source: string;
  license: string;
  src: string;
  small: string;
  lessons: { name: string; href: string }[];
}

interface Payload {
  paintings: Painting[];
  words: { next: string; use: string; turn: string; youSaid: string; hints: Record<Tool, string> };
}

const ALWAYS_WHOLE: Tool[] = ['mirror', 'grid'];

const filterOf = (tool: Tool, width: number) => {
  const filters: Partial<Record<Tool, string>> = { gray: 'grayscale(1)', values: 'url(#art-values)', blur: `blur(${width * 0.012}px)`, edges: 'url(#art-edges)' };
  return filters[tool] ?? 'none';
};

/** Draws a part of a picture as one tool shows it. Safari has no filters in a canvas, so there the element gets the filter. */
function drawThrough(canvas: HTMLCanvasElement, img: HTMLImageElement, tool: Tool, from = { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight }) {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const filter = filterOf(tool, width);
  ctx.filter = 'none';
  if (ctx.filter === 'none') ctx.filter = filter;
  else canvas.style.filter = filter === 'none' ? '' : filter;
  // A blur lets the page shine through at the border, so the picture goes under it a second time.
  for (let pass = tool === 'blur' ? 2 : 1; pass; pass--) ctx.drawImage(img, from.x, from.y, from.w, from.h, 0, 0, width, height);
  ctx.filter = 'none';
  if (tool !== 'grid') return;
  ctx.strokeStyle = '#ff5c40';
  ctx.lineWidth = Math.max(2, width * 0.003);
  ctx.beginPath();
  for (const part of [1 / 3, 2 / 3]) {
    ctx.moveTo(width * part, 0);
    ctx.lineTo(width * part, height);
    ctx.moveTo(0, height * part);
    ctx.lineTo(width, height * part);
  }
  ctx.stroke();
}

export function mountPaintings(root: HTMLElement) {
  const { paintings: list, words } = JSON.parse(root.querySelector('[data-art-paintings-data]')!.textContent!) as Payload;
  const find = <El extends HTMLElement = HTMLElement>(name: string) => root.querySelector<El>(`[data-${name}]`)!;
  const findAll = <El extends HTMLElement = HTMLButtonElement>(name: string) => [...root.querySelectorAll<El>(`[data-${name}]`)];

  const study = find('art-study');
  const pic = find('art-pic');
  const img = pic.querySelector<HTMLImageElement>('img')!;
  const lens = find<HTMLCanvasElement>('art-lens');
  const guessEl = find('p-guess');
  const titleEl = find('p-title');
  const answersEl = find('p-answers');
  const pointsEl = find('p-points');
  const numbersEl = find('p-numbers');
  const nextBtn = find<HTMLButtonElement>('p-next');
  const hung = [...root.querySelectorAll<HTMLElement>('[data-art-hung] li')];
  const hungLinks = hung.map((item) => item.querySelector('a')!);
  const learnButtons = findAll('learn');
  const toolButtons = findAll('tool');
  const wholeButtons = findAll('whole');

  let at = 0;
  let shown = list.map((_, index) => index);
  /** -1 while the question is open, then the point, and after the last point the use in a game. */
  let step = -1;
  let tool: Tool = 'plain';
  let whole = false;
  let spot: { x: number; y: number } | null = null;
  let guess: { x: number; y: number } | null = null;
  let hand: { x: number; y: number } | null = null;
  let eye = { x: 0.5, y: 0.42 };

  const painting = () => list[at];
  const place = (el: HTMLElement, { x, y }: { x: number; y: number }) => {
    el.style.setProperty('--x', `${(tool === 'mirror' ? 1 - x : x) * 100}%`);
    el.style.setProperty('--y', `${y * 100}%`);
  };

  const look = () => {
    const fixed = ALWAYS_WHOLE.includes(tool);
    const full = fixed || (whole && tool !== 'plain' && tool !== 'close');
    if (img.complete && img.naturalWidth && tool !== 'plain') {
      lens.width = img.naturalWidth;
      lens.height = img.naturalHeight;
      drawThrough(lens, img, tool);
    }
    pic.dataset.tool = tool;
    pic.classList.toggle('whole', full);
    pic.classList.toggle('ring', spot !== null || (tool !== 'plain' && !full));
    toolButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.tool === tool)));
    wholeButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Boolean(btn.dataset.whole) === full));
      btn.disabled = fixed || tool === 'plain' || tool === 'close';
    });
    find('p-hint').textContent = words.hints[tool];
    if (guess) place(guessEl, guess);
  };

  const show = (next: number) => {
    const p = painting();
    step = next;
    const point = p.points[step];
    const reading = step >= 0;
    study.dataset.stage = !reading ? 'look' : point ? 'see' : 'use';
    find('p-look').hidden = reading;
    find('p-see').hidden = !point;
    find('p-use').hidden = !reading || Boolean(point);
    find('p-steps').hidden = !reading;

    [...pointsEl.children].forEach((item, index) => {
      item.classList.toggle('visually-hidden', index !== step);
      if (index === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    [...numbersEl.children].forEach((item, index) => item.setAttribute('aria-pressed', String(index === step)));
    find('p-next-label').textContent = step < p.points.length - 1 ? words.next : point ? words.use : words.turn;
    find('p-live').textContent = point ? `${step + 1} / ${p.points.length}. ${point.text}` : reading ? `${words.use}. ${p.steal}` : '';

    tool = point?.view ?? 'plain';
    whole = Boolean(point?.whole);
    spot = point?.x !== undefined && point.y !== undefined ? { x: point.x, y: point.y } : null;
    hand = null;
    find('p-num').textContent = spot ? String(step + 1) : '';
    // The frame would cut the number off at the right border.
    find('p-num').classList.toggle('left', spot !== null && spot.x > 0.6);
    look();
  };

  let drawnFor = '';
  let toolsVisible = false;
  const drawThumbs = () => {
    const p = painting();
    if (!toolsVisible || drawnFor === p.id) return;
    drawnFor = p.id;
    const small = make('img', { src: p.small });
    void small.decode().then(() => {
      if (painting() !== p) return;
      const { naturalWidth: w, naturalHeight: h } = small;
      const { x = 0.5, y = 0.5 } = p.points[0];
      toolButtons.forEach((btn) => {
        const kind = btn.dataset.tool as Tool;
        const cw = Math.min(w, (h * 4) / 3) * (kind === 'close' ? 0.4 : 0.9);
        const ch = cw * 0.75;
        const from = { x: Math.min(w - cw, Math.max(0, x * w - cw / 2)), y: Math.min(h - ch, Math.max(0, y * h - ch / 2)), w: cw, h: ch };
        drawThrough(btn.querySelector('canvas')!, small, kind, from);
      });
    });
  };
  new IntersectionObserver(([entry]) => {
    toolsVisible = entry.isIntersecting;
    drawThumbs();
  }).observe(find('p-tools'));

  const count = () => {
    find('p-count').textContent = `${shown.includes(at) ? shown.indexOf(at) + 1 : '–'} / ${shown.length}`;
  };

  const reveal = (said = '') => {
    const saidEl = find('p-said');
    saidEl.hidden = !said;
    saidEl.textContent = said && `${words.youSaid}: ${said}`;
    show(0);
    nextBtn.focus({ preventScroll: true });
    if (study.getBoundingClientRect().top < 0) study.scrollIntoView({ behavior: 'smooth' });
  };

  const select = (index: number) => {
    at = index;
    const p = painting();
    study.style.setProperty('--ar', String(p.ar));
    pic.style.backgroundImage = `url(${p.small})`;
    pic.classList.add('loading');
    find('art-glow').style.backgroundImage = `url(${p.small})`;
    img.src = p.src;
    img.alt = `${p.title}, ${p.artist}`;
    const ready = () => {
      if (painting() !== p) return;
      pic.classList.remove('loading');
      look();
    };
    void img.decode().then(ready, ready);

    titleEl.textContent = p.title;
    find('p-by').replaceChildren(`${p.artist}, ${p.year}. `, make('a', { className: 'art-under', href: p.source, textContent: p.license }));
    find('p-ask').textContent = p.ask;
    find('p-steal').textContent = p.steal;
    find('p-lessons').replaceChildren(...p.lessons.map((l) => make('a', { className: 'art-under', href: l.href, textContent: l.name })));

    const byPlace = !p.choices && p.points[0].x !== undefined;
    pic.classList.toggle('ask', byPlace);
    find('p-tap').hidden = !byPlace;
    answersEl.hidden = !p.choices;
    answersEl.replaceChildren(
      ...(p.choices ?? []).map((text) => {
        const btn = make('button', { type: 'button', className: 'btn btn-secondary', textContent: text });
        btn.addEventListener('click', () => reveal(text));
        return btn;
      }),
    );
    pointsEl.replaceChildren(...p.points.map((point) => make('li', { textContent: point.text })));
    numbersEl.replaceChildren(
      ...p.points.map((_, index) => {
        const btn = make('button', { type: 'button', textContent: String(index + 1) });
        btn.addEventListener('click', () => show(index));
        return btn;
      }),
    );
    guess = null;
    guessEl.hidden = true;
    eye = { x: 0.5, y: 0.42 };
    show(-1);
    drawThumbs();

    hungLinks.forEach((link, idx) => {
      if (idx === at) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    count();
  };

  /** The next painting of the ones that hang on the wall now. */
  const turn = (by: number) => {
    const position = shown.indexOf(at);
    const next = position < 0 ? shown[by > 0 ? 0 : shown.length - 1] : shown[(position + by + shown.length) % shown.length];
    select(next);
    history.replaceState(null, '', `#${painting().id}`);
  };

  const go = (by: number) => {
    if (step < 0 || step + by > painting().points.length) turn(by);
    else show(step + by);
  };

  pic.addEventListener('pointermove', (event) => {
    const r = pic.getBoundingClientRect();
    hand = { x: (event.clientX - r.left) / r.width, y: (event.clientY - r.top) / r.height };
  });
  pic.addEventListener('pointerleave', () => {
    hand = null;
  });
  pic.addEventListener('click', (event) => {
    if (step >= 0 || !pic.classList.contains('ask')) return;
    const r = pic.getBoundingClientRect();
    guess = { x: (event.clientX - r.left) / r.width, y: (event.clientY - r.top) / r.height };
    if (tool === 'mirror') guess.x = 1 - guess.x;
    guessEl.hidden = false;
    reveal();
  });

  animationLoop(pic, (t) => {
    const free = tool !== 'plain' && !pic.classList.contains('whole');
    if (hand && free) eye = hand;
    else {
      const goal = spot ?? { x: 0.5 + 0.26 * Math.sin(t * 0.42), y: 0.42 + 0.2 * Math.sin(t * 0.63 + 1) };
      eye = { x: eye.x + (goal.x - eye.x) * 0.14, y: eye.y + (goal.y - eye.y) * 0.14 };
    }
    place(pic, eye);
  });

  findAll('p-turn').forEach((btn) => btn.addEventListener('click', () => turn(Number(btn.dataset.pTurn))));
  nextBtn.addEventListener('click', () => go(1));
  find('p-back').addEventListener('click', () => go(-1));
  find('p-show').addEventListener('click', () => reveal());
  addEventListener('keydown', (event) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!by || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if ((event.target as Element).closest?.('input, textarea, select, dialog')) return;
    const r = pic.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    event.preventDefault();
    go(by);
  });

  learnButtons.forEach((btn) =>
    btn.addEventListener('click', () => {
      const topic = btn.dataset.learn!;
      learnButtons.forEach((other) => other.setAttribute('aria-pressed', String(other === btn)));
      hung.forEach((item) => {
        item.hidden = topic !== '' && !item.dataset.about!.split(' ').includes(topic);
      });
      shown = list.map((_, index) => index).filter((index) => !hung[index].hidden);
      count();
    }),
  );
  hungLinks.forEach((link, idx) =>
    link.addEventListener('click', (event) => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      select(idx);
      study.scrollIntoView({ behavior: 'smooth' });
      titleEl.focus({ preventScroll: true });
    }),
  );
  toolButtons.forEach((btn) =>
    btn.addEventListener('click', () => {
      tool = btn.dataset.tool as Tool;
      look();
    }),
  );
  wholeButtons.forEach((btn) =>
    btn.addEventListener('click', () => {
      whole = Boolean(btn.dataset.whole);
      look();
    }),
  );

  const openHash = () => {
    const index = list.findIndex((p) => p.id === location.hash.slice(1));
    select(Math.max(index, 0));
  };
  addEventListener('hashchange', openHash);
  openHash();
}
