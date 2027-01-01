import { mountComputer, type Computer } from './computer';

interface Demo {
  href: string;
  on: [title: string, text: string];
  off: [title: string, text: string];
}

/** Seconds of the film. Between these two the technique is off while the demos play by themselves. */
const OFF_FROM = 3.4;
const OFF_UNTIL = 6;
const FILM = 8;

/** Four demos on the computer. They play by themselves until somebody presses a button. */
export function mountHero(hero: HTMLElement) {
  const buttons = [...hero.querySelectorAll<HTMLButtonElement>('[data-demo]')];
  const demos = buttons.map((button) => JSON.parse(button.dataset.demo!) as Demo);
  const flip = hero.querySelector<HTMLButtonElement>('[data-flip]')!;
  const open = hero.querySelector<HTMLAnchorElement>('[data-open]')!;
  let computer: Computer | undefined;
  let demo = 0;
  let on = true;
  let auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  function show() {
    const [title, text] = demos[demo][on ? 'on' : 'off'];
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === demo)));
    flip.setAttribute('aria-pressed', String(on));
    flip.querySelector('b')!.textContent = title;
    flip.querySelector('small')!.textContent = text;
    open.href = demos[demo].href;
    computer?.show(demo, on);
  }

  buttons.forEach((button, index) =>
    button.addEventListener('click', () => {
      auto = false;
      demo = index;
      on = true;
      button.style.setProperty('--done', '1');
      show();
    }),
  );
  flip.addEventListener('click', () => {
    auto = false;
    on = !on;
    show();
  });
  hero.addEventListener('pointermove', (event) => computer?.aim(event.clientX / innerWidth));

  let before = 0;
  function onTime(time: number) {
    if (!auto) return;
    const turned = time < before - FILM / 4;
    const nowOn = time < OFF_FROM || time > OFF_UNTIL;
    before = time;
    if (turned) demo = (demo + 1) % demos.length;
    if (turned || nowOn !== on) {
      on = nowOn;
      show();
    }
    buttons[demo].style.setProperty('--done', String(time / FILM));
  }

  mountComputer(hero.querySelector('canvas')!, onTime).then((made) => {
    computer = made;
    show();
  }, console.error);
}
