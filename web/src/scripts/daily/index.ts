import { playChime } from '../progress';
import { fill as put, lessonHref, words as site } from '../words';
import {
  FACT_ORDER, type Fact, finished, type Game, GUESSES, known, load, MAX_YEAR, MIN_YEAR, misses, nextHint, opensAt, points,
  type Puzzle, puzzleOf, readCalendar, type Run, save, type Secret, shown, stats, verdict,
} from './rules';
import { createSearch } from './search';
import { copyText, shareText } from './share';

/** Five secrets, then the cover. */
const COVER = GUESSES - 1;
const COUNT_MS = 700;
const REVEAL_MS = 420;
const FINISH_MS = 900;
const DEAL_DELAY_MS = 60;
const FOCUS_STEPS = [14, 20, 32, 64, 128, 600];
const FOCUS_MS = 170;

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escape = (text: string) => String(text).replace(/[&<>"]/g, (mark) => `&#${mark.charCodeAt(0)};`);
const plain = (text: string) => text.replaceAll('*', '');
const mark = (text: string) => escape(text).replace(/\*(.+?)\*/g, '<mark>$1</mark>');
const bold = (text: string) => escape(text).replace(/\*(.+?)\*/g, '<b>$1</b>');
const wait = (ms: number) => new Promise((done) => setTimeout(done, still ? 0 : ms));
const t = site.daily;
const plural = (count: number, forms: string[]) => put(forms[count === 1 ? 0 : 1], { count });
const nameOf = (game: Game) => game.local ?? game.name;
const titleOf = (game: Game) => nameOf(game).replace(/ \(.*\)$/, '');
const FACTS: Record<Fact, string> = t.facts;
const valueOf = (value: string | number) => (value ? (t.values[value as keyof typeof t.values] ?? String(value)) : t.noSeries);
/** The file name of a cover. tools/daily_covers.py makes the same one. */
const slugOf = (name: string) =>
  name.normalize('NFD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const BOLT = '<svg class="daily-bolt" viewBox="0 0 21 48" fill="currentColor" aria-hidden="true"><path d="M12 0h6v6h-3v3h-3v3h3v3h-3v3h6v3h3v6h-3v3h-3v3h-3v3h-3v3h-3v3H6v3H3v3H0v-6h3v-3h3v-6h3v-6H3v-3H0v-6h3v-3h3V9h3V3h3z"/></svg>';
const CHECK = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-label="${escape(t.right)}"><path d="m3 8.5 3.4 3.4L13 4.8"/></svg>`;
const WAVE = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-label="${escape(t.maybe)}"><path d="M2.5 9.6c1.8-3.4 3.6-3.4 5.5-1.6s3.7 1.8 5.5-1.6"/></svg>`;

function countTo(node: HTMLElement, from: number, to: number) {
  if (still || from === to) {
    node.textContent = String(to);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const progress = Math.min(1, (now - start) / COUNT_MS);
    node.textContent = String(Math.round(from + (to - from) * (1 - (1 - progress) ** 3)));
    if (progress < 1 && node.isConnected) requestAnimationFrame(step);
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
  const sharpBase = root.dataset.sharpBase ?? '';
  const sharpSet = new Set((root.dataset.sharp ?? '').split(',').filter(Boolean));
  const covers = root.dataset.covers!;
  const lessonsBase = root.dataset.lessons!;

  const table = root.querySelector<HTMLElement>('[data-cards]')!;
  const playBox = root.querySelector<HTMLElement>('[data-play]')!;
  const endBox = root.querySelector<HTMLElement>('[data-end]')!;
  const afterBox = root.querySelector<HTMLElement>('[data-after]')!;
  const dayLabel = root.querySelector<HTMLElement>('[data-day-label]')!;
  const livesBox = root.querySelector<HTMLElement>('[data-lives]')!;
  const ptsEl = root.querySelector<HTMLElement>('[data-pts]')!;
  const sayEl = root.querySelector<HTMLElement>('[data-say]')!;
  const statusEl = root.querySelector<HTMLElement>('[data-status]')!;
  const form = root.querySelector<HTMLFormElement>('[data-form]')!;
  const input = root.querySelector<HTMLInputElement>('[data-guess]')!;
  const goBtn = root.querySelector<HTMLButtonElement>('[data-go]')!;
  const menu = root.querySelector<HTMLElement>('[data-menu]')!;
  const triesEl = root.querySelector<HTMLElement>('[data-tries]')!;
  const knowEl = root.querySelector<HTMLElement>('[data-know]')!;
  const hintBtn = root.querySelector<HTMLButtonElement>('[data-hint]')!;
  const prevBtn = root.querySelector<HTMLButtonElement>('[data-go-day="-1"]')!;
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-go-day="1"]')!;

  const calendar = readCalendar(root.dataset);
  const realToday = calendar.today;
  // The dev server opens every day, to look at games that are still to come.
  if (import.meta.env.DEV) calendar.today = Math.max(calendar.today, calendar.count);

  const [list, names] = await Promise.all([
    read<[string, number, string, string[], string, string, string[], string, 0 | 1][]>(`${base}games.json`),
    root.dataset.names ? read<Record<string, string>>(root.dataset.names) : ({} as Record<string, string>),
  ]);
  const games = list.map(
    ([name, year, view, kinds, players, studio, themes, series, cover]): Game => ({ name, local: names[name], year, view, kinds, players, studio, themes, series, cover }),
  );
  const byName = new Map(games.map((game) => [game.name, game]));
  const find = (name: string) => byName.get(name)!;
  const search = createSearch(games);
  const runs = load();
  for (const saved of Object.values(runs)) saved.guesses = saved.guesses.map((name) => (name && byName.has(name) ? name : null));

  const asked = Number(new URLSearchParams(location.search).get('day'));
  let day = Number.isInteger(asked) && asked >= 1 && asked <= calendar.today ? asked : calendar.today;
  let puzzle: Puzzle;
  let answer: Game;
  let run: Run;
  let look = 0;
  let turn = 0;
  let cards: HTMLButtonElement[] = [];
  let found: Game[] = [];
  let active = 0;
  let shownHtml: Partial<Record<Fact, string>> = {};

  const isSharp = (name: string) => sharpSet.has(name);
  const clipPath = (name: string) => (isSharp(name) ? `${sharpBase}${name}` : `${base}${name}`);
  const thumb = (game: Game) => (game.cover ? `<img src="${base}games/${slugOf(game.name)}.webp" alt="" loading="lazy">` : '<i></i>');
  const keep = () => {
    runs[day] = run;
    if (!save(runs)) statusEl.textContent = t.notSaved;
  };
  const cardName = (index: number) => (index === COVER ? t.cover : put(t.secret, { number: index + 1 }));

  function deal() {
    table.replaceChildren();
    cards = [...puzzle.secrets, null].map((secret, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'daily-card';
      if (secret) {
        const src = clipPath(secret.clip);
        const wide = isSharp(secret.clip) ? '' : ' data-wide';
        button.innerHTML = `<span class="daily-face"><span class="daily-pic"${wide}><video muted loop playsinline preload="none" poster="${src}.jpg" src="${src}.mp4"></video></span><blockquote>${mark(secret.text)}</blockquote><footer><span>${put(t.secretOf, { number: index + 1, all: COVER })}</span><span>${escape(t.ourDemo)}</span></footer></span><span class="daily-back">${BOLT}</span>`;
      } else {
        button.innerHTML = `<span class="daily-face"><span class="daily-pic tall"><canvas width="14" height="16" role="img" aria-label="${escape(t.coverLabel)}"></canvas></span><blockquote>${mark(t.coverLine)}</blockquote></span><span class="daily-back">${BOLT}</span>`;
      }
      button.addEventListener('click', () => {
        if (button.dataset.at === 'seen') lay(index);
      });
      table.append(button);
      return button;
    });
    const art = new Image();
    art.onload = () => {
      const canvas = cards[COVER]?.querySelector('canvas');
      if (!canvas) return;
      const pen = canvas.getContext('2d')!;
      pen.drawImage(art, 0, 0, art.naturalWidth, (art.naturalWidth * 16) / 14, 0, 0, 14, 16);
    };
    art.src = `${covers}${puzzle.cover}.webp`;
  }

  // Cards sit on whole pixels, and the front one is flat to the screen: a tilted or subpixel card softens its text.
  function size() {
    const whole = (value: number) => 2 * Math.round(value / 2);
    const nudge = (value: number) => Math.round(value) - value;
    const width = table.clientWidth;
    const height = table.clientHeight;
    if (!width || !height) return;
    const rect = table.getBoundingClientRect();
    const max = parseFloat(getComputedStyle(table).getPropertyValue('--card')) || 410;
    for (const card of table.querySelectorAll<HTMLElement>('.daily-card')) {
      const cardWidth = whole(Math.min(max, width * 0.76));
      const cardHeight = whole(cardWidth * (card.classList.contains('box') ? 872 / 600 : 1.4));
      card.style.width = `${cardWidth}px`;
      card.style.height = `${cardHeight}px`;
      card.style.left = `${Math.round((width - cardWidth) / 2) + nudge(rect.left)}px`;
      card.style.top = `${Math.round((height - cardHeight) / 2) + nudge(rect.top + scrollY)}px`;
      const quote = card.querySelector<HTMLElement>('.daily-pic:not(.tall) + blockquote');
      if (quote) {
        for (let font = 37; font > 17; font--) {
          quote.style.setProperty('--q', String(font));
          if (quote.scrollHeight <= quote.clientHeight) break;
        }
      }
    }
  }

  function lay(index: number) {
    look = index;
    size();
    const openCount = run.guesses.length;
    const wide = table.clientWidth;
    const half = (cards[0]?.offsetWidth ?? 0) / 2;
    const room = Math.max(26, wide / 2 - half * 0.92);
    cards.forEach((card, at) => {
      const shut = at > openCount;
      const diff = at - index;
      const set = (vars: Record<string, string | number>) => {
        for (const [key, value] of Object.entries(vars)) card.style.setProperty(key, String(value));
      };
      card.dataset.at = shut ? 'shut' : at === index ? 'now' : 'seen';
      card.setAttribute(
        'aria-label',
        shut ? put(t.closed, { card: cardName(at) }) : at === COVER ? t.cover : plain(puzzle.secrets[at].text),
      );
      card.tabIndex = shut ? -1 : 0;
      if (at === index) {
        set({ '--x': '0px', '--y': '0px', '--z': '0px', '--r': '0deg', '--turn': '0deg', '--s': 1 });
        card.style.zIndex = '8';
      } else if (shut) {
        const step = at - Math.max(openCount, index);
        set({
          '--x': `${room * (0.62 + step * 0.1)}px`,
          '--y': `${6 + step * 5}px`,
          '--z': `${-step * 12}px`,
          '--r': `${4 + step * 2.6}deg`,
          '--turn': '180deg',
          '--s': 0.9,
        });
        card.style.zIndex = String(7 - step);
      } else {
        const step = Math.abs(diff);
        set({
          '--x': `${Math.sign(diff) * room * (0.58 + step * 0.12)}px`,
          '--y': `${4 + step * 5}px`,
          '--z': `${-step * 12}px`,
          '--r': `${Math.sign(diff) * (3.4 + step * 2.6)}deg`,
          '--turn': '0deg',
          '--s': 0.9,
        });
        card.style.zIndex = String(7 - step);
      }
      const video = card.querySelector('video');
      if (video) {
        if (at === index && !still) void video.play().catch(() => {});
        else video.pause();
      }
    });
  }

  function renderTries(markFresh: boolean) {
    return Array.from({ length: GUESSES }, (_, index) => {
      const name = run.guesses[index];
      if (name === undefined) {
        const nextClass = markFresh && index === run.guesses.length ? ' class="next"' : '';
        return `<li${nextClass}><div class="daily-slot">${index + 1}</div></li>`;
      }
      if (name === null) return `<li><div class="daily-slot">${escape(t.skippedSlot)}</div></li>`;
      const game = find(name);
      const results = FACT_ORDER.map((fact) => verdict(game, answer, fact));
      const label = `${nameOf(game)}: ${FACT_ORDER.map((fact, at) => `${FACTS[fact]} ${t.heard[results[at]]}`).join(t.comma)}`;
      const freshClass = markFresh && index === run.guesses.length - 1 ? ' new' : '';
      const slotArt = game.cover ? thumb(game) : `<span>${escape(titleOf(game))}</span>`;
      return `<li class="full${freshClass}"><button type="button" class="daily-slot" aria-label="${escape(label)}">${slotArt}</button><div class="daily-pips">${results.map((result) => `<i class="${result}"></i>`).join('')}</div><div class="daily-tip"><b>${escape(nameOf(game))}</b>${FACT_ORDER.map((fact, at) => `<span class="${results[at]}">${escape(shown(game, fact).map(valueOf).join(t.comma))}</span>`).join('')}</div></li>`;
    }).join('');
  }

  function paint() {
    const left = GUESSES - misses(run);
    [...livesBox.children].forEach((heart, index) => heart.classList.toggle('lost', index >= left));
    livesBox.setAttribute('aria-label', plural(left, t.guessesLeft));
    ptsEl.textContent = String(points(run));
    triesEl.innerHTML = renderTries(true);

    const html: Partial<Record<Fact, string>> = {};
    const spanYears = MAX_YEAR - MIN_YEAR + 1;
    for (const fact of FACT_ORDER) {
      const state = known(run, answer, fact, find);
      if (fact === 'year') {
        const low = 'sure' in state ? Number(state.sure[0]) : 'a' in state ? state.a : MIN_YEAR;
        const high = 'sure' in state ? Number(state.sure[0]) : 'b' in state ? state.b : MAX_YEAR;
        const tone = 'sure' in state ? 'same' : 'near' in state && state.near ? 'near' : '';
        const text =
          'sure' in state
            ? `${CHECK}${low}`
            : 'any' in state && state.any
              ? low === MIN_YEAR
                ? put(t.beforeYear, { year: high + 1 })
                : high === MAX_YEAR
                  ? put(t.afterYear, { year: low - 1 })
                  : put(t.yearRange, { from: low, to: high })
              : '';
        const aPct = ((low - MIN_YEAR) / spanYears) * 100;
        const bPct = ((MAX_YEAR - high) / spanYears) * 100;
        html[fact] = `<span class="when ${tone}">${text}</span><div class="daily-span ${tone}"><i style="--a:${aPct}%;--b:${bPct}%"></i></div>`;
      } else if ('sure' in state) {
        html[fact] = state.sure.map((value) => `<span class="same">${CHECK}${escape(valueOf(value))}</span>`).join('');
      } else if ('part' in state) {
        const partsHtml = [
          ...state.part.map((value) => `<span class="same">${CHECK}${escape(valueOf(value))}</span>`),
          ...state.maybe.map((value) => `<span class="near">${WAVE}${escape(valueOf(value))}</span>`),
          ...(state.part.length || state.maybe.length
            ? []
            : state.out.slice(-3).map((value) => `<span class="other">${escape(valueOf(value))}</span>`)),
        ].join('');
        html[fact] = partsHtml || '<span class="none">?</span>';
      }
    }
    knowEl.innerHTML = FACT_ORDER.map(
      (fact) => `<div class="${shownHtml[fact] && shownHtml[fact] !== html[fact] ? 'lit' : ''}"><dt>${escape(FACTS[fact])}</dt><dd>${html[fact]}</dd></div>`,
    ).join('');
    shownHtml = html;
    hintBtn.disabled = !nextHint(run, answer, find);
  }

  function lessonOf(name: string) {
    const wrong = find(name);
    const time = wrong.year === answer.year ? t.sameYear : wrong.year < answer.year ? t.isNewer : t.isOlder;
    const same = FACT_ORDER.filter((fact) => fact !== 'year' && verdict(wrong, answer, fact) === 'same' && shown(wrong, fact)[0]).map((fact) =>
      FACTS[fact].toLowerCase(),
    );
    const listText = same.length > 1 ? `${same.slice(0, -1).join(t.comma)}${t.and}${same.at(-1)}` : same[0];
    return `${bold(put(t.wrong, { game: titleOf(wrong) }))} ${escape(put(time, { shared: listText ? put(t.shared, { list: listText }) : '' }))}`;
  }

  function markOption() {
    const items = [...menu.querySelectorAll<HTMLElement>('li[role="option"]')];
    items.forEach((item, index) => {
      item.setAttribute('aria-selected', String(index === active));
      if (index === active) item.scrollIntoView({ block: 'nearest' });
    });
    input.setAttribute('aria-activedescendant', items[active]?.id ?? '');
  }

  function updateMenu() {
    const query = input.value.trim();
    found = query ? search(query, new Set(run.guesses)) : [];
    active = 0;
    menu.hidden = !query;
    input.setAttribute('aria-expanded', String(Boolean(query)));
    menu.innerHTML = found.length
      ? found
          .map(
            (game, index) =>
              `<li role="option" id="daily-option-${index}" data-i="${index}">${thumb(game)}${escape(nameOf(game))}<span>${game.local ? `${escape(game.name)} · ` : ''}${game.year}</span></li>`,
          )
          .join('')
      : `<li data-none>${escape(t.notListed)}</li>`;
    menu.scrollTop = 0;
    markOption();
    goBtn.textContent = query ? t.guess : t.skip;
    goBtn.disabled = Boolean(query) && !found.length;
    goBtn.classList.toggle('btn-primary', Boolean(query));
  }

  async function submitGuess(name: string | null) {
    if (finished(run) || (name && run.guesses.includes(name))) return;
    const before = points(run);
    const mine = ++turn;
    run.guesses.push(name);
    if (name === answer.name) run.won = true;
    keep();
    paint();
    input.value = '';
    updateMenu();
    if (run.won) {
      playChime('levelup');
      sayEl.innerHTML = bold(put(t.won, { game: titleOf(answer) }));
    } else {
      if (name) {
        playChime('miss');
        form.classList.remove('no');
        void form.offsetWidth;
        form.classList.add('no');
      }
      if (finished(run)) {
        if (!name) playChime('miss');
        sayEl.textContent = t.lost;
      } else if (run.guesses.length === COVER) {
        sayEl.innerHTML = `${name ? `${bold(put(t.wrong, { game: titleOf(find(name)) }))} ` : ''}${escape(t.lastGuess)}`;
      } else {
        sayEl.innerHTML = name ? lessonOf(name) : escape(t.skipped);
      }
    }
    await wait(finished(run) ? FINISH_MS : name ? REVEAL_MS : 0);
    if (mine !== turn) return;
    if (finished(run)) finish(true, before);
    else lay(run.guesses.length);
  }

  function sourcesHtml() {
    const links: [string | undefined, string][] = [
      [puzzle.story, t.story],
      [puzzle.wikipedia, puzzle.story ? t.moreWikipedia : t.wikipedia],
    ];
    return links
      .filter(([address]) => address)
      .map(([address, label]) => `<a href="${escape(address!)}" rel="noopener">${escape(label)}</a>.`)
      .join(' ');
  }

  function secretThumb(secret: Secret) {
    if (isSharp(secret.clip)) return `<img src="${sharpBase}${secret.clip}.jpg" alt="">`;
    return `<video src="${base}${secret.clip}.mp4" poster="${base}${secret.clip}.jpg" muted loop playsinline preload="metadata" aria-hidden="true"></video>`;
  }

  function finish(fresh: boolean, fromPoints?: number) {
    playBox.hidden = true;
    endBox.hidden = false;
    const total = points(run);
    const missed = misses(run);
    const hints = run.hints?.length ?? 0;
    const { played, average, best, streak } = stats(runs, realToday);
    const minutes = Math.max(1, Math.ceil((opensAt(realToday + 1, calendar.launch) - Date.now()) / 60_000));
    const timeText = minutes < 60 ? put(t.minutes, { minutes }) : put(t.hours, { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
    const how = !run.won ? t.itWas : missed ? put(t.onGuess, { count: run.guesses.length }) : t.onFirst;
    const link = new URL(`${location.pathname}?day=${day}`, location.origin).href;
    const message = shareText(day, run, link);
    const statRows: [string, number][] = [
      [t.stats.played, played],
      [t.stats.average, average],
      [t.stats.best, best],
      [t.stats.streak, streak],
    ];

    endBox.innerHTML = `<p class="daily-soft">${escape(how)}</p>
      <h1 tabindex="-1">${escape(nameOf(answer))}</h1>
      <p class="daily-soft">${escape(puzzle.about)}</p>
      <div class="daily-total" role="group" aria-label="${escape(t.score)}"><b data-total>${total}</b><span>${escape(t.points)}</span><span>${escape(plural(missed, t.misses))}<br>${escape(plural(hints, t.factsOpened))}</span></div>
      <ol class="daily-tries" aria-label="${escape(t.yourGuesses)}">${renderTries(false)}</ol>
      <div class="daily-msg"><pre>${escape(message)}</pre><button type="button" class="btn btn-primary btn-lg" data-copy>${escape(t.copy)}</button></div>
      <div class="daily-acts">${day > 1 ? `<button type="button" class="btn btn-lg" data-prev-day>${escape(put(t.playDay, { day: day - 1 }))}</button>` : ''}<button type="button" class="btn btn-lg" data-again>${escape(t.playAgain)}</button></div>
      <dl class="daily-stats">${statRows.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${value}</dd></div>`).join('')}</dl>
      <p class="daily-wait">${escape(put(t.opens, { day: realToday + 1, time: timeText }))}</p>`;

    endBox.querySelector<HTMLButtonElement>('[data-copy]')!.addEventListener('click', async (event) => {
      const button = event.currentTarget as HTMLButtonElement;
      button.textContent = (await copyText(message)) ? t.copied : t.notCopied;
      setTimeout(() => {
        button.textContent = t.copy;
      }, 1500);
    });
    endBox.querySelector<HTMLButtonElement>('[data-prev-day]')?.addEventListener('click', () => void open(day - 1));
    endBox.querySelector<HTMLButtonElement>('[data-again]')!.addEventListener('click', () => {
      delete runs[day];
      if (!save(runs)) statusEl.textContent = t.notSaved;
      void open(day);
    });

    // The five secrets fan out, and the cover comes into focus on top of them.
    look = -1;
    cards.forEach((card, index) => {
      card.dataset.at = 'fan';
      card.tabIndex = -1;
      if (index === COVER) {
        card.remove();
        return;
      }
      const offset = index - 2;
      const vars = {
        '--x': `${offset * table.clientWidth * 0.07}px`,
        '--y': `${Math.abs(offset) * 14 - 14}px`,
        '--z': `${index * 2}px`,
        '--r': `${offset * 8}deg`,
        '--turn': '0deg',
        '--s': '0.86',
      };
      for (const [key, value] of Object.entries(vars)) card.style.setProperty(key, value);
      card.style.zIndex = String(index);
      card.querySelector('video')?.pause();
    });

    const box = document.createElement('div');
    const canvas = document.createElement('canvas');
    box.className = 'daily-card box';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', put(t.coverOf, { game: nameOf(answer) }));
    box.append(canvas);
    table.append(box);
    size();

    const art = new Image();
    art.onload = async () => {
      for (const step of fresh && !still ? FOCUS_STEPS : [FOCUS_STEPS.at(-1)!]) {
        if (!box.isConnected) return;
        canvas.width = step;
        canvas.height = Math.round((step * art.naturalHeight) / art.naturalWidth);
        const pen = canvas.getContext('2d')!;
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(art, 0, 0, canvas.width, canvas.height);
        box.classList.toggle('sharp', step === FOCUS_STEPS.at(-1));
        await wait(FOCUS_MS);
      }
    };
    art.src = `${covers}${puzzle.cover}.webp`;

    afterBox.hidden = false;
    afterBox.innerHTML = `<h2>${t.play}</h2>
      <ul>${puzzle.secrets
        .map(
          (secret) =>
            `<li><a href="${lessonHref(secret.lesson, lessonsBase)}">${secretThumb(secret)}<b>${escape(secret.technique)}</b><p>${escape(plain(secret.text))}</p>${secret.weak ? `<small>${escape(t.weak)}</small>` : ''}</a></li>`,
        )
        .join('')}</ul>
      <p class="daily-src">${escape(put(t.people, { people: puzzle.by }))} ${sourcesHtml()}</p>`;

    if (fresh) {
      countTo(endBox.querySelector<HTMLElement>('[data-total]')!, run.won ? 100 : (fromPoints ?? total), total);
      endBox.querySelector<HTMLElement>('h1')!.focus({ preventScroll: true });
    }
  }

  async function open(next: number) {
    const mine = ++turn;
    const loaded = await read<Puzzle>(`${root.dataset.puzzles}${puzzleOf(next, calendar.count)}.json`);
    if (mine !== turn) return;
    day = next;
    puzzle = loaded;
    answer = find(puzzle.game);
    run = runs[day] ?? { guesses: [] };
    shownHtml = {};
    dayLabel.textContent = day === realToday ? put(t.todayDay, { day }) : put(t.day, { day });
    prevBtn.disabled = day <= 1;
    nextBtn.disabled = day >= calendar.today;
    playBox.hidden = false;
    endBox.hidden = true;
    afterBox.hidden = true;
    input.value = '';
    deal();
    size();
    paint();
    updateMenu();
    if (finished(run)) {
      finish(false);
      return;
    }
    const last = run.guesses.at(-1);
    if (run.guesses.length === COVER) sayEl.textContent = t.lastGuess;
    else if (last) sayEl.innerHTML = lessonOf(last);
    else sayEl.textContent = t.intro;
    if (still) {
      lay(run.guesses.length);
      return;
    }
    cards.forEach((card, index) => {
      card.style.setProperty('--x', `${table.clientWidth * 0.7}px`);
      card.style.setProperty('--y', '-60px');
      card.style.setProperty('--r', `${30 + index * 4}deg`);
    });
    void table.offsetWidth;
    setTimeout(() => {
      if (mine === turn) lay(run.guesses.length);
    }, DEAL_DELAY_MS);
  }

  input.addEventListener('input', updateMenu);
  input.addEventListener('click', () => {
    if (menu.hidden && input.value.trim()) updateMenu();
  });
  input.addEventListener('blur', () => {
    menu.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  });
  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && found.length) {
      event.preventDefault();
      active = (active + step + found.length) % found.length;
      markOption();
    } else if (event.key === 'Escape') {
      input.value = '';
      updateMenu();
    } else if (event.key === 'Enter' && !found.length) {
      // Enter guesses. It never skips, because a skip costs a guess.
      event.preventDefault();
    }
  });
  for (const node of [menu, goBtn]) node.addEventListener('pointerdown', (event) => event.preventDefault());
  menu.addEventListener('pointermove', (event) => {
    const item = (event.target as Element).closest<HTMLElement>('li[data-i]');
    if (!item || Number(item.dataset.i) === active) return;
    active = Number(item.dataset.i);
    menu.querySelectorAll<HTMLElement>('li[role="option"]').forEach((option, index) => {
      option.setAttribute('aria-selected', String(index === active));
    });
  });
  menu.addEventListener('click', (event) => {
    const item = (event.target as Element).closest<HTMLElement>('li[data-i]');
    if (!item) return;
    void submitGuess(found[Number(item.dataset.i)].name);
    input.focus({ preventScroll: true });
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!input.value.trim()) void submitGuess(null);
    else if (found[active]) void submitGuess(found[active].name);
  });
  hintBtn.addEventListener('click', () => {
    const fact = nextHint(run, answer, find);
    if (!fact) return;
    run.hints = [...(run.hints ?? []), fact];
    keep();
    paint();
    playChime('pass');
    const values = shown(answer, fact).map(valueOf).join(t.comma);
    statusEl.textContent = put(t.fact, { name: FACTS[fact], value: values });
  });
  prevBtn.addEventListener('click', () => void open(day - 1));
  nextBtn.addEventListener('click', () => void open(day + 1));

  void document.fonts.ready.then(size);
  new ResizeObserver(() => {
    if (!puzzle) return;
    if (finished(run)) size();
    else lay(look);
  }).observe(table);

  await open(day);
}
