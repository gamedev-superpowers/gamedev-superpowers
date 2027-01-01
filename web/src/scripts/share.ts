import { words } from './words';

const GAP = 10;
const SHEET = '(width < 40rem)';
const COPIED_MS = 1600;

/** Puts the card under its button, over it or beside it, where there is room. On a phone the styles put it at the bottom. */
export function mountShare(card: HTMLElement) {
  const button = card.previousElementSibling as HTMLElement;
  const copy = card.querySelector<HTMLButtonElement>('[data-share-copy]')!;
  const more = card.querySelector<HTMLButtonElement>('[data-share-more]')!;
  const field = card.querySelector('input')!;
  const { share: url, title, line: text } = card.dataset as Record<string, string>;
  const label = copy.textContent;
  let timer = 0;

  const place = () => {
    if (matchMedia(SHEET).matches) return card.removeAttribute('style');
    const { top, bottom, right } = button.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = card;
    const above = top - height - GAP;
    const lowest = innerHeight - height - GAP;
    const below = bottom + GAP <= lowest;
    const beside = !below && above < GAP;
    card.style.left = `${Math.max(GAP, Math.min(innerWidth - width - GAP, beside ? right + GAP : right - width))}px`;
    card.style.top = `${below ? bottom + GAP : beside ? Math.max(GAP, lowest) : above}px`;
  };

  card.addEventListener('toggle', (event) => {
    const open = (event as ToggleEvent).newState === 'open';
    if (!open) {
      removeEventListener('scroll', place);
      removeEventListener('resize', place);
      return;
    }
    place();
    card.focus({ preventScroll: true });
    addEventListener('scroll', place, { passive: true });
    addEventListener('resize', place);
  });
  card.querySelector('ul')!.addEventListener('click', ({ target }) => {
    if ((target as Element).closest('a')) card.hidePopover();
  });
  field.addEventListener('focus', () => field.select());
  copy.addEventListener('click', async () => {
    copy.textContent = await navigator.clipboard.writeText(url).then(() => words.site.copied, () => words.site.copyFailed);
    clearTimeout(timer);
    timer = window.setTimeout(() => (copy.textContent = label), COPIED_MS);
  });
  more.hidden = !('share' in navigator) || !matchMedia('(pointer: coarse)').matches;
  more.addEventListener('click', () => void navigator.share({ title, text, url }).catch(() => undefined));
}
