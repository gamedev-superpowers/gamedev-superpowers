import { cartridges, type Cartridge } from './arcade-cartridges';
import { canRunWebGL } from './gpu';
import { createLessonPlayer } from './lesson-demo';
import { needsWebGL, preloadScript } from './pixel-kit';
import { drawSetup, GREETING_MS, POWER_ON_MS, SETUP } from './power-on';
import { fill, lessonHref, words } from './words';

const FRAME_MS = 1000 / 60;
const TIMER_SLACK = 2;
/** The arcade plays by itself again this long after the last touch. */
const IDLE_S = 7;
const TAP_MS = 140;
const BURST_S = 0.7;
/** Left alone, every demo shows its trick, then what happens without it, then the trick again. */
const TOUR: [seconds: number, on: boolean][] = [[6, true], [10.5, false], [15, true]];
const SECRET = cartridges.length - 1;
const SPILL_MS = 60;
/** A game that loads faster than this needs no loading screen. */
const PATIENCE_MS = 120;
/** A game that stays under 20 frames per second for this long stops, until somebody asks for it. */
const SLOW_MS = 1200;
const SLOW_FRAME_MS = 50;
/** One long hiccup counts for this much, so it does not stop a game that runs well. */
const HICCUP_MS = 250;

async function insert(cartridge: Cartridge, scripts: string) {
  const buffer = document.createElement('canvas');
  const player = await createLessonPlayer(buffer, cartridge.slug, scripts, 1);
  const { input, params, state } = player;
  let burst = 0;
  let idle = IDLE_S;
  let trick = true;

  const stick = () => Number(input.keys.has('ArrowRight')) - Number(input.keys.has('ArrowLeft'));
  const touch = () => {
    idle = 0;
    input.auto = false;
  };
  const set = (on: boolean) => {
    trick = on;
    cartridge.apply?.(player, on);
  };
  set(true);

  return {
    buffer,
    params,
    set,
    frame: () => cartridge.frame(state),
    steer(direction: number) {
      input.keys.delete('ArrowLeft');
      input.keys.delete('ArrowRight');
      if (direction) input.keys.add(direction < 0 ? 'ArrowLeft' : 'ArrowRight');
      if (direction) touch();
    },
    press() {
      touch();
      burst = 1;
      input.keys.add('Space');
      input.pressed.add('Space');
      cartridge.fire?.(player);
    },
    release: () => input.keys.delete('Space'),
    point(x: number, y: number, down: boolean) {
      if (cartridge.plays || cartridge.step === undefined) return;
      Object.assign(input.mouse, { x, y, down, inside: true });
      idle = 0;
    },
    update(dt: number) {
      const playing = stick() !== 0 || input.keys.has('Space');
      idle = playing ? 0 : idle + dt;
      if (idle > IDLE_S) {
        input.auto = true;
        input.mouse.inside = input.mouse.down = false;
      }
      cartridge.step?.(player, { dt, on: trick, burst, stick: stick() });
      burst = Math.max(0, burst - dt / BURST_S);
      player.advance(dt);
    },
  };
}

