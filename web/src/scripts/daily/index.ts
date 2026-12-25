import {
  FACT_ORDER, FACTS, type Fact, finished, type Game, GUESSES, type Hint, HINT_IDS, HINTS, type Known, known, load, MISS_COST, misses,
  nameShown, nextFact, opensAt, points, type Puzzle, puzzleOf, readCalendar, type Run, save, type Secret, stats, verdict,
} from './rules';
import { createSearch } from './search';
import { copyText, shareText } from './share';

const SECRETS = 5;
const NAME_SLOT = SECRETS;
const COUNT_MS = 700;
/** The tiles of a guess turn over before the next secret takes the stage. */
const REVEAL_MS = 950;
/** The cover comes into focus in these steps, in pixels across. */
const FOCUS_STEPS = [6, 10, 16, 28, 52, 110, 420];
const FOCUS_MS = 150;

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escape = (text: string) => text.replace(/[&<>"]/g, (mark) => `&#${mark.charCodeAt(0)};`);
const plain = (text: string) => text.replaceAll('*', '');
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
/** The name without the year that tells two games apart. */
const titleOf = (game: Game) => game.name.replace(/ \(.*\)$/, '');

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

  const games = (await read<[string, number, string, string, string, string][]>(`${base}games.json`)).map(
    ([name, year, view, kind, players, studio]): Game => ({ name, year, view, kind, players, studio }),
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
  let slot = 0;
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
    slot = Math.min(run.guesses.length, NAME_SLOT);
    if (finished(run)) finish();
    else play();
  }

  const top = (score = '') => `<div class="daily-top">
    <nav aria-label="Days">
      <button type="button" data-day="${day - 1}" ${day > 1 ? '' : 'disabled'} aria-label="Older day">‹</button>
      <span>Day ${day}</span>
      <button type="button" data-day="${day + 1}" ${day < calendar.today ? '' : 'disabled'} aria-label="Newer day">›</button>
    </nav>${score}</div>`;

  function nameShape() {
    const shape = titleOf(answer).split(' ');
    const label = shape.map((word) => `${plural(word.length, 'character', 'characters')}${run.letters ? ` starting with ${word[0]}` : ''}`).join(', ');
    const box = (mark: string, index: number) =>
      /[\p{L}\p{N}]/u.test(mark) ? `<i>${run.letters && !index ? escape(mark) : ''}</i>` : `<b>${escape(mark)}</b>`;
    return `<div class="daily-name" role="img" aria-label="${escape(label)}">${shape.map((word) => `<span>${[...word].map(box).join('')}</span>`).join('')}</div>`;
  }

  function board(facts: Known, before?: Known) {
    const textOf = (from: Known | undefined, fact: Fact) => from?.[fact] ?? (fact === 'year' ? from?.range : undefined);
    return `<div class="daily-facts" role="group" aria-label="What you know">${FACT_ORDER.map((fact) => {
      const text = textOf(facts, fact);
      const state = facts[fact] ? 'known' : text ? 'narrowed' : 'unknown';
      const fresh = before && text && text !== textOf(before, fact);
      return `<div data-state="${state}" ${fresh ? 'data-fresh' : ''}><small>${FACTS[fact]}</small><span>${text ? escape(text) : '?'}</span></div>`;
    }).join('')}</div>`;
  }

  function tile(guess: Game, fact: Fact, index: number) {
    const result = verdict(guess, answer, fact);
    const newer = guess.year < answer.year;
    const arrow = fact === 'year' && result !== 'same';
    const said = result === 'same' ? 'matches' : arrow ? `the answer is ${newer ? 'newer' : 'older'}` : 'no match';
    return `<div data-verdict="${result}" style="--index:${index}"><span><span class="visually-hidden">${FACTS[fact]}: </span>${escape(String(guess[fact]))}${arrow ? ` <span aria-hidden="true">${newer ? '↑' : '↓'}</span>` : ''}<span class="visually-hidden">, ${said}</span></span></div>`;
  }

  /** The guesses, newest first. */
  const rows = (fresh = false) =>
    run.guesses
      .map((name, index) => {
        if (!name) return '';
        const turning = fresh && index === run.guesses.length - 1;
        return `<li ${turning ? 'data-fresh' : ''}><b>${escape(name)}</b><div class="daily-tiles">${FACT_ORDER.map((fact, at) => tile(find(name), fact, at)).join('')}</div></li>`;
      })
      .reverse()
      .join('');

  function slots() {
    return Array.from({ length: GUESSES }, (_, index) => {
      const last = index === NAME_SLOT;
      const unlocked = last ? nameShown(run) : index <= run.guesses.length;
      const label = `${last ? 'The shape of the name' : `Secret ${index + 1}`}${unlocked ? '' : ', locked'}`;
      const picture = unlocked && !last ? `style="background-image:url(${clip(puzzle.secrets[index].clip, 'jpg')})"` : '';
      return `<li><button type="button" data-slot="${index}" ${unlocked ? '' : 'disabled'} aria-label="${label}" ${picture}>${last ? 'A_ _' : unlocked ? '' : index + 1}</button></li>`;
    }).join('');
  }

  function hints(facts: Known) {
    return HINT_IDS.map((id) => {
      const free = id === 'name' && !run.name && nameShown(run);
      const spent = !!run[id] || free || (id === 'fact' && !nextFact(facts));
      return `<button type="button" class="btn btn-secondary btn-sm" data-hint="${id}" ${spent ? 'disabled' : ''}>${HINTS[id].label} <span>${run[id] ? 'used' : free ? 'open' : `−${HINTS[id].cost}`}</span></button>`;
    }).join('');
  }

  function legend() {
    const left = plural(GUESSES - run.guesses.length, 'guess', 'guesses');
    if (run.guesses.some(Boolean)) return '<i data-verdict="same"></i>Same <i data-verdict="near"></i>Within 3 years <span>↑ newer</span> <span>↓ older</span>';
    if (run.guesses.length) return `${left} left`;
    return `Every secret comes from how the game was made. You have ${left}. A miss costs ${MISS_COST} points and opens the next secret.`;
  }

  interface Before {
    facts: Known;
    points: number;
    slot: number;
    guessed: boolean;
  }
  const snapshot = (guessed: boolean): Before => ({ facts: known(run, answer, find), points: points(run), slot, guessed });

  function play(before?: Before) {
    const facts = known(run, answer, find);
    const typing = view.contains(document.activeElement) && matchMedia('(pointer: fine)').matches;
    view.innerHTML = `${top(`<p class="daily-points"><b data-points>${points(run)}</b> points</p>`)}
      <h1>Which game hides this?</h1>
      <div class="daily-stage" data-stage></div>
      <p class="daily-secret" data-secret></p>
      <ol class="daily-slots">${slots()}</ol>
      <form class="daily-form" autocomplete="off">
        <input data-guess role="combobox" aria-expanded="false" aria-controls="daily-menu" aria-autocomplete="list" aria-label="Name the game" placeholder="Name the game" spellcheck="false">
        <button type="button" class="btn btn-secondary btn-lg" data-skip>Skip</button>
        <ul class="daily-menu" id="daily-menu" role="listbox" aria-label="Games" data-menu hidden></ul>
      </form>
      <div class="daily-hints" role="group" aria-label="Hints">${hints(facts)}</div>
      ${board(facts, before?.facts)}
      <p class="daily-legend">${legend()}</p>
      <ol class="daily-rows" aria-label="Your guesses">${rows(before?.guessed)}</ol>`;
    mountGuess();
    if (typing) part<HTMLInputElement>('guess').focus({ preventScroll: true });
    if (before) countTo(part('points'), before.points, points(run));
    if (!before?.guessed || still) return show(slot);
    const mine = ++turn;
    const next = slot;
    show(before.slot, false);
    setTimeout(() => mine === turn && show(next), run.guesses.at(-1) ? REVEAL_MS : FOCUS_MS);
  }

  function show(index: number, enter = true) {
    slot = index;
    const stage = part('stage');
    const secret = part('secret');
    view.querySelectorAll<HTMLElement>('[data-slot]').forEach((button) => button.setAttribute('aria-current', String(Number(button.dataset.slot) === index)));
    if (index === NAME_SLOT) {
      stage.innerHTML = nameShape();
      secret.innerHTML = words(`${run.guesses.length === GUESSES - 1 ? 'Last guess. ' : ''}This is the *shape of its name.*`);
    } else {
      stage.innerHTML = video(puzzle.secrets[index].clip, 'The secret at work in one of our demos');
      secret.innerHTML = words(puzzle.secrets[index].text);
    }
    for (const node of [stage, secret]) node.toggleAttribute('data-enter', enter);
  }

  function guess(name: string | null) {
    if (finished(run) || (name && run.guesses.includes(name))) return;
    const before = snapshot(true);
    run.guesses.push(name);
    if (name === answer.name) run.won = true;
    keep();
    if (finished(run)) {
      status.textContent = '';
      finish(before.points);
      return;
    }
    slot = run.guesses.length;
    const next = slot < SECRETS ? `Secret ${slot + 1}: ${plain(puzzle.secrets[slot].text)}` : 'Last guess. The shape of the name is open.';
    status.textContent = `${name ? `It isn’t ${name}.` : 'Skipped.'} ${points(run)} points. ${next}`;
    play(before);
  }

  function hint(id: Hint) {
    const before = snapshot(false);
    if (id === 'fact') run.fact = nextFact(before.facts);
    else {
      run[id] = true;
      slot = NAME_SLOT;
    }
    keep();
    play(before);
  }

  function mountGuess() {
    const input = part<HTMLInputElement>('guess');
    const menu = part('menu');
    let found: Game[] = [];
    let active = 0;
    const paint = () => {
      menu.innerHTML = found.length
        ? found.map((game, index) => `<li role="option" id="daily-option-${index}" data-game="${escape(game.name)}" aria-selected="${index === active}">${escape(game.name)}<small>${game.year}</small></li>`).join('')
        : '<li data-none>That game isn’t in the list. Try another.</li>';
      input.setAttribute('aria-activedescendant', found.length ? `daily-option-${active}` : '');
      menu.children[active]?.scrollIntoView({ block: 'nearest' });
    };
    const toggle = (shown: boolean) => {
      menu.hidden = !shown;
      input.setAttribute('aria-expanded', String(shown));
    };
    const look = () => {
      const any = input.value.trim() !== '';
      toggle(any);
      if (!any) return;
      found = search(input.value, new Set(run.guesses));
      active = 0;
      paint();
    };
    input.addEventListener('input', look);
    input.addEventListener('click', () => menu.hidden && look());
    input.addEventListener('blur', () => toggle(false));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') toggle(false);
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (menu.hidden) return look();
      if (!found.length) return;
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
      paint();
    });
    // The field keeps its focus while somebody picks from the list.
    menu.addEventListener('pointerdown', (event) => event.preventDefault());
    menu.addEventListener('click', (event) => {
      const option = (event.target as HTMLElement).closest<HTMLElement>('[data-game]');
      if (option) guess(option.dataset.game!);
    });
    input.form!.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!menu.hidden && found[active]) guess(found[active].name);
    });
    part('skip').addEventListener('click', () => guess(null));
  }

  function bill() {
    if (!run.won) return [['Six guesses, no match', '0']];
    const missed = misses(run);
    const lines = [['Start', '100']];
    if (missed) lines.push([plural(missed, 'miss', 'misses'), `−${missed * MISS_COST}`]);
    for (const id of HINT_IDS) if (run[id]) lines.push([HINTS[id].label, `−${HINTS[id].cost}`]);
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

  function drawCover(steps: number[]) {
    const canvas = part<HTMLCanvasElement>('cover');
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

  /** `from` is the score before the last guess, when the player has just made it. */
  function finish(from?: number) {
    turn++;
    const fresh = from !== undefined;
    const total = points(run);
    const { played, average, best, streak } = stats(runs, day);
    const how = !run.won ? 'It was' : misses(run) ? `You got it on guess ${run.guesses.length}` : 'You got it on the first guess';
    const numbers = [['Days played', played], ['Average', average], ['Best', best], ['Wins in a row', streak]];
    view.innerHTML = `${top()}
      <section class="daily-end">
        <canvas data-cover role="img" aria-label="Cover of ${escape(answer.name)}"></canvas>
        <div><p>${how}</p><h1 tabindex="-1">${escape(answer.name)}</h1><p>${escape(puzzle.about)}</p></div>
      </section>
      <section class="daily-score" aria-label="Score" ${fresh ? 'data-fresh' : ''}>
        <p><b data-total>${total}</b> points</p>
        <dl>${bill().map(([label, value], index) => `<div style="--index:${index}"><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      </section>
      <dl class="daily-stats">${numbers.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      <div class="daily-actions"><button type="button" class="btn btn-primary btn-lg" data-copy>Copy result</button>${nextStep()}</div>
      <h2>Now play its secrets</h2>
      <ol class="daily-lessons">${puzzle.secrets.map(lesson).join('')}</ol>
      <p class="daily-sources">The people behind it: ${escape(puzzle.by)}. ${sources()}</p>
      ${run.guesses.some(Boolean) ? `<h2>Your guesses</h2><ol class="daily-rows">${rows()}</ol>` : ''}`;
    drawCover(fresh && !still ? FOCUS_STEPS : FOCUS_STEPS.slice(-1));
    part('copy').addEventListener('click', async (event) => {
      const button = event.currentTarget as HTMLElement;
      const link = new URL(location.pathname, location.origin).href;
      button.textContent = (await copyText(shareText(day, run, answer, find, link))) ? 'Copied' : 'Couldn’t copy';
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
    if (button?.dataset.slot) {
      turn++;
      show(Number(button.dataset.slot));
    }
    if (button?.dataset.hint) hint(button.dataset.hint as Hint);
  });
  await open(day);
}
