import { isSoundEnabled, playChime, setSoundEnabled } from '../progress';
import {
  FACT_ORDER, FACTS, type Fact, finished, type Game, GUESSES, HINT_COST, load, MISS_COST, misses, nextHint, opensAt, points, type Puzzle,
  puzzleOf, readCalendar, type Run, save, type Secret, shown, stats, verdict,
} from './rules';
import { createSearch } from './search';
import { copyText, shareText } from './share';

/** Five secrets, then the cover. */
const COVER = GUESSES - 1;
const COUNT_MS = 700;
const FLIP_MS = 170;
const DEAL_MS = 420;
/** The tiles of a guess turn over before the next card does. */
const REVEAL_MS = 850;
/** After the last guess, the table stays for a moment before the result takes its place. */
const CELEBRATE_MS = 1500;
const CASCADE_MS = 110;
const CONFETTI = 60;
/** The cover comes into focus in these steps, in pixels across. The last card shows the first. */
const FOCUS_STEPS = [14, 20, 32, 64, 128, 420];
const FOCUS_MS = 150;

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escape = (text: string) => text.replace(/[&<>"]/g, (mark) => `&#${mark.charCodeAt(0)};`);
const plain = (text: string) => text.replaceAll('*', '');
const wait = (ms: number) => new Promise((done) => setTimeout(done, still ? 0 : ms));
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
/** The name without the year that tells two games apart. */
const titleOf = (game: Game) => game.name.replace(/ \(.*\)$/, '');

/** The order of the pictures in daily-icons.png, eight to a row. */
const ICONS = [
  'Shooter', 'RPG', 'Action', 'Strategy', 'Platform', 'Simulation', 'Horror', 'Puzzle',
  'Story', 'Survival', 'Builder', 'Roguelike', 'Fighting', 'Racing', 'Arcade', 'Stealth',
  'Sports', 'Rhythm', 'Party', 'Idle', 'Card game', 'Fantasy', 'Sci-fi', 'Space',
  'Horror theme', 'War', 'History', 'Crime', 'Comedy', 'Mystery', 'After the end', 'Zombies',
  'Cute', 'Animals', 'Everyday life', 'Abstract', 'Superheroes', 'Sea', 'First person', 'Third person',
  'From above', 'Side view', 'Flat screen', 'Solo', 'Together',
];
const icon = (name: string, fact: Fact) => {
  const at = ICONS.indexOf(name === 'Horror' && fact === 'themes' ? 'Horror theme' : name);
  return at < 0 ? '' : `<i class="daily-icon" style="--x:${at % 8};--y:${Math.floor(at / 8)}"></i>`;
};
const HEART = '<svg viewBox="0 0 13 11" aria-hidden="true"><path d="M2 0h3v1h1v1h1V1h1V0h3v1h1v1h1v3h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v-1H5V9H4V8H3V7H2V6H1V5H0V2h1V1h1z"/><path d="M2 1h3v1h1v1h1V2h1V1h3v1h1v3h-1v1h-1v1H9v1H8v1H7v1H6V9H5V8H4V7H3V6H2V5H1V2h1z"/><path d="M2 2h2v1H3v1H2z"/></svg>';

const said = (game: Game, fact: Fact) => shown(game, fact).filter(Boolean).join(', ') || 'On its own';
/** The file name of a cover. tools/daily_covers.py makes the same one. */
const slugOf = (name: string) =>
  name.normalize('NFD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Wraps each word, so the words can arrive one by one, and marks the part between asterisks. */
function words(text: string) {
  let index = 0;
  const wrap = (part: string) => part.replace(/\S+/g, (word) => `<span class="daily-word" style="--index:${index++}">${word}</span>`);
  return escape(text).split('*').map((part, at) => (at % 2 ? `<mark>${wrap(part)}</mark>` : wrap(part))).join('');
}

function countTo(node: HTMLElement, from: number, to: number) {
  if (still || from === to) {
    node.textContent = String(to);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / COUNT_MS);
    node.textContent = String(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
    if (t < 1 && node.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const read = async <T>(address: string): Promise<T> => {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address}: ${response.status}`);
  return response.json();
};

export async function mountDaily(root: HTMLElement) {
  const base = root.dataset.base!;
  const view = root.querySelector<HTMLElement>('[data-view]')!;
  const status = root.querySelector<HTMLElement>('[role=status]')!;
  const calendar = readCalendar(root.dataset);
  // The dev server opens every day, to look at games that are still to come.
  if (import.meta.env.DEV) calendar.today = Math.max(calendar.today, calendar.count);

  const games = (await read<[string, number, string, string[], string, string, string[], string, 0 | 1][]>(`${base}games.json`)).map(
    ([name, year, view, kinds, players, studio, themes, series, cover]): Game => ({ name, year, view, kinds, players, studio, themes, series, cover }),
  );
  const byName = new Map(games.map((game) => [game.name, game]));
  const find = (name: string) => byName.get(name)!;
  const search = createSearch(games);
  const runs = load();
  for (const run of Object.values(runs)) run.guesses = run.guesses.map((name) => (name && byName.has(name) ? name : null));

  const asked = Number(new URLSearchParams(location.search).get('day'));
  let day = Number.isInteger(asked) && asked >= 1 && asked <= calendar.today ? asked : calendar.today;
  let puzzle: Puzzle;
  let answer: Game;
  let run: Run;
  let turn = 0;

  const part = <T extends HTMLElement = HTMLElement>(name: string) => view.querySelector<T>(`[data-${name}]`)!;
  const clip = (name: string, extension: 'jpg' | 'mp4') => `${base}${name}.${extension}`;
  const video = (name: string, label = '') =>
    `<video src="${clip(name, 'mp4')}" poster="${clip(name, 'jpg')}" muted loop playsinline ${still ? '' : 'autoplay'} ${label ? `aria-label="${label}"` : 'aria-hidden="true"'}></video>`;
  const keep = () => {
    runs[day] = run;
    if (!save(runs)) status.textContent = 'Your browser couldn’t save this. You can still play.';
  };

  async function open(next: number) {
    const mine = ++turn;
    const loaded = await read<Puzzle>(`${base}${puzzleOf(next, calendar.count)}.json`);
    if (mine !== turn) return;
    day = next;
    puzzle = loaded;
    answer = find(puzzle.game);
    run = runs[day] ?? { guesses: [] };
    if (finished(run)) finish();
    else play();
  }

  const top = (left = '') => `<div class="daily-top">
    <nav aria-label="Days">
      <button type="button" data-day="${day - 1}" ${day > 1 ? '' : 'disabled'} aria-label="Older day">‹</button>
      <span>Day ${day}</span>
      <button type="button" data-day="${day + 1}" ${day < calendar.today ? '' : 'disabled'} aria-label="Newer day">›</button>
    </nav>${left}</div>`;

  function tile(guess: Game, fact: Fact, index: number) {
    const result = verdict(guess, answer, fact);
    const newer = guess.year < answer.year;
    const arrow = fact === 'year' && result !== 'same' ? `<svg viewBox="0 0 12 24" aria-hidden="true" ${newer ? '' : 'data-down'}><path d="M5 0h2v1h1v1h1v1h1v1h1v1h1v2H9v17H3V7H0V5h1V4h1V3h1V2h1V1h1z"/></svg>` : '';
    const heard = result === 'same' ? 'right' : arrow ? `the answer is ${newer ? 'newer' : 'older'}` : result === 'near' ? 'partly right' : 'wrong';
    const content = arrow || fact === 'year' || fact === 'studio' || fact === 'series'
      ? `<b>${escape(said(guess, fact))}</b>`
      : shown(guess, fact).map((part) => `<span>${icon(String(part), fact)}<b>${part}</b></span>`).join('');
    return `<div data-verdict="${result}" data-fact="${fact}" style="--index:${index}"><small>${FACTS[fact]}</small>${arrow}<div>${content}</div><span class="visually-hidden">, ${heard}</span></div>`;
  }

  const row = (name: string) =>
    `<li class="daily-row"><div class="daily-guess">${find(name).cover ? `<img src="${base}games/${slugOf(name)}.webp" alt="">` : ''}<b>${escape(name)}</b></div>${FACT_ORDER.map((fact, index) => tile(find(name), fact, index)).join('')}</li>`;
  /** The guesses, newest first. */
  const rows = () => run.guesses.filter((name) => name !== null).map(row).reverse().join('');
  const table = (content: string) => `<div class="daily-table">
      <div class="daily-row daily-head" aria-hidden="true"><small>Your guess</small>${FACT_ORDER.map((fact) => `<small>${FACTS[fact]}</small>`).join('')}</div>
      <ol data-rows aria-label="Your guesses">${content}</ol>
      <p class="daily-key" aria-hidden="true"><i data-verdict="same"></i>Right <i data-verdict="near"></i>Partly right, or a year within 3 <i data-verdict="other"></i>Wrong</p>
    </div>`;

  const card = (index: number) => view.querySelector<HTMLButtonElement>(`[data-card="${index}"]`)!;
  const cardName = (index: number) => (index === COVER ? 'The cover' : `Secret ${index + 1}`);
  const line = (index: number) => (index === COVER ? 'This is its cover, *in very big pixels.*' : puzzle.secrets[index].text);

  function fill(index: number) {
    const node = card(index);
    node.disabled = false;
    node.dataset.open = '';
    node.removeAttribute('aria-label');
    node.innerHTML = `<b>${index === COVER ? '?' : index + 1}</b><span>${escape(plain(index === COVER ? 'The cover' : line(index)))}</span>`;
  }

  /** Turns a row of the list over. Says whether it is still on the page afterwards. */
  async function flip(index: number) {
    const node = card(index);
    if (node.dataset.open !== undefined) return true;
    node.dataset.open = 'turning';
    if (!still) await node.animate({ transform: ['none', 'rotateX(90deg)'] }, { duration: FLIP_MS, easing: 'ease-in' }).finished;
    if (!node.isConnected) return false;
    fill(index);
    if (!still) node.animate({ transform: ['rotateX(-90deg)', 'none'] }, { duration: FLIP_MS * 2, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
    return true;
  }

  /** Puts one open secret on the stage: its clip, and its words one by one. */
  function show(index: number) {
    view.querySelectorAll<HTMLElement>('[data-card]').forEach((node, at) => node.setAttribute('aria-current', String(at === index)));
    const stage = part('stage');
    stage.toggleAttribute('data-cover', index === COVER);
    stage.innerHTML = `<div class="daily-picture">${
      index === COVER
        ? '<canvas role="img" aria-label="The cover, too coarse to read"></canvas>'
        : `${video(puzzle.secrets[index].clip)}<small>Our demo, not the game</small>`
    }</div><p>${words(line(index))}</p>`;
    if (index === COVER) drawCover(stage.querySelector('canvas')!, FOCUS_STEPS.slice(0, 1));
  }

  async function turnTo(index: number) {
    if (await flip(index)) show(index);
  }

  const say = (text: string) => (part('say').innerHTML = words(text));

  /** What a wrong guess taught, in a sentence. */
  function lessonOf(name: string) {
    const wrong = find(name);
    const time = wrong.year === answer.year ? 'came out the same year' : `is ${wrong.year < answer.year ? 'newer' : 'older'}`;
    const same = FACT_ORDER.filter((fact) => fact !== 'year' && verdict(wrong, answer, fact) === 'same' && shown(wrong, fact)[0]).map((fact) => FACTS[fact].toLowerCase());
    const list = same.length > 1 ? `${same.slice(0, -1).join(', ')} and ${same.at(-1)}` : same[0];
    return `Not *${titleOf(wrong)}.* The game you want ${time}${list ? `, with the same ${list}` : ''}.`;
  }

  function paint() {
    const left = GUESSES - run.guesses.length;
    const lives = part('left');
    lives.setAttribute('aria-label', plural(left, 'guess left', 'guesses left'));
    [...lives.children].forEach((heart, index) => heart.toggleAttribute('data-lost', index >= left));
    part('facts').innerHTML = (run.hints ?? []).map((fact) => `<li>${FACTS[fact]}: ${shown(answer, fact).map((part) => `${icon(String(part), fact)}<b>${escape(String(part))}</b>`).join(' ')}</li>`).join('');
    part<HTMLButtonElement>('hint').disabled = !nextHint(run, answer, find);
    part('table').hidden = !run.guesses.some(Boolean);
  }

  function paintSound() {
    const button = view.querySelector('[data-sound]');
    if (!button) return;
    button.textContent = isSoundEnabled() ? 'Sound on' : 'Sound off';
    button.setAttribute('aria-pressed', String(isSoundEnabled()));
  }

  function play() {
    const opened = run.guesses.length;
    view.innerHTML = `${top(`<div><button type="button" class="daily-sound" data-sound></button><div class="daily-lives" role="img" data-left>${HEART.repeat(GUESSES)}</div></div>`)}
      <h1>Guess the game from how it was made</h1>
      <div class="daily-desk">
        <div class="daily-stage" data-stage></div>
        <ol class="daily-secrets" aria-label="Secrets">${Array.from({ length: GUESSES }, (_, index) => `<li style="--index:${index}"><button type="button" data-card="${index}" disabled aria-label="${cardName(index)}, closed"><b>${index === COVER ? '?' : index + 1}</b>${index === COVER ? '<span>The cover</span>' : '<i></i>'}</button></li>`).join('')}</ol>
      </div>
      <p class="daily-say" data-say></p>
      <form class="daily-form" data-form autocomplete="off">
        <input data-guess role="combobox" aria-expanded="false" aria-controls="daily-menu" aria-autocomplete="list" aria-label="Name the game" placeholder="Name the game" spellcheck="false" enterkeyhint="go">
        <button type="submit" class="btn btn-lg btn-secondary" data-go>Skip</button>
        <ul class="daily-menu" id="daily-menu" role="listbox" aria-label="Games" data-menu hidden></ul>
      </form>
      <div class="daily-hints"><button type="button" class="btn btn-secondary btn-sm" data-hint>Hint <span>−${HINT_COST} points</span></button><ul data-facts aria-label="Hints you opened"></ul></div>
      <div data-table>${table(rows())}</div>`;
    paint();
    paintSound();
    mountGuess();
    for (let index = 0; index < opened; index++) fill(index);
    const last = run.guesses.at(-1);
    if (opened === COVER) say('Last guess. Here is the cover.');
    else if (last) say(lessonOf(last));
    else say('Every secret is about the same game. A miss or a skip opens the next one.');
    if (opened) show(opened - 1);
    const mine = turn;
    void wait(opened ? 0 : DEAL_MS).then(() => (mine === turn ? turnTo(opened) : undefined));
  }

  async function guess(name: string | null) {
    if (finished(run) || (name && run.guesses.includes(name))) return;
    const before = points(run);
    const mine = ++turn;
    run.guesses.push(name);
    if (name === answer.name) run.won = true;
    keep();
    paint();
    if (name) {
      const list = part('rows');
      list.insertAdjacentHTML('afterbegin', row(name));
      list.firstElementChild!.setAttribute('data-fresh', '');
    }
    if (finished(run)) return end(mine, before);

    const next = run.guesses.length;
    const node = card(next);
    if (name) {
      playChime('miss');
      if (!still) part('form').animate({ translate: ['0', '-0.5rem', '0.4rem', '-0.25rem', '0'] }, { duration: FLIP_MS * 2 });
    }
    const told = name ? lessonOf(name) : 'Skipped. Here is another one.';
    say(next === COVER ? `${name ? `Not *${titleOf(find(name))}.* ` : ''}Last guess. Here is the cover.` : told);
    status.textContent = `${plain(told)} ${cardName(next)}: ${plain(line(next))}`;
    await wait(name ? REVEAL_MS : 0);
    if (mine === turn) return turnTo(next);
    // A quick player has guessed again: this card still opens, and the newest one becomes the big one.
    if (node.isConnected) fill(next);
  }

  /** The rest of the table turns over, then the result comes. */
  async function end(mine: number, before: number) {
    status.textContent = '';
    playChime(run.won ? 'levelup' : 'miss');
    say(run.won ? `Yes! *${titleOf(answer)}.*` : 'Out of guesses.');
    part('form').inert = true;
    for (let index = 0; index < COVER; index++) {
      if (card(index).dataset.open !== undefined) continue;
      void flip(index);
      await wait(CASCADE_MS);
    }
    await wait(CELEBRATE_MS);
    if (mine === turn) finish(before);
  }

  function hint() {
    const fact = nextHint(run, answer, find);
    if (!fact || finished(run)) return;
    run.hints = [...(run.hints ?? []), fact];
    keep();
    paint();
    playChime('pass');
    part('facts').lastElementChild!.setAttribute('data-fresh', '');
    status.textContent = `${FACTS[fact]}: ${said(answer, fact)}`;
  }

  function mountGuess() {
    const input = part<HTMLInputElement>('guess');
    const menu = part('menu');
    const go = part<HTMLButtonElement>('go');
    let found: Game[] = [];
    let active = 0;
    const toggle = (shown: boolean) => {
      menu.hidden = !shown;
      input.setAttribute('aria-expanded', String(shown));
    };
    const paintMenu = () => {
      menu.innerHTML = found.length
        ? found.map((game, index) => `<li role="option" id="daily-option-${index}" data-game="${escape(game.name)}" aria-selected="${index === active}">${escape(game.name)}<small>${game.year}</small></li>`).join('')
        : '<li data-none>That game isn’t in the list. Try another.</li>';
      input.setAttribute('aria-activedescendant', found.length ? `daily-option-${active}` : '');
      menu.children[active]?.scrollIntoView({ block: 'nearest' });
    };
    const look = () => {
      const any = input.value.trim() !== '';
      found = any ? search(input.value, new Set(run.guesses)) : [];
      active = 0;
      go.textContent = any ? 'Guess' : 'Skip';
      go.disabled = any && !found.length;
      go.classList.toggle('btn-primary', any);
      go.classList.toggle('btn-secondary', !any);
      toggle(any);
      if (any) paintMenu();
    };
    const send = (name: string | null) => {
      input.value = '';
      look();
      void guess(name);
    };
    input.addEventListener('input', look);
    input.addEventListener('click', () => menu.hidden && look());
    input.addEventListener('blur', () => toggle(false));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') toggle(false);
      // Enter guesses. It never skips, because a skip costs a guess.
      if (event.key === 'Enter' && !found.length) event.preventDefault();
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (menu.hidden) return look();
      if (!found.length) return;
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
      paintMenu();
    });
    // The field keeps its focus while somebody picks from the list or presses the button.
    for (const node of [menu, go]) node.addEventListener('pointerdown', (event) => event.preventDefault());
    menu.addEventListener('click', (event) => {
      const option = (event.target as HTMLElement).closest<HTMLElement>('[data-game]');
      if (option) send(option.dataset.game!);
    });
    input.form!.addEventListener('submit', (event) => {
      event.preventDefault();
      send(found[active]?.name ?? null);
    });
  }

  function bill() {
    if (!run.won) return [];
    const missed = misses(run);
    const lines = [['Start', '100']];
    if (missed) lines.push([plural(missed, 'miss', 'misses'), `−${missed * MISS_COST}`]);
    const hints = run.hints?.length ?? 0;
    if (hints) lines.push([plural(hints, 'hint', 'hints'), `−${hints * HINT_COST}`]);
    return lines;
  }

  function nextStep() {
    const waiting = Array.from({ length: calendar.today }, (_, index) => calendar.today - index).find((at) => !finished(runs[at]));
    if (waiting) return `<button type="button" class="btn btn-secondary btn-lg" data-day="${waiting}">Play day ${waiting}</button>`;
    const minutes = Math.max(1, Math.ceil((opensAt(calendar.today + 1, calendar.launch) - Date.now()) / 60_000));
    const time = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
    return `<p>Day ${calendar.today + 1} opens in ${time}</p>`;
  }

  const lesson = ({ text, technique, lesson: slug, clip: name, weak }: Secret) => `<li><a href="${root.dataset.lessons}${slug}/">
      ${video(name)}
      <div><b>${escape(technique)}</b><span>${escape(plain(text))}</span>${weak ? '<small>Weak source: only on Wikipedia</small>' : ''}</div>
    </a></li>`;

  function sources() {
    const links: [string | undefined, string][] = [
      [puzzle.story, 'Read the story'],
      [puzzle.wikipedia, puzzle.story ? 'More sources on Wikipedia' : 'Sources on Wikipedia'],
    ];
    return links.filter(([address]) => address).map(([address, label]) => `<a href="${escape(address!)}" rel="noopener">${label}</a>`).join(' · ');
  }

  function drawCover(canvas: HTMLCanvasElement, steps: number[]) {
    const picture = new Image();
    picture.onload = () =>
      steps.forEach((width, index) =>
        setTimeout(() => {
          if (!canvas.isConnected) return;
          canvas.width = width;
          canvas.height = Math.round((width * picture.height) / picture.width);
          const pen = canvas.getContext('2d')!;
          pen.imageSmoothingQuality = 'high';
          pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
        }, index * FOCUS_MS),
      );
    picture.src = `${root.dataset.covers}${puzzle.cover}.webp`;
  }

  const confetti = () =>
    `<div class="daily-confetti" aria-hidden="true">${Array.from({ length: CONFETTI }, () => `<i style="--x:${Math.random()};--turn:${Math.random()};--late:${Math.random()}"></i>`).join('')}</div>`;

  /** `from` is the score before the last guess, when the player has just made it. */
  function finish(from?: number) {
    turn++;
    const fresh = from !== undefined;
    const total = points(run);
    const { played, average, best, streak } = stats(runs, day);
    const how = !run.won ? 'It was' : misses(run) ? `You got it on guess ${run.guesses.length}` : 'You got it on the first guess';
    const numbers = [['Days played', played], ['Average', average], ['Best', best], ['Wins in a row', streak]];
    view.innerHTML = `${top()}
      <section class="daily-end" ${fresh ? 'data-fresh' : ''}>
        <canvas data-cover role="img" aria-label="Cover of ${escape(answer.name)}"></canvas>
        <div>
          <p>${how}</p>
          <h1 tabindex="-1">${escape(answer.name)}</h1>
          <p>${escape(puzzle.about)}</p>
          <div class="daily-score" role="group" aria-label="Score">
            <p><b data-total>${total}</b> points</p>
            <dl>${bill().map(([label, value], index) => `<div style="--index:${index}"><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
          </div>
          <div class="daily-actions"><button type="button" class="btn btn-primary btn-lg" data-copy>Copy result</button>${nextStep()}</div>
        </div>
        ${fresh && run.won && !still ? confetti() : ''}
      </section>
      <dl class="daily-stats">${numbers.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      <h2>Now play its secrets</h2>
      <ol class="daily-lessons">${puzzle.secrets.map(lesson).join('')}</ol>
      <p class="daily-sources">The people behind it: ${escape(puzzle.by)}. ${sources()}</p>
      ${run.guesses.some(Boolean) ? `<h2>Your guesses</h2>${table(rows())}` : ''}`;
    drawCover(part<HTMLCanvasElement>('cover'), fresh && !still ? FOCUS_STEPS : FOCUS_STEPS.slice(-1));
    part('copy').addEventListener('click', async (event) => {
      const button = event.currentTarget as HTMLElement;
      const link = new URL(`${location.pathname}?day=${day}`, location.origin).href;
      button.textContent = (await copyText(shareText(day, run, plain(puzzle.secrets[0].text), link))) ? 'Copied' : 'Couldn’t copy';
      setTimeout(() => (button.textContent = 'Copy result'), 1600);
    });
    if (!fresh) return;
    countTo(part('total'), run.won ? 100 : from, total);
    view.querySelector('h1')!.focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  view.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest('button');
    if (button?.dataset.day) void open(Number(button.dataset.day));
    if (button?.dataset.card) show(Number(button.dataset.card));
    if (button?.matches('[data-hint]')) hint();
    if (button?.matches('[data-sound]')) {
      setSoundEnabled(!isSoundEnabled());
      paintSound();
      playChime('pass');
    }
  });
  await open(day);
}
