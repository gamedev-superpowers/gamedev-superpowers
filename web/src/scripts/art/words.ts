// Words room: interactive glossary cloud with instant search and anchor support.
import { make } from './canvas';

interface WordItem {
  anchor: string;
  term: string;
  text: string;
  game: string;
  picture: string;
  lessonName: string;
  lessonHref: string;
}

export function mountWords(root: HTMLElement) {
  const items = JSON.parse(root.querySelector('[data-art-words-data]')!.textContent!) as WordItem[];
  const queryInput = root.querySelector<HTMLInputElement>('[data-d-q]')!;
  const termEl = root.querySelector<HTMLElement>('[data-d-term]')!;
  const textEl = root.querySelector<HTMLElement>('[data-d-text]')!;
  const gameEl = root.querySelector<HTMLElement>('[data-d-game]')!;
  const pictureEl = root.querySelector<HTMLImageElement>('[data-d-picture]')!;
  const lessonEl = root.querySelector<HTMLAnchorElement>('[data-d-lesson]')!;
  const cloudEl = root.querySelector<HTMLElement>('[data-d-cloud]')!;

  const tell = (word: WordItem, btn: HTMLButtonElement) => {
    entries.forEach(([, other]) => other.removeAttribute('aria-current'));
    btn.setAttribute('aria-current', 'true');
    termEl.textContent = word.term;
    textEl.textContent = word.text;
    gameEl.textContent = word.game;
    pictureEl.src = word.picture;
    lessonEl.textContent = word.lessonName;
    lessonEl.href = word.lessonHref;
  };

  const entries = items.map((word) => {
    const btn = make('button', { type: 'button', textContent: word.term });
    btn.id = word.anchor;
    const activate = () => tell(word, btn);
    btn.addEventListener('click', () => {
      activate();
      history.replaceState(null, '', `#${word.anchor}`);
    });
    btn.addEventListener('pointerenter', activate);
    btn.addEventListener('focus', activate);
    cloudEl.append(btn, ' ');
    return [word, btn, `${word.term} ${word.text} ${word.game}`.toLowerCase()] as const;
  });

  queryInput.addEventListener('input', () => {
    const q = queryInput.value.trim().toLowerCase();
    let bestRank = 9;
    let bestMatch: readonly [WordItem, HTMLButtonElement] | undefined;
    for (const [word, btn, hay] of entries) {
      btn.hidden = !hay.includes(q);
      const lower = word.term.toLowerCase();
      const rank = btn.hidden ? 9 : lower.startsWith(q) ? 0 : lower.includes(q) ? 1 : 2;
      if (rank < bestRank) {
        bestRank = rank;
        bestMatch = [word, btn];
      }
    }
    if (q && bestMatch) tell(bestMatch[0], bestMatch[1]);
  });

  const openFromHash = () => {
    const hash = location.hash.slice(1);
    const found = (hash && entries.find(([w]) => w.anchor === hash)) || entries.find(([w]) => w.anchor === 'notan') || entries[0];
    if (found) tell(found[0], found[1]);
  };

  addEventListener('hashchange', openFromHash);
  openFromHash();
}