export function mountConsole(root: HTMLElement) {
  const scripts: Record<string, string> = JSON.parse(root.dataset.cartridges!);
  const lessons = root.dataset.lessons!;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const machine = find('.machine');
  const stick = find<HTMLButtonElement>('.stick');
  const fire = find<HTMLButtonElement>('.fire');
  const lamp = find<HTMLButtonElement>('.lamp');
  const screen = find<HTMLButtonElement>('.screen');
  const playback = find<HTMLButtonElement>('.playback');
  const trick = find<HTMLInputElement>('.trick input');
  const hint = find('.hint');
  const spill = find<HTMLCanvasElement>('.spill').getContext('2d')!;
  const tube = find<HTMLCanvasElement>('.tube').getContext('2d')!;
  let tubePrepared = false;
  // Sized on first draw instead of during module load, so reading clientWidth does not force an early layout.
  function prepareTube() {
    if (tubePrepared) return;
    tubePrepared = true;
    const pixels = Math.round(tube.canvas.clientWidth * Math.max(devicePixelRatio, 2));
    if (pixels > 0 && pixels < tube.canvas.width) Object.assign(tube.canvas, { width: pixels, height: Math.round(pixels * 0.75) });
    const sharpness = tube.canvas.width / 960;
    tube.scale(sharpness, sharpness);
    // The glass corners come from the projection in media/retro/workstation.py.
    tube.beginPath();
    tube.moveTo(329, 109);
    tube.lineTo(641, 109);
    tube.quadraticCurveTo(687, 109, 683, 155);
    tube.lineTo(668, 366);
    tube.quadraticCurveTo(665, 416, 620, 412);
    tube.lineTo(319, 383);
    tube.quadraticCurveTo(278, 380, 281, 340);
    tube.lineTo(290, 148);
    tube.quadraticCurveTo(293, 109, 329, 109);
    tube.clip();
    tube.transform(1, 0, -0.045, 1, 0, 0);
  }

  // Use the same projection for the picture and the pointer on the tilted glass.
  const glassLeft = 294;
  const glassTop = 108;
  const glassWidth = 398;
  const glassHeight = (u: number) => 276 + 32 * u;

  let index = 0;
  let current: Awaited<ReturnType<typeof insert>> | undefined;
  let request = 0;
  let animation = 0;
  let waiting = 0;
  let previous = 0;
  let spilled = 0;
  let elapsed = 0;
  let visible = false;
  let paused = false;
  let slow = 0;
  let wanted = false;
  let touring = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  function project(picture: HTMLCanvasElement | HTMLImageElement, x0: number, y0: number, width: number, height: number) {
    prepareTube();
    // Project narrow strips to follow the perspective of the glass.
    const strips = 40;
    for (let i = 0; i < strips; i++) {
      const u = i / strips;
      tube.drawImage(picture, x0 + width * u, y0, width / strips, height,
        glassLeft + glassWidth * u, glassTop, glassWidth / strips + 1, glassHeight(u));
    }
    // The light of the screen falls on the wall behind the PC.
    if (previous - spilled < SPILL_MS) return;
    spilled = previous;
    spill.globalAlpha = 0.18;
    spill.drawImage(picture, x0, y0, width, height, 0, 0, spill.canvas.width, spill.canvas.height);
  }

  const setup = document.createElement('canvas');
  Object.assign(setup, SETUP);
  const setupContext = setup.getContext('2d')!;
  let asked = 0;
  let cold = true;

  /** Until the game is there, the PC switches on and says what it is loading. */
  function wait(now: number) {
    if (current || !root.isConnected) return;
    waiting = requestAnimationFrame(wait);
    if (!cold && now - asked < PATIENCE_MS) return;
    const seconds = Math.max(0, now - asked) / 1000;
    // The opening beam runs at 60 fps; once the 14 fps loading bar takes over, redraw at ~16 fps to leave the GPU free for shader compilation.
    if (previous && now - previous < (cold && seconds < 0.4 ? FRAME_MS - TIMER_SLACK : 60)) return;
    previous = now;
    drawSetup(setupContext, seconds, words.arcade[cartridges[index].slug].name, cold);
    project(setup, 0, 0, setup.width, setup.height);
  }

  function paint(...picture: Parameters<typeof project>) {
    project(...picture);
    const { trick: name } = words.arcade[cartridges[index].slug];
    tube.font = '13px "Departure Mono", ui-monospace, monospace';
    const label = `${name} ${trick.checked ? 'ON' : 'OFF'}`.toUpperCase();
    tube.fillStyle = '#05070bb8';
    tube.fillRect(glassLeft + 21, glassTop + 19, tube.measureText(label).width + 16, 22);
    tube.fillStyle = trick.checked ? '#b9f2cf' : '#ff9d92';
    tube.fillText(label, glassLeft + 29, glassTop + 35);
  }

  function tick(now: number) {
    if (!current || !root.isConnected) return;
    animation = requestAnimationFrame(tick);
    if (now - previous < FRAME_MS - TIMER_SLACK || document.documentElement.hasAttribute('data-zoom')) return;
    const gap = now - previous;
    slow = gap > SLOW_FRAME_MS ? slow + Math.min(gap, HICCUP_MS) : 0;
    if (slow > SLOW_MS && !wanted) {
      paused = true;
      sync();
      return;
    }
    const dt = Math.min(gap / 1000, .1);
    previous = now;
    current.update(dt);
    paint(current.buffer, ...current.frame());
    if (!touring || root.matches(':has(.controls:hover, .machine button:hover, :focus-visible)')) return;
    elapsed += dt;
    const act = TOUR.find(([until]) => elapsed < until);
    if (!act) load((index + 1) % SECRET);
    else if (act[1] !== trick.checked) setTrick(act[1]);
  }

  function sync() {
    cancelAnimationFrame(animation);
    playback.toggleAttribute('data-paused', paused);
    playback.title = paused ? words.console.resume : words.console.pause;
    playback.setAttribute('aria-label', playback.title);
    if (!visible || document.hidden || paused || !current) return;
    slow = 0;
    previous = performance.now();
    animation = requestAnimationFrame(tick);
  }

  function resume() {
    wanted = true;
    paused = false;
    if (request) sync();
    else load(0);
  }

  /** Someone took over: the demo stays, and a paused one wakes up. */
  function take() {
    touring = false;
    wanted = true;
    if (paused) resume();
  }

  function change(slot: number) {
    touring = paused = false;
    wanted = true;
    load(slot);
  }

  /** The first game as a picture. The game itself loads when somebody touches the PC. */
  async function showStill() {
    const still = new Image();
    still.src = root.dataset.still!;
    await still.decode();
    if (request) return;
    cancelAnimationFrame(waiting);
    paused = true;
    sync();
    paint(still, 0, 0, still.naturalWidth, still.naturalHeight);
    spill.globalAlpha = 1;
    spill.drawImage(still, 0, 0, spill.canvas.width, spill.canvas.height);
    tube.canvas.dataset.ready = '';
  }

  function setTrick(on: boolean) {
    trick.checked = on;
    machine.toggleAttribute('data-off', !on);
    lamp.setAttribute('aria-pressed', String(on));
    find('.lesson-words').textContent = words.arcade[cartridges[index].slug][on ? 'on' : 'off'];
    current?.set(on);
  }

  function turnOn() {
    cancelAnimationFrame(waiting);
    if (!cold || !asked) asked = performance.now();
    waiting = requestAnimationFrame(wait);
  }

  async function load(slot: number) {
    const id = ++request;
    cancelAnimationFrame(animation);
    current = undefined;
    index = slot;
    turnOn();
    elapsed = 0;
    const cartridge = cartridges[index];
    const { slug } = cartridge;
    const { name, action, steer, trick: technique } = words.arcade[slug];
    find('.info strong').textContent = name;
    find('.keys-steer').textContent = steer;
    find('.keys-fire').textContent = action.toLowerCase();
    find('.trick-name').textContent = technique;
    trick.setAttribute('aria-label', technique);
    find<HTMLAnchorElement>('.play').href = lessonHref(slug, lessons);
    lamp.title = fill(words.console.lamp, { trick: technique });
    lamp.setAttribute('aria-label', technique);
    stick.title = fill(words.console.drag, { steer });
    stick.setAttribute('aria-label', stick.title);
    for (const button of [fire, screen]) {
      button.title = action;
      button.setAttribute('aria-label', action);
    }
    setTrick(true);
    try {
      if (needsWebGL(scripts[slug]) && !wanted && !(await canRunWebGL())) {
        if (id === request) {
          const next = (slot + 1) % SECRET;
          if (next !== slot) load(next);
        }
        return;
      }
      const player = await insert(cartridge, scripts[slug]);
      if (cold) await new Promise((done) => setTimeout(done, asked + POWER_ON_MS - performance.now()));
      if (id !== request) return;
      cancelAnimationFrame(waiting);
      cold = false;
      current = player;
      current.set(trick.checked);
      paint(current.buffer, ...current.frame());
      tube.canvas.dataset.ready = '';
      sync();
    } catch (error) {
      if (id !== request) return;
      cancelAnimationFrame(waiting);
      prepareTube();
      tube.clearRect(0, 0, 960, 720);
      find('.lesson-words').textContent = words.console.failed;
      console.error(error);
    }
  }

  const step = (direction: number) => {
    change(index === SECRET ? 0 : (index + direction + SECRET) % SECRET);
  };

  // ---- hands on the machine ----
  const pose = (name = '') => {
    if (name) machine.dataset.input = name;
    else delete machine.dataset.input;
  };
  const steer = (direction: number) => {
    if (direction) take();
    pose(direction < 0 ? 'left' : direction > 0 ? 'right' : '');
    current?.steer(direction);
  };
  let tapping = 0;
  const press = () => {
    clearTimeout(tapping);
    take();
    pose('fire');
    current?.press();
  };
  const release = () => {
    if (machine.dataset.input === 'fire') pose();
    current?.release();
  };

  playback.onclick = () => {
    if (paused) return resume();
    paused = true;
    sync();
  };
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(screen);

  for (const button of [fire, screen]) {
    button.addEventListener('pointerdown', (event) => {
      if (event.button) return;
      button.setPointerCapture(event.pointerId);
      point(event);
      press();
    });
    button.addEventListener('lostpointercapture', (event) => {
      point(event);
      release();
    });
    // Keyboard and assistive activation have no pointer sequence.
    button.addEventListener('click', (event) => {
      if (event.detail) return;
      press();
      tapping = window.setTimeout(release, TAP_MS);
    });
  }

  function point(event: PointerEvent) {
    if (paused || !current || event.currentTarget !== screen) return;
    const bounds = tube.canvas.getBoundingClientRect();
    const y = (event.clientY - bounds.top) * 720 / bounds.height;
    const x = (event.clientX - bounds.left) * 960 / bounds.width;
    const u = (x + .045 * y - glassLeft) / glassWidth;
    const v = (y - glassTop) / glassHeight(u);
    const [x0, y0, width, height] = current.frame();
    current.point(x0 + u * width, y0 + v * height, event.buttons === 1);
  }
  screen.addEventListener('pointermove', point);

  trick.addEventListener('change', () => {
    const on = trick.checked;
    take();
    setTrick(on);
  });
  lamp.onclick = () => {
    take();
    setTrick(!trick.checked);
  };
  find('.next').onclick = () => {
    pose('next');
    setTimeout(() => machine.dataset.input === 'next' && pose(), TAP_MS);
    step(1);
  };
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-step]')) {
    button.onclick = () => step(Number(button.dataset.step));
  }
  for (const key of machine.querySelectorAll('button')) {
    const describe = () => { hint.textContent = key.title; };
    key.addEventListener('pointerenter', describe);
    key.addEventListener('focus', describe);
  }

  let grip: { id: number; x: number } | undefined;
  stick.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    stick.setPointerCapture(e.pointerId);
    grip = { id: e.pointerId, x: e.clientX };
  };
  stick.onpointermove = e => {
    if (grip?.id !== e.pointerId) return;
    const pull = e.clientX - grip.x;
    steer(Math.abs(pull) < 7 ? 0 : Math.sign(pull));
  };
  stick.onlostpointercapture = () => {
    grip = undefined;
    steer(0);
  };

  const code = '↑↑↓↓←→←→ba';
  const arrows: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
  const held = new Set<string>();
  const steerByKeys = () => steer(Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')));
  let history = '';
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
    const node = e.target;
    if (!(node instanceof HTMLElement) || (node !== document.body && !machine.contains(node))) return;
    const bounds = machine.getBoundingClientRect();
    if (bounds.bottom < innerHeight * .35 || bounds.top > innerHeight) return;
    const sideways = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    if (e.code === 'Space' && (node === document.body || node.matches('.screen, .fire, .stick'))) {
      e.preventDefault();
      if (!e.repeat) press();
      return;
    }
    if (sideways || (arrows[e.key] && history.startsWith('↑'))) e.preventDefault();
    if (e.repeat) return;
    const typed = arrows[e.key] ?? e.key.toLowerCase();
    history = code.startsWith(history + typed) ? history + typed : typed === '↑' ? typed : '';
    if (history === code) {
      history = '';
      change(index === SECRET ? 0 : SECRET);
    } else if (sideways) {
      held.add(e.key);
      steerByKeys();
    }
  });
  document.addEventListener('keyup', e => {
    if (e.code === 'Space') release();
    if (held.delete(e.key)) steerByKeys();
  });
  window.addEventListener('blur', () => {
    held.clear();
    steer(0);
    release();
  });
  // The PC switches on once its picture is there: before that, a screen would hang in the air.
  const picture = find<HTMLImageElement>('.machine img');
  const greeted = picture.decode().catch(() => {}).then(turnOn);
  let posesWarmed = false;
  const warmPoses = () => {
    if (posesWarmed) return;
    posesWarmed = true;
    machine.querySelectorAll<HTMLImageElement>('img.pose').forEach((img) => { img.loading = 'eager'; });
  };
  for (const type of ['pointerenter', 'focusin']) machine.addEventListener(type, warmPoses, { once: true });
  // Pure-2D cartridges boot without touching WebGL; WebGL cartridges probe off-thread during the greeting.
  const boot = async () => {
    await greeted;
    if (request) return;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData) return showStill();
    const firstScripts = scripts[cartridges[0].slug];
    const probe = needsWebGL(firstScripts) ? canRunWebGL() : undefined;
    for (const path of ['demos/core', 'demos/world', ...firstScripts.split(' ')]) preloadScript(path);
    const delay = Math.max(0, asked + GREETING_MS - performance.now());
    if (delay > 0) await new Promise((done) => setTimeout(done, delay));
    if (request) return;
    if (probe && !(await probe)) return showStill();
    if (!request) await load(0);
    warmPoses();
  };
  if (document.readyState === 'complete') boot();
  else window.addEventListener('load', boot, { once: true });

  // Animate a single composite of the PC. Scaling the whole page can stall the
  // compositor on large viewports, especially with backdrop filters.
  const start = find<HTMLAnchorElement>('.start');
  let zoom: HTMLCanvasElement | undefined;
  let timer = 0;
  let frame = 0;
  function resetZoom() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    zoom?.remove();
    zoom = undefined;
    delete document.documentElement.dataset.zoom;
  }
  start.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (zoom) return;
    const glass = screen.getBoundingClientRect();
    const pc = machine.getBoundingClientRect();
    const cx = glass.left + glass.width / 2;
    const cy = glass.top + glass.height / 2;
    const scale = Math.max(innerWidth / glass.width, innerHeight / glass.height) * 1.2;
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 520 : 940;
    const overlay = document.createElement('canvas');
    overlay.width = innerWidth;
    overlay.height = innerHeight;
    overlay.className = 'crt-flight';
    overlay.setAttribute('aria-hidden', 'true');
    const ctx = overlay.getContext('2d')!;
    const backdrop = getComputedStyle(document.body).backgroundColor;
    const display = document.createElement('canvas');
    display.width = tube.canvas.width;
    display.height = tube.canvas.height;
    const still = display.getContext('2d')!;
    still.drawImage(tube.canvas, 0, 0);
    document.body.append(overlay);
    zoom = overlay;
    document.documentElement.dataset.zoom = '';
    const enter = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      try { sessionStorage.setItem('gds.enter', String(Date.now())); } catch { /* Storage is optional. */ }
      location.assign(start.href);
      timer = window.setTimeout(resetZoom, 2500);
    };
    const begin = performance.now();
    function draw(now: number) {
      const t = Math.min(1, (now - begin) / duration);
      const progress = .5 - .5 * Math.cos(Math.min(1, t / .87) * Math.PI);
      const k = scale ** progress;
      const x = cx + (innerWidth / 2 - cx) * progress + (pc.left - cx) * k;
      const y = cy + (innerHeight / 2 - cy) * progress + (pc.top - cy) * k;
      ctx.clearRect(0, 0, overlay.width, overlay.height);
      ctx.fillStyle = backdrop;
      ctx.globalAlpha = Math.min(1, progress * 6);
      ctx.fillRect(0, 0, overlay.width, overlay.height);
      ctx.globalAlpha = Math.min(1, (1 - t) / .16);
      if (picture.naturalWidth) ctx.drawImage(picture, x, y, pc.width * k, pc.height * k);
      ctx.drawImage(display, x, y, pc.width * k, pc.height * k);
      if (t >= 1) enter();
      else frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    timer = window.setTimeout(enter, duration + 500);
  });
  window.addEventListener('pagehide', resetZoom);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && zoom) resetZoom();
  });
}
