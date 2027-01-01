const PART_MS = 5200;
const GAME_MS = 3400;
const ZOOM = 2.3;
/** Places of the painting worth a closer look, from 0 to 1 of the picture. */
const SPOTS = [[0.62, 0.54], [0.46, 0.39], [0.6, 0.28], [0.38, 0.51]];
const LOOK_MS = 3600;

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs `step` again and again while the element is on the screen. */
function whileSeen(element: Element, step: () => void, ms: number) {
  let timer = 0;
  let visible = false;
  const stop = () => clearInterval(timer);
  const start = () => {
    stop();
    if (visible && !still) timer = window.setInterval(step, ms);
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  }).observe(element);
  return { start, stop };
}

function mountHandbook(card: HTMLElement) {
  const stage = card.querySelector('.art')!;
  const parts = [...card.querySelectorAll<HTMLAnchorElement>('[data-clip]')];
  const clips = new Map<number, HTMLVideoElement>();
  let shown = -1;

  function show(index: number) {
    if (index === shown) return;
    shown = index;
    let clip = clips.get(index);
    if (!clip) {
      const address = `${card.dataset.clips}${parts[index].dataset.clip}`;
      clip = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: still ? 'none' : 'auto', poster: `${address}.webp`, src: `${address}.mp4` });
      clips.set(index, clip);
      stage.append(clip);
      // Without this the new picture would appear at once instead of fading in.
      clip.getBoundingClientRect();
    }
    for (const [other, video] of clips) {
      video.toggleAttribute('data-active', other === index);
      if (other !== index) video.pause();
    }
    parts.forEach((part, other) => part.toggleAttribute('data-active', other === index));
    if (!still) clip.play().catch(() => {});
  }

  const cycle = whileSeen(stage, () => show((shown + 1) % parts.length), PART_MS);
  parts.forEach((part, index) => {
    const pick = () => {
      cycle.stop();
      show(index);
    };
    part.addEventListener('pointerenter', pick);
    part.addEventListener('focus', pick);
  });
  card.addEventListener('pointerleave', cycle.start);
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    show(0);
  }, { rootMargin: '400px' }).observe(stage);
}

/** A loupe that wanders over the painting, and follows the pointer. */
function mountStudio(card: HTMLElement) {
  const art = card.querySelector<HTMLElement>('.painting')!;
  const image = art.querySelector('img')!;
  const loupe = art.querySelector<HTMLElement>('.loupe')!;
  const place = { x: 0.62, y: 0.7 };
  let held = false;
  let visible = false;

  /** The picture as `object-fit: cover` and `object-position: 50% 24%` put it. */
  function layout() {
    const { clientWidth: width, clientHeight: height } = art;
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
    return { width, height, w, h, left: (width - w) / 2, top: (height - h) * 0.24 };
  }

  function draw() {
    if (!image.naturalWidth) return;
    const { width, height, w, h, left, top } = layout();
    const radius = loupe.offsetWidth / 2;
    const [x, y] = [place.x * width, place.y * height];
    loupe.style.translate = `${x - radius}px ${y - radius}px`;
    loupe.style.backgroundSize = `${w * ZOOM}px ${h * ZOOM}px`;
    loupe.style.backgroundPosition = `${radius - (x - left) * ZOOM}px ${radius - (y - top) * ZOOM}px`;
  }

  function wander(ms: number) {
    if (!visible) return;
    requestAnimationFrame(wander);
    if (held || !image.naturalWidth) return;
    const turn = ms / LOOK_MS;
    const index = Math.floor(turn) % SPOTS.length;
    const way = Math.max(0, (turn % 1) * 2.6 - 1.6);
    const ease = way * way * (3 - 2 * way);
    const [from, to] = [SPOTS[index], SPOTS[(index + 1) % SPOTS.length]];
    const { width, height, w, h, left, top } = layout();
    place.x += ((left + (from[0] + (to[0] - from[0]) * ease) * w) / width - place.x) * 0.08;
    place.y += ((top + (from[1] + (to[1] - from[1]) * ease) * h) / height - place.y) * 0.08;
    draw();
  }

  const ready = () => {
    loupe.style.backgroundImage = `url("${image.currentSrc}")`;
    draw();
  };
  if (image.complete && image.naturalWidth) ready();
  else image.addEventListener('load', ready);
  new ResizeObserver(draw).observe(art);
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting && !still;
    if (visible && !was) requestAnimationFrame(wander);
  }).observe(art);
  card.addEventListener('pointermove', (event) => {
    const box = art.getBoundingClientRect();
    held = true;
    place.x = Math.min(0.9, Math.max(0.1, (event.clientX - box.left) / box.width));
    place.y = Math.min(0.75, Math.max(0.15, (event.clientY - box.top) / box.height));
    draw();
  });
  card.addEventListener('pointerleave', () => (held = false));
}

/** The cover and the name of a game change together. */
function mountGames(card: HTMLElement) {
  const covers = [...card.querySelectorAll('.covers img')];
  const names = [...card.querySelectorAll('.names em')];
  let shown = 0;
  whileSeen(card, () => {
    shown = (shown + 1) % covers.length;
    for (const list of [covers, names]) list.forEach((item, index) => item.toggleAttribute('data-active', index === shown));
  }, GAME_MS);
}

export function mountRooms(rooms: HTMLElement) {
  for (const card of rooms.querySelectorAll<HTMLElement>('article')) {
    card.addEventListener('pointermove', (event) => {
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - box.left}px`);
      card.style.setProperty('--my', `${event.clientY - box.top}px`);
    });
  }
  mountHandbook(rooms.querySelector('[data-handbook]')!);
  mountStudio(rooms.querySelector('[data-studio]')!);
  mountGames(rooms.querySelector('[data-games]')!);
}
