// Paintings gallery room: circular painter's lens over each masterwork and a 24-painting filmstrip.
import { animationLoop, make, prefersCalm } from './canvas';

interface PaintingItem {
  id: string;
  title: string;
  artist: string;
  year: string;
  ask: string;
  text: string;
  steal: string;
  view: 'gray' | 'values' | 'blur' | 'edges' | 'mirror' | 'grid';
  width: number;
  height: number;
  source: string;
  license: string;
  src: string;
  lessons: { name: string; href: string }[];
}

const FILTERS: Partial<Record<PaintingItem['view'], string>> = {
  gray: 'grayscale(1)',
  values: 'url(#art-values)',
  blur: 'blur(12px)',
  edges: 'url(#art-edges)',
};

export function mountPaintings(root: HTMLElement) {
  const list = JSON.parse(root.querySelector('[data-art-paintings-data]')!.textContent!) as PaintingItem[];
  const pic = root.querySelector<HTMLElement>('[data-art-pic]')!;
  const img = pic.querySelector<HTMLImageElement>('img')!;
  const lens = pic.querySelector<HTMLCanvasElement>('[data-art-lens]')!;
  const glow = root.querySelector<HTMLElement>('[data-art-glow]')!;
  const film = root.querySelector<HTMLElement>('[data-art-film]')!;
  const filmButtons = [...film.querySelectorAll<HTMLButtonElement>('button')];
  const viewButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-view]')];
  const whole = root.querySelector<HTMLInputElement>('[data-art-whole]')!;
  const titleEl = root.querySelector<HTMLElement>('[data-p-title]')!;
  const byEl = root.querySelector<HTMLElement>('[data-p-by]')!;
  const askEl = root.querySelector<HTMLElement>('[data-p-ask]')!;
  const lookBtn = root.querySelector<HTMLButtonElement>('[data-p-look]')!;
  const moreEl = root.querySelector<HTMLElement>('[data-p-more]')!;
  const textEl = root.querySelector<HTMLElement>('[data-p-text]')!;
  const stealEl = root.querySelector<HTMLElement>('[data-p-steal]')!;
  const lessonsEl = root.querySelector<HTMLElement>('[data-p-lessons]')!;
  const calm = prefersCalm();

  let at = 0;
  let view: PaintingItem['view'] = list[0]?.view ?? 'edges';
  let all = false;
  let touched = false;
  let leaveTimer = 0;

  const paintLens = () => {
    const p = list[at];
    const ctx = lens.getContext('2d')!;
    if (!img.complete || !img.naturalWidth) return;
    lens.width = p.width;
    lens.height = p.height;
    ctx.filter = 'none';
    const supportsCanvasFilter = ctx.filter === 'none';
    const f = FILTERS[view] ?? 'none';
    if (supportsCanvasFilter) {
      ctx.filter = f;
      lens.style.filter = '';
    } else {
      lens.style.filter = f === 'none' ? '' : f;
    }
    if (view === 'blur') ctx.drawImage(img, -14, -14, p.width + 28, p.height + 28);
    else ctx.drawImage(img, 0, 0, p.width, p.height);
    ctx.filter = 'none';

    if (view === 'grid') {
      ctx.strokeStyle = '#ff5c40';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const frac of [1 / 3, 2 / 3]) {
        ctx.moveTo(p.width * frac, 0);
        ctx.lineTo(p.width * frac, p.height);
        ctx.moveTo(0, p.height * frac);
        ctx.lineTo(p.width, p.height * frac);
      }
      ctx.stroke();
    }

    const full = all || view === 'grid' || view === 'mirror';
    pic.classList.toggle('whole', full);
    pic.classList.toggle('turn', view === 'mirror');
    whole.checked = full;
    whole.disabled = view === 'grid' || view === 'mirror';
    viewButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.view === view)));
  };

  const select = (index: number, move = true, updateHash = false) => {
    at = (index + list.length) % list.length;
    const p = list[at];
    view = p.view;
    all = false;
    pic.style.setProperty('--ar', String(p.width / p.height));
    img.src = p.src;
    img.alt = `${p.title}, ${p.artist}`;
    void img.decode().then(paintLens, paintLens);
    glow.style.backgroundImage = `url(${p.src})`;

    titleEl.textContent = p.title;
    const credit = make('a', { className: 'art-under', href: p.source, textContent: p.license });
    byEl.replaceChildren(`${p.artist}, ${p.year}. `, credit);
    askEl.textContent = p.ask;
    textEl.textContent = p.text;
    stealEl.textContent = p.steal;
    lessonsEl.replaceChildren(...p.lessons.map((l) => make('a', { className: 'art-under', href: l.href, textContent: l.name })));
    moreEl.hidden = true;
    lookBtn.hidden = false;

    filmButtons.forEach((btn, idx) => {
      btn.setAttribute('aria-selected', String(idx === at));
      btn.tabIndex = idx === at ? 0 : -1;
    });
    if (move) {
      const btn = filmButtons[at];
      if (btn) {
        film.scrollTo({
          left: btn.offsetLeft + btn.offsetWidth / 2 - film.clientWidth / 2,
          behavior: calm ? 'auto' : 'smooth',
        });
      }
    }
    if (updateHash) history.replaceState(null, '', `#${p.id}`);
  };

  const putLens = (x: number, y: number) => {
    pic.style.setProperty('--x', `${x * 100}%`);
    pic.style.setProperty('--y', `${y * 100}%`);
  };

  pic.addEventListener('pointermove', (event) => {
    clearTimeout(leaveTimer);
    touched = true;
    const r = pic.getBoundingClientRect();
    putLens((event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height);
  });
  pic.addEventListener('pointerleave', () => {
    leaveTimer = window.setTimeout(() => {
      touched = false;
    }, 1200);
  });

  if (!calm) {
    animationLoop(pic, (t) => {
      if (!touched) putLens(0.5 + 0.26 * Math.sin(t * 0.42), 0.42 + 0.2 * Math.sin(t * 0.63 + 1));
    });
  }

  filmButtons.forEach((btn, idx) => btn.addEventListener('click', () => select(idx, true, true)));
  film.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    select(at + step, true, true);
    filmButtons[at]?.focus({ preventScroll: true });
  });
  viewButtons.forEach((btn) =>
    btn.addEventListener('click', () => {
      view = btn.dataset.view as PaintingItem['view'];
      paintLens();
    }),
  );
  whole.addEventListener('change', () => {
    all = whole.checked;
    paintLens();
  });
  lookBtn.addEventListener('click', () => {
    lookBtn.hidden = true;
    moreEl.hidden = false;
  });

  const openHash = (move: boolean) => {
    const id = location.hash.slice(1);
    const idx = id ? list.findIndex((p) => p.id === id) : -1;
    if (idx >= 0) select(idx, move, false);
    else if (!move) select(0, false, false);
  };
  addEventListener('hashchange', () => openHash(true));
  openHash(false);
}
