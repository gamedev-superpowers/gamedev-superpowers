// Step by step recipe box and the Twelve weeks plan room on /art/process/.
import { fill, words } from '../words';
import { make } from './canvas';
import { readPlanWeeks, readStepTicks, savePlanWeeks, saveStepTicks } from './memory';

interface ProcessItem {
  id: string;
  name: string;
  tab: string;
  text: string;
  time: string;
  steps: { title: string; text: string; picture: string }[];
}

interface WeekItem {
  week: number;
  name: string;
  exercise: string;
  time: string;
  make: string;
  check: string;
  picture: string;
  lessons: { name: string; href: string; still: string }[];
}

interface ProcessData {
  processes: ProcessItem[];
  plan: WeekItem[];
}

export function mountProcess(root: HTMLElement) {
  const data = JSON.parse(root.querySelector('[data-art-process-data]')!.textContent!) as ProcessData;
  const stepsRoom = root.querySelector<HTMLElement>('[data-art-room="steps"]')!;
  const planRoom = root.querySelector<HTMLElement>('[data-art-room="plan"]')!;
  const tabsEl = root.querySelector<HTMLElement>('[data-s-tabs]')!;
  const sNameEl = root.querySelector<HTMLElement>('[data-s-name]')!;
  const sTextEl = root.querySelector<HTMLElement>('[data-s-text]')!;
  const sTimeEl = root.querySelector<HTMLElement>('[data-s-time]')!;
  const sListEl = root.querySelector<HTMLElement>('[data-s-list]')!;
  const weeksEl = root.querySelector<HTMLElement>('[data-l-weeks]')!;
  const lNameEl = root.querySelector<HTMLElement>('[data-l-name]')!;
  const lDoEl = root.querySelector<HTMLElement>('[data-l-do]')!;
  const lTimeEl = root.querySelector<HTMLElement>('[data-l-time]')!;
  const lMakeEl = root.querySelector<HTMLElement>('[data-l-make]')!;
  const lPictureEl = root.querySelector<HTMLImageElement>('[data-l-picture]')!;
  const lCheckEl = root.querySelector<HTMLElement>('[data-l-check]')!;
  const lTickBtn = root.querySelector<HTMLButtonElement>('[data-l-tick]')!;
  const lDoneEl = root.querySelector<HTMLElement>('[data-l-done]')!;
  const lLessonsEl = root.querySelector<HTMLElement>('[data-l-lessons]')!;
  const text = words.art;

  const ticks = readStepTicks();
  let weeks = readPlanWeeks();

  // Step by step recipe box
  const openProcess = (proc: ProcessItem, updateHash: boolean) => {
    tabsEl.querySelectorAll<HTMLButtonElement>('button').forEach((btn, idx) => {
      btn.setAttribute('aria-selected', String(data.processes[idx] === proc));
    });
    sNameEl.textContent = proc.name;
    sTextEl.textContent = proc.text;
    sTimeEl.textContent = proc.time;

    const checked = ticks[proc.id] ?? [];
    sListEl.replaceChildren(
      ...proc.steps.map((step, i) => {
        const box = make('input', { type: 'checkbox', checked: checked.includes(i) });
        box.addEventListener('change', () => {
          ticks[proc.id] = [...sListEl.querySelectorAll<HTMLInputElement>('input')].flatMap((input, idx) =>
            input.checked ? [idx] : [],
          );
          saveStepTicks(ticks);
        });
        const picture = make('img', { src: step.picture, alt: '', width: 880, height: 550, loading: 'lazy', decoding: 'async' });
        return make('li', {}, make('label', {}, box, picture, make('strong', { textContent: step.title }), make('span', { textContent: step.text })));
      }),
    );
    if (updateHash) history.replaceState(null, '', `#${proc.id}`);
  };

  tabsEl.replaceChildren(
    ...data.processes.map((proc) => {
      const btn = make('button', { type: 'button', textContent: proc.tab });
      btn.setAttribute('role', 'tab');
      btn.addEventListener('click', () => openProcess(proc, true));
      return btn;
    }),
  );

  // Twelve weeks plan
  let currentWeek = data.plan.findIndex((w) => !weeks.includes(w.week));
  if (currentWeek < 0) currentWeek = data.plan.length - 1;

  const paintPlan = () => {
    const w = data.plan[currentWeek];
    const did = weeks.includes(w.week);

    weeksEl.replaceChildren(
      ...data.plan.map((item, idx) => {
        const btn = make('button', { type: 'button' }, make('i', { textContent: String(item.week) }), item.name);
        if (idx === currentWeek) btn.setAttribute('aria-current', 'step');
        btn.addEventListener('click', () => {
          currentWeek = idx;
          paintPlan();
        });
        return make('li', { className: weeks.includes(item.week) ? 'did' : '' }, btn);
      }),
    );

    let run = 0;
    while (weeks.includes(run + 1)) run++;
    weeksEl.style.setProperty('--done', `${(Math.max(0, run - 1) / Math.max(1, data.plan.length - 1)) * 100}%`);

    lNameEl.textContent = w.name;
    lDoEl.textContent = w.exercise;
    lTimeEl.textContent = w.time;
    lMakeEl.textContent = w.make;
    lPictureEl.src = w.picture;
    lCheckEl.textContent = w.check;
    lTickBtn.textContent = did ? text.notDoneWeek : text.didWeek;
    lDoneEl.textContent = weeks.length
      ? fill(text.doneOfTotal, { done: weeks.length, total: data.plan.length })
      : text.startWhenever;

    lLessonsEl.replaceChildren(
      ...w.lessons.map((lesson) => {
        const img = make('img', { src: lesson.still, alt: '', loading: 'lazy' });
        const link = make('a', { href: lesson.href }, img, make('b', { textContent: lesson.name }));
        return make('li', {}, link);
      }),
    );
  };

  lTickBtn.addEventListener('click', () => {
    const weekNum = data.plan[currentWeek].week;
    if (weeks.includes(weekNum)) {
      weeks = weeks.filter((x) => x !== weekNum);
    } else {
      weeks = [...weeks, weekNum];
      if (currentWeek < data.plan.length - 1) currentWeek++;
    }
    savePlanWeeks(weeks);
    paintPlan();
  });

  // Switch between Step by step and Twelve weeks via hash, keeping the switcher bar in sync.
  const stepsTab = document.querySelector<HTMLElement>('[data-art-tab="steps"]');
  const planTab = document.querySelector<HTMLElement>('[data-art-tab="plan"]');

  const syncRoom = () => {
    const hash = location.hash.slice(1);
    const isPlan = hash === 'plan';
    stepsRoom.hidden = isPlan;
    planRoom.hidden = !isPlan;
    if (stepsTab) {
      if (isPlan) stepsTab.removeAttribute('aria-current');
      else stepsTab.setAttribute('aria-current', 'page');
    }
    if (planTab) {
      if (isPlan) planTab.setAttribute('aria-current', 'page');
      else planTab.removeAttribute('aria-current');
    }
    if (isPlan) {
      paintPlan();
    } else {
      const match = data.processes.find((p) => p.id === hash) ?? data.processes[1] ?? data.processes[0];
      openProcess(match, false);
    }
    const row = document.querySelector<HTMLElement>('[data-art-switch-row]');
    const currentTab = row?.querySelector<HTMLElement>('[aria-current]');
    if (row && currentTab) row.scrollLeft = currentTab.offsetLeft - 60;
  };

  stepsTab?.addEventListener('click', (event) => {
    if (!stepsRoom.hidden) return;
    event.preventDefault();
    history.pushState(null, '', location.pathname);
    syncRoom();
    scrollTo({ top: 0, behavior: 'instant' });
  });
  planTab?.addEventListener('click', (event) => {
    if (!planRoom.hidden) return;
    event.preventDefault();
    history.pushState(null, '', `${location.pathname}#plan`);
    syncRoom();
    scrollTo({ top: 0, behavior: 'instant' });
  });

  addEventListener('hashchange', syncRoom);
  addEventListener('popstate', syncRoom);
  paintPlan();
  syncRoom();
}
