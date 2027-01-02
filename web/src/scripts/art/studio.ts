// Art studio hub (seven animated doors) and the Train your eye practice room.
import { loadEngine } from '../pixel-kit';
import { fill, words } from '../words';
import { animationLoop, DRILL_WIDTH, drillHeight, make, onResize, paintCanvas, shuffle } from './canvas';
import { drillLevel, flawSize, nextDrill, readPlanWeeks, recordPair, TOP_LEVEL, topicProgress } from './memory';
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
const SHOW_DRILLS = ['values-flat', 'no-contact', 'card-hierarchy', 'no-focus', 'atmosphere'];
const YES_ICON =
  '<svg class="art-badge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg>';
const NO_ICON =
  '<svg class="art-badge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

export async function mountArtStudio(root: HTMLElement) {
  const data = JSON.parse(root.querySelector('[data-art-studio-data]')!.textContent!) as StudioData;
  const hub = root.querySelector<HTMLElement>('[data-art-hub]')!;
  const practice = root.querySelector<HTMLElement>('[data-art-practice]')!;
  const switcher = root.querySelector<HTMLElement>('[data-art-switch]')!;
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
    setInterval(() => {
      if (!hub.hidden && !document.hidden) {
        termStep++;
        paintTerm();
      }
    }, 2300);
  }

  // Load the procedural art engine for the hub doors and the Practice room.
  await loadEngine('demos/artkit', 'demos/art-drills');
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

  // Practice room
  {
    const topicsEl = practice.querySelector<HTMLElement>('[data-art-topics]')!;
    const roundEl = practice.querySelector<HTMLElement>('[data-art-round]')!;
    const duelEl = practice.querySelector<HTMLElement>('[data-art-duel]')!;
    const flipEl = practice.querySelector<HTMLElement>('[data-art-flip]')!;
    const askEl = practice.querySelector<HTMLElement>('[data-art-ask]')!;
    const drillTopics = data.topics.filter((t) => Boolean(t.drills));
    const ofTrack = (track: string) => drills.filter((d) => d.track === track);
    // On a narrow screen the pictures lie on top of each other: a tap shows the other one, and a button chooses.
    const narrow = matchMedia('(width <= 40rem)');

    let topic = initialTopic;
    let log: Outcome[] = [];
    let recent: string[] = [];
    let retries: { drill: Drill; at: number }[] = [];
    let stop = () => {};
    let played = false;
    // What the keys 1 and 2 do with the pair on the screen.
    let onKey: (side: number) => void = () => {};

    const pool = (): Drill[] => {
      const track = drillTopics.find((t) => t.id === topic)?.drills;
      return track ? ofTrack(track) : drills;
    };

    const openTopic = (id: string) => {
      topic = id;
      const query = topic === 'all' ? '' : `?topic=${topic}`;
      history.replaceState(null, '', `${data.basePath}${query}#practice`);
      start();
    };

    const lessonLink = (slug: string) => {
      const info = data.lessons[slug];
      return make('a', { className: 'art-under', href: info?.href ?? `/lessons/${slug}/`, textContent: info?.name ?? text.openLesson });
    };

    const button = (label: string, kind: 'primary' | 'secondary', onClick: () => void) => {
      const btn = make('button', { type: 'button', className: `btn btn-${kind}`, textContent: label });
      btn.addEventListener('click', onClick);
      return btn;
    };

    const renderTopicButton = (id: string, name: string, list: Drill[]) => {
      const btn = make('button', { type: 'button' }, name, make('i'));
      btn.style.setProperty('--lv', `${topicProgress(list)}%`);
      btn.setAttribute('aria-pressed', String(id === topic));
      btn.addEventListener('click', () => openTopic(id));
      return btn;
    };

    const paintBar = () => {
      const scroll = topicsEl.scrollLeft;
      topicsEl.replaceChildren(
        renderTopicButton('all', data.everything, drills),
        ...drillTopics.map((t) => renderTopicButton(t.id, t.name, ofTrack(t.drills!))),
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
        scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    /** The topic to work on next: where most went wrong in this round, or else the one with the least progress. */
    const nextTopic = () => {
      const scored = drillTopics.map((t) => {
        const answers = log.filter(({ drill }) => drill.track === t.drills);
        const lost = answers.reduce((sum, { right, named }) => sum + (right ? (named ? 0 : 0.5) : 1), 0);
        return { topic: t, lost, share: answers.length ? lost / answers.length : 0, progress: topicProgress(ofTrack(t.drills!)) };
      });
      const worst = scored.filter(({ lost }) => lost).sort((a, b) => b.lost - a.lost || b.share - a.share)[0];
      if (worst) return { topic: worst.topic, why: text.missedMost };
      const least = scored.filter(({ topic: { id } }) => id !== topic).sort((a, b) => a.progress - b.progress)[0];
      return { topic: least.topic, why: text.practicedLeast };
    };

    const showEnd = () => {
      paintBar();
      onKey = () => {};
      const rightCount = log.filter((x) => x.right).length;
      const missed = [...new Map(log.filter((x) => !x.right || !x.named).map(({ drill }) => [drill.id, drill])).values()];
      const advice = nextTopic();
      duelEl.className = 'art-duel over';
      duelEl.replaceChildren();
      flipEl.hidden = true;

      const go = button(fill(text.practiceTopic, { topic: advice.topic.name }), 'primary', () => openTopic(advice.topic.id));
      askEl.replaceChildren(
        make('h2', { textContent: fill(text.scoreOf, { right: rightCount, total: ROUND }) }),
        make('p', { className: 'art-why', textContent: `${missed.length ? '' : `${text.nothingMissed} `}${fill(advice.why, { topic: advice.topic.name })}` }),
        ...(missed.length
          ? [make('ul', { className: 'art-missed' }, ...missed.map((d) => make('li', {}, make('span', { textContent: d.flaw ?? d.ask }), lessonLink(d.lesson))))]
          : []),
        make('div', { className: 'art-row' }, go, button(text.anotherRound, 'secondary', start)),
      );
      go.focus({ preventScroll: true });
    };

    const showDrill = (d: Drill) => {
      const siblings = ofTrack(d.track);
      const top = narrow.matches ? (d.phone ?? TOP_LEVEL) : TOP_LEVEL;
      const level = Math.min(top, drillLevel(d, siblings));
      let k = flawSize(level);
      const seed = Math.floor(Math.random() * 1e5);
      const goodSide = Math.random() < 0.5 ? 0 : 1;
      const h = drillHeight(d);
      let pics = d.make(seed, k);
      let chosen: number | undefined;
      let shown = 0;

      paintBar();
      duelEl.className = 'art-duel';
      flipEl.hidden = false;

      const views = [0, 1].map((side) => {
        const canvas = make('canvas');
        const btn = make('button', { type: 'button', className: 'art-view' }, canvas, make('span', { className: 'art-num', textContent: String(side + 1) }));
        btn.style.setProperty('--ar', `${DRILL_WIDTH} / ${h}`);
        btn.addEventListener('click', () => (narrow.matches ? show(1 - shown) : pick(side)));
        return { btn, canvas };
      });
      duelEl.replaceChildren(...views.map((v) => v.btn));

      const tabs = [0, 1].map((side) => {
        const tab = make('button', { type: 'button', textContent: fill(text.picture, { n: side + 1 }) });
        tab.addEventListener('click', () => show(side));
        return tab;
      });
      flipEl.replaceChildren(...tabs);

      const show = (side: number) => {
        shown = side;
        views.forEach(({ btn }, i) => btn.classList.toggle('now', i === side));
        tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === side)));
        nameViews();
      };

      // A picture says what a click on it does, and that depends on the width of the screen.
      const nameViews = () =>
        views.forEach(({ btn }, i) => {
          const name = fill(text.picture, { n: i + 1 });
          btn.setAttribute('aria-label', narrow.matches ? `${name}. ${text.showOther}` : name);
        });

      const draw = (t = 0.6) => {
        views.forEach(({ canvas }, i) => paintCanvas(canvas, DRILL_WIDTH, h, i === goodSide ? pics.good : pics.bad, t));
      };
      draw();
      const stopResize = onResize(() => draw(), duelEl);
      const stopLoop = d.anim ? animationLoop(duelEl, draw) : () => {};
      narrow.addEventListener('change', nameViews);
      stop = () => {
        stopResize();
        stopLoop();
        narrow.removeEventListener('change', nameViews);
      };

      const mark = () => {
        views.forEach(({ btn }, i) => {
          btn.querySelector('.art-mark')?.remove();
          const rings = pics.at.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`).join('');
          btn.insertAdjacentHTML('beforeend', `<svg class="art-mark${i === goodSide ? ' good' : ''}" viewBox="0 0 ${DRILL_WIDTH} ${h}" aria-hidden="true">${rings}</svg>`);
        });
      };

      const pick = (side: number) => {
        if (chosen !== undefined) return;
        chosen = side;
        played = true;
        const right = side === goodSide;

        views.forEach(({ btn }, i) => {
          const isGood = i === goodSide;
          btn.classList.add('done', isGood ? 'good' : 'bad');
          btn.insertAdjacentHTML('beforeend', isGood ? YES_ICON : NO_ICON);
          tabs[i].classList.add(isGood ? 'good' : 'bad');
        });
        // What is asked and explained next is about the picture with the mistake.
        show(1 - goodSide);

        const verdict = right ? text.yes : fill(text.notThisOne, { n: goodSide + 1 });
        if (!d.flaw) return explain(verdict, right, true);

        const others = [
          ...new Set(
            shuffle(drills.filter((x) => x.flaw && x.flaw !== d.flaw))
              .sort((a, b) => (a.scene === d.scene ? 0 : a.track === d.track ? 1 : 2) - (b.scene === d.scene ? 0 : b.track === d.track ? 1 : 2))
              .map((x) => x.flaw!),
          ),
        ].slice(0, 2);
        const flawButtons = shuffle([d.flaw, ...others]).map((flaw) =>
          button(flaw, 'secondary', () => explain(fill(flaw === d.flaw ? text.youNamedIt : text.notThat, { flaw: d.flaw! }), right, flaw === d.flaw)),
        );
        askEl.replaceChildren(
          make('h2', { textContent: `${verdict} ${text.whatWrong}` }),
          make('div', { className: 'art-row' }, ...flawButtons),
        );
        flawButtons[0].focus({ preventScroll: true });
      };

      const explain = (headline: string, right: boolean, named: boolean) => {
        const after = recordPair(d, level, { right, named }, top);
        log.push({ drill: d, right, named });
        // A missed pair comes back a few pairs later, easier, while the explanation is still fresh.
        if (!right && !retries.some(({ drill }) => drill === d)) retries.push({ drill: d, at: log.length + 3 });
        paintBar();
        mark();

        const nextBtn = button(log.length >= ROUND ? text.seeRound : text.next, 'primary', () => {
          next();
          scrollTopIfNeeded();
        });
        const grayBtn = button(text.seeGray, 'secondary', () => {
          const gray = duelEl.classList.toggle('gray');
          grayBtn.classList.toggle('on', gray);
          grayBtn.setAttribute('aria-pressed', String(gray));
        });
        const row = make('div', { className: 'art-row' }, nextBtn, grayBtn);
        if (k < 0.8) {
          const obviousBtn = button(text.makeObvious, 'secondary', () => {
            k = 1;
            pics = d.make(seed, 1);
            draw();
            mark();
            obviousBtn.remove();
          });
          row.append(obviousBtn);
        }

        const change = !right ? text.comesEasier : !named ? text.comesAgain : after > level ? text.comesHarder : text.atTheTop;
        askEl.replaceChildren(
          make('h2', { textContent: headline }),
          make('p', { className: 'art-why', textContent: `${d.why} ` }, make('b', { textContent: d.fix })),
          make('p', { className: 'art-soft' }, lessonLink(d.lesson), make('span', { textContent: fill(change, { level: after }) })),
          row,
        );
        nextBtn.focus({ preventScroll: true });
      };

      const keysSpan = make('span', { className: 'art-keys' });
      for (const part of text.orPress.split(/(\{k[12]\})/)) {
        if (part === '{k1}') keysSpan.append(make('kbd', { textContent: '1' }));
        else if (part === '{k2}') keysSpan.append(make('kbd', { textContent: '2' }));
        else keysSpan.append(part);
      }
      const choose = button(text.choosePicture, 'primary', () => pick(shown));
      choose.classList.add('art-choose');
      askEl.replaceChildren(
        make('h2', { textContent: d.ask }),
        make('p', { className: 'art-soft art-wide' }, text.pickPicture, keysSpan),
        make('p', { className: 'art-soft art-narrow' }, text.tapToSwitch),
        make('div', { className: 'art-row art-narrow' }, choose),
      );
      show(0);
      onKey = (side) => (narrow.matches ? show(side) : pick(side));
    };

    const next = () => {
      stop();
      if (log.length >= ROUND) return showEnd();
      const due = retries.findIndex(({ at }) => at <= log.length);
      const d = due >= 0 ? retries[due].drill : !played && topic === 'all' ? byId['values-flat'] : nextDrill(pool(), recent);
      if (due >= 0) retries[due].at = Infinity;
      recent.push(d.id);
      showDrill(d);
    };

    const start = () => {
      stop();
      log = [];
      retries = [];
      next();
    };

    start();
    void document.fonts.ready.then(() => dispatchEvent(new Event('resize')));

    addEventListener('keydown', (event) => {
      if (practice.hidden || !/^[12]$/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;
      const rect = duelEl.getBoundingClientRect();
      if (!rect.height || rect.bottom < 0 || rect.top > innerHeight) return;
      onKey(Number(event.key) - 1);
    });
  }
}
