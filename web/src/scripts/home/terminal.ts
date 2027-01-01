const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Plays one complaint after another: it is typed, the lesson opens, the causes are ticked off and the result is checked. */
export function mountTerminal(terminal: HTMLElement) {
  const runs = [...terminal.querySelectorAll<HTMLElement>('[data-run]')];
  const buttons = [...terminal.querySelectorAll<HTMLButtonElement>('[data-example]')];
  const robot = terminal.querySelector<HTMLElement>('[data-robot]')!;
  const asks = runs.map((run) => run.querySelector('[data-ask]')!);
  const words = asks.map((ask) => ask.textContent!);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let turn = 0;
  let visible = false;
  let started = false;

  function show(index: number) {
    runs.forEach((run, other) => run.toggleAttribute('data-active', other === index));
    buttons.forEach((button, other) => button.setAttribute('aria-pressed', String(other === index)));
  }

  const setDone = (index: number, done: number) =>
    buttons.forEach((button, other) => button.style.setProperty('--done', String(other === index ? done : 0)));

  async function play(index: number): Promise<void> {
    const mine = ++turn;
    /** False when another example took over. Off the screen it waits. */
    const pause = async (ms: number) => {
      await wait(ms);
      while (!visible && mine === turn) await wait(200);
      return mine === turn;
    };
    const run = runs[index];
    const ask = asks[index];
    const steps = [...run.querySelectorAll<HTMLElement>('[data-step]')];

    steps.forEach((step) => delete step.dataset.state);
    Object.assign(run.dataset, { playing: '', typing: 'waiting' });
    ask.textContent = '';
    setDone(index, 0);
    show(index);
    if (!(await pause(700))) return;

    run.dataset.typing = '';
    for (const letter of words[index]) {
      ask.textContent += letter;
      if (!(await pause(letter === ' ' ? 90 : 34 + Math.random() * 50))) return;
    }
    if (!(await pause(380))) return;
    delete run.dataset.typing;

    for (const [at, step] of steps.entries()) {
      const last = at === steps.length - 1;
      step.dataset.state = 'busy';
      if (!(await pause(at === 0 ? 650 : last ? 1100 : 440))) return;
      step.dataset.state = 'done';
      setDone(index, (at + 1) / steps.length);
      if (!(await pause(130))) return;
    }
    robot.dataset.hop = '';
    if (!(await pause(4500))) return;
    delete robot.dataset.hop;
    return play((index + 1) % runs.length);
  }

  buttons.forEach((button, index) =>
    button.addEventListener('click', () => {
      delete robot.dataset.hop;
      if (!still) return void play(index);
      show(index);
      setDone(index, 1);
    }),
  );
  if (still) return setDone(0, 1);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible || started) return;
    started = true;
    void play(0);
  }, { threshold: 0.2 }).observe(terminal);
}
