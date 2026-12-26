const INTERVAL = 3800;
const STEP = 7;

export function mountSkillRack(root: HTMLElement) {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-skill]')];
  const examples = [...root.querySelectorAll<HTMLElement>('[data-example]')];
  let active = buttons.findIndex((button) => 'active' in button.dataset);
  let timer = 0;

  const splitWords = (example: HTMLElement) => {
    const line = example.querySelector<HTMLElement>('.symptom');
    if (!line || line.firstElementChild) return;
    const words = (line.textContent ?? '').split(' ');
    line.replaceChildren(
      ...words.map((word, index) => {
        const span = document.createElement('span');
        span.dataset.i = String(Math.min(index, 63));
        span.textContent = `${word} `;
        return span;
      }),
    );
  };

  const show = (index: number) => {
    active = index;
    splitWords(examples[index]);
    buttons.forEach((button, position) => {
      button.toggleAttribute('data-active', position === index);
      button.setAttribute('aria-pressed', String(position === index));
    });
    examples.forEach((example, position) => {
      example.toggleAttribute('data-active', position === index);
      example.toggleAttribute('data-shown', position === index);
    });
  };

  buttons.forEach((button, index) => {
    for (const type of ['pointerenter', 'focus', 'click']) {
      button.addEventListener(type, () => {
        if (index !== active) show(index);
      });
    }
  });
  root.dataset.live = '';
  const advance = () => {
    if (!root.matches(':hover, :focus-within')) show((active + STEP) % buttons.length);
  };
  new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    if (entry.isIntersecting) timer = window.setInterval(advance, INTERVAL);
  }).observe(root);
}
