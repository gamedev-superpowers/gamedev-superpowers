// Art studio hub (seven animated doors) and the Train your eye practice room.
import { loadEngine } from '../pixel-kit';
import { fill, words } from '../words';
import { animationLoop, DRILL_WIDTH, drillHeight, make, onResize, paintCanvas, prefersCalm, shuffle } from './canvas';
import { drillRecord, flawSize, nextDrill, readPlanWeeks, recordPair, topicProgress } from './memory';
import type { Drill, Outcome, Topic } from './types';

interface StudioData {
  basePath: string;
  everything: string;
  topics: Topic[];
  lessons: Record<string, { name: string; href: string }>;
  landscapeHeight: number;
  landscapeSteps: number;
}

const ROUND = 12;
const SHOW_DRILLS = ['values-flat', 'no-contact', 'card-align', 'black-shadow', 'atmosphere'];
const YES_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg>';
const NO_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

export async function mountArtStudio(root: HTMLElement) {
  const data = JSON.parse(root.querySelector('[data-art-studio-data]')!.textContent!) as StudioData;
  const hub = root.querySelector<HTMLElement>('[data-art-hub]')!;
  const practice = root.querySelector<HTMLElement>('[data-art-practice]')!;
  const switcher = root.querySelector<HTMLElement>('[data-art-switch]')!;
  const calm = prefersCalm();
  const text = words.art;

  const params = new URLSearchParams(location.search);
  const initialTopic = data.topics.some(({ id, drills }) => drills && id === params.get('topic')) ? params.get('topic')! : 'all';
  let inPractice = location.hash === '#practice' || params.has('topic');

  const syncMode = () => {
    hub.hidden = inPractice;
    practice.hidden = !inPractice;
    switcher.hidden = !inPractice;
    const practiceTab = switcher.querySelector<HTMLElement>('[data-art-tab="practice"]');
    if (practiceTab) {
      if (inPractice) practiceTab.setAttribute('aria-current', 'page');
      else practiceTab.removeAttribute('aria-current');
    }
    scrollTo({ top: 0, behavior: 'instant' });
    dispatchEvent(new Event('resize'));
  };

  syncMode();

  // Clicking the Practice door or tab switches without a reload; clicking Art studio returns to the hub.
  root.querySelector('[data-art-door-practice]')?.addEventListener('click', (event) => {
    event.preventDefault();
    inPractice = true;
    history.pushState(null, '', `${data.basePath}#practice`);
    syncMode();
  });
  switcher.querySelector('[data-art-tab="practice"]')?.addEventListener('click', (event) => {
    event.preventDefault();
    inPractice = true;
    if (location.hash !== '#practice') history.pushState(null, '', `${data.basePath}#practice`);
    syncMode();
  });
  switcher.querySelector('[data-art-hub-link]')?.addEventListener('click', (event) => {
    event.preventDefault();
    inPractice = false;
    history.pushState(null, '', data.basePath);
    syncMode();
    syncDial();
  });
  addEventListener('hashchange', () => {
    inPractice = location.hash === '#practice' || new URLSearchParams(location.search).has('topic');
    syncMode();
    if (!inPractice) syncDial();
  });
  addEventListener('popstate', () => {
    inPractice = location.hash === '#practice' || new URLSearchParams(location.search).has('topic');
    syncMode();
    if (!inPractice) syncDial();
  });

  // Sync the Twelve weeks dial preview immediately (no canvas needed).
  const dialItems = [...hub.querySelectorAll<HTMLElement>('[data-art-dial] i')];
  const syncDial = () => {
    const weeks = readPlanWeeks();
    let nextWeek = 1;
    while (weeks.includes(nextWeek) && nextWeek <= 12) nextWeek++;
    dialItems.forEach((item, index) => {
      const week = index + 1;
      item.className = weeks.includes(week) ? 'did' : week === nextWeek ? 'now' : '';
    });
  };
  syncDial();

  // Animate the cycling Words preview immediately.
  const termSpans = [...hub.querySelectorAll<HTMLElement>('[data-art-terms] span')];
  if (termSpans.length) {
    let termStep = 0;
    const paintTerm = () => termSpans.forEach((span, index) => span.classList.toggle('on', index === termStep % termSpans.length));
    paintTerm();
    if (!calm) {
      setInterval(() => {
        if (!hub.hidden && !document.hidden) {
          termStep++;
          paintTerm();
        }
      }, 2300);
    }
  }

  // Load the procedural art engine for the hub doors and the Practice room.
  await loadEngine('demos/artkit', 'demos/art-type', 'demos/art-drills');
  const { drills, repairs } = window.ArtKit!;
  const byId = Object.fromEntries(drills.map((d) => [d.id, d]));

  // Hub live canvas previews
  {
    const [pairA, pairB] = [...hub.querySelectorAll<HTMLCanvasElement>('[data-art-pair-preview] canvas')];
    const [swapA, swapB] = [...hub.querySelectorAll<HTMLCanvasElement>('[data-art-swap-preview] canvas')];
    const grow = hub.querySelector<HTMLCanvasElement>('[data-art-grow-preview]')!;
    const show = SHOW_DRILLS.map((id) => byId[id]).filter((d): d is Drill => Boolean(d && drillHeight(d) === 260));
    let nPair = 0;
    let nFix = 0;

    const drawPair = () => {
      const d = show[nPair % show.length];
      if (!d || !pairA || !pairB) return;
      const p = d.make(11 + nPair, 1);
      const side = nPair % 2;
      paintCanvas(pairA, DRILL_WIDTH, 260, side ? p.good : p.bad, 0.6);
      paintCanvas(pairB, DRILL_WIDTH, 260, side ? p.bad : p.good, 0.6);
    };
    const drawSwap = () => {
      const d = byId['hue-soup'];
      if (!d || !swapA || !swapB) return;
      const p = d.make(7, 1);
      paintCanvas(swapA, DRILL_WIDTH, 260, p.bad, 0.6);
      paintCanvas(swapB, DRILL_WIDTH, 260, p.good, 0.6);
    };
    const drawGrow = () => {
      if (!grow || !repairs.landscape) return;
      const stepIndex = nFix % data.landscapeSteps;
      paintCanvas(grow, 360, data.landscapeHeight, (ctx, w, h) => repairs.landscape(ctx, w, h, stepIndex));
    };
    const redrawDoors = () => {
      if (hub.hidden) return;
      drawPair();
      drawSwap();
      drawGrow();
      syncDial();
    };

    redrawDoors();
    addEventListener('resize', redrawDoors);
    void document.fonts.ready.then(redrawDoors);
    if (!calm) {
      setInterval(() => {
        if (!hub.hidden && !document.hidden) {
          nPair++;
          drawPair();
        }
      }, 3200);
      setInterval(() => {
        if (!hub.hidden && !document.hidden) {
          nFix++;
          drawGrow();
        }
      }, 1300);
    }
  }

  // Practice room
  {
    const topicsEl = practice.querySelector<HTMLElement>('[data-art-topics]')!;
    const roundEl = practice.querySelector<HTMLElement>('[data-art-round]')!;
    const duelEl = practice.querySelector<HTMLElement>('[data-art-duel]')!;
    const askEl = practice.querySelector<HTMLElement>('[data-art-ask]')!;
    const drillTopics = data.topics.filter((t) => Boolean(t.drills));

    let topic = initialTopic;
    let log: Outcome[] = [];
    let recent: string[] = [];
    let stop = () => {};
    let played = false;

    const lessonLink = (slug: string) => {
      const info = data.lessons[slug];
      const a = make('a', { className: 'art-under', href: info?.href ?? `/lessons/${slug}/`, textContent: info?.name ?? text.openLesson });
      return a;
    };

    const pool = (): Drill[] =>
      drills.filter((d) => {
        if (topic === 'all') return !(calm && d.anim);
        const track = drillTopics.find((t) => t.id === topic)?.drills;
        return d.track === track;
      });

    const renderTopicButton = (id: string, name: string, list: Drill[]) => {
      const bar = make('i');
      const btn = make('button', { type: 'button' }, name, bar);
      btn.style.setProperty('--lv', `${topicProgress(list)}%`);
      btn.setAttribute('aria-pressed', String(id === topic));
      btn.addEventListener('click', () => {
        topic = id;
        const query = topic === 'all' ? '' : `?topic=${topic}`;
        history.replaceState(null, '', `${data.basePath}${query}#practice`);
        start();
      });
      return btn;
    };

    const paintBar = () => {
      const scroll = topicsEl.scrollLeft;
      topicsEl.replaceChildren(
        renderTopicButton('all', data.everything, drills),
        ...drillTopics.map((t) => renderTopicButton(t.id, t.name, drills.filter((d) => d.track === t.drills))),
      );
      topicsEl.scrollLeft = scroll;
      roundEl.replaceChildren(
        ...Array.from({ length: ROUND }, (_, i) =>
          make('li', {
            className: i < log.length ? (log[i].right ? 'yes' : 'no') : i === log.length ? 'now' : '',
          }),
        ),
      );
    };

    const scrollTopIfNeeded = () => {
      if (duelEl.getBoundingClientRect().top < 64) {
        scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
      }
    };

    const showEnd = () => {
      paintBar();
      const rightCount = log.filter((x) => x.right).length;
      const missed = [...new Set(log.filter((x) => !x.right).map((x) => x.drill.lesson))];
      duelEl.className = 'art-duel';
      duelEl.replaceChildren();

      const why = make('p', { className: 'art-why' });
      if (missed.length) {
        const [before = '', after = ''] = text.readBefore.split('{list}');
        why.append(before);
        missed.forEach((slug, idx) => {
          if (idx > 0) why.append(', ');
          why.append(lessonLink(slug));
        });
        why.append(after);
      } else {
        why.textContent = text.nothingMissed;
      }

      const againBtn = make('button', { type: 'button', className: 'btn btn-primary', textContent: text.anotherRound });
      againBtn.addEventListener('click', start);
      askEl.replaceChildren(
        make('h2', { textContent: fill(text.scoreOf, { right: rightCount, total: ROUND }) }),
        why,
        make('div', { className: 'art-row' }, againBtn),
      );
      againBtn.focus({ preventScroll: true });
    };

    const showDrill = (d: Drill) => {
      let k = flawSize(drillRecord(d.id).level);
      const seed = Math.floor(Math.random() * 1e5);
      const goodSide = Math.random() < 0.5 ? 0 : 1;
      const h = drillHeight(d);
      let pics = d.make(seed, k);
      let done = false;

      paintBar();
      duelEl.className = `art-duel${h > 300 ? ' tall' : ''}`;

      const views = [0, 1].map((side) => {
        const canvas = make('canvas');
        const btn = make('button', { type: 'button' }, canvas);
        btn.setAttribute('aria-label', fill(text.picture, { n: side + 1 }));
        btn.style.setProperty('--ar', `${DRILL_WIDTH} / ${h}`);
        btn.addEventListener('click', () => pick(side));
        return { btn, canvas };
      });
      duelEl.replaceChildren(...views.map((v) => v.btn));

      const draw = (t = 0.6) => {
        views.forEach(({ canvas }, i) => paintCanvas(canvas, DRILL_WIDTH, h, i === goodSide ? pics.good : pics.bad, t));
      };
      draw();
      const stopResize = onResize(() => draw(), duelEl);
      const stopLoop = d.anim && !calm ? animationLoop(duelEl, draw) : () => {};
      stop = () => {
        stopResize();
        stopLoop();
      };

      const soft = make('p', { className: 'art-soft' }, text.pickPicture);
      const keysSpan = make('span', { className: 'art-keys' });
      const parts = text.orPress.split(/(\{k[12]\})/);
      for (const part of parts) {
        if (part === '{k1}') keysSpan.append(make('kbd', { textContent: '1' }));
        else if (part === '{k2}') keysSpan.append(make('kbd', { textContent: '2' }));
        else keysSpan.append(part);
      }
      soft.append(keysSpan);
      askEl.replaceChildren(make('h2', { textContent: d.ask }), soft);

      const explain = (headline: string) => {
        const nextBtn = make('button', {
          type: 'button',
          className: 'btn btn-primary',
          textContent: log.length >= ROUND ? text.seeRound : text.next,
        });
        nextBtn.addEventListener('click', () => {
          next();
          scrollTopIfNeeded();
        });

        const grayBtn = make('button', { type: 'button', className: 'btn btn-secondary', textContent: text.seeGray });
        grayBtn.addEventListener('click', () => grayBtn.classList.toggle('on', duelEl.classList.toggle('gray')));

        const row = make('div', { className: 'art-row' }, nextBtn, grayBtn);
        if (k < 0.8) {
          const obviousBtn = make('button', { type: 'button', className: 'btn btn-secondary', textContent: text.makeObvious });
          obviousBtn.addEventListener('click', () => {
            k = 1;
            pics = d.make(seed, 1);
            draw();
            obviousBtn.remove();
          });
          row.append(obviousBtn);
        }
        row.append(lessonLink(d.lesson));

        askEl.replaceChildren(make('h2', { textContent: headline }), make('p', { className: 'art-why', textContent: d.why }), row);
        nextBtn.focus({ preventScroll: true });
      };

      const pick = (side: number) => {
        if (done) return;
        done = true;
        played = true;
        const right = side === goodSide;
        recordPair(d.id, right);
        log.push({ drill: d, right });
        paintBar();

        views.forEach(({ btn }, index) => {
          const isGood = index === goodSide;
          btn.disabled = true;
          btn.classList.add(isGood ? 'good' : 'bad');
          btn.insertAdjacentHTML('beforeend', isGood ? YES_ICON : NO_ICON);
        });

        if (!d.flaw) {
          explain(right ? text.yes : goodSide ? text.itIsRight : text.itIsLeft);
          return;
        }

        const others = [
          ...new Set(
            shuffle(drills.filter((x) => x.flaw && x.flaw !== d.flaw))
              .sort(
                (a, b) =>
                  (a.scene === d.scene ? 0 : a.track === d.track ? 1 : 2) -
                  (b.scene === d.scene ? 0 : b.track === d.track ? 1 : 2),
              )
              .map((x) => x.flaw!),
          ),
        ].slice(0, 2);

        const flawButtons = shuffle([d.flaw, ...others]).map((flaw) => {
          const b = make('button', { type: 'button', className: 'btn btn-secondary', textContent: flaw });
          b.addEventListener('click', () => explain(flaw === d.flaw ? text.youNamedIt : fill(text.notThat, { flaw: d.flaw! })));
          return b;
        });
        const prefix = right ? text.yes : goodSide ? text.trainedRight : text.trainedLeft;
        askEl.replaceChildren(
          make('h2', { textContent: `${prefix} ${text.whatWrong}` }),
          make('div', { className: 'art-row' }, ...flawButtons),
        );
      };
    };

    const next = () => {
      stop();
      if (log.length >= ROUND) return showEnd();
      const list = pool();
      const d = !played && topic === 'all' && byId['values-flat'] ? byId['values-flat'] : nextDrill(list, recent);
      recent.push(d.id);
      showDrill(d);
    };

    const start = () => {
      stop();
      log = [];
      next();
    };

    start();
    void document.fonts.ready.then(() => dispatchEvent(new Event('resize')));

    addEventListener('keydown', (event) => {
      if (practice.hidden || !/^[12]$/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;
      const rect = duelEl.getBoundingClientRect();
      if (!rect.height || rect.bottom < 0 || rect.top > innerHeight) return;
      const btn = duelEl.querySelectorAll<HTMLButtonElement>('button')[Number(event.key) - 1];
      if (btn && !btn.disabled) btn.click();
    });
  }
}
