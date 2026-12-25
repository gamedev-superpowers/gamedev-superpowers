// Words of any language. Chinese and Japanese put no spaces between them, so there the browser finds the words
// in the question, and an entry has a word when it holds its letters anywhere.
const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
/** Particles, which say nothing about what somebody looks for. */
const PARTICLES = /^[\p{Script=Hiragana}的了是在和吗呢]$/u;

const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFKC');
const split = (text: string) => text.split(/[^\p{L}\p{N}ー]+/u).filter(Boolean);

export function queryTerms(query: string) {
  const text = plain(query);
  if (!WIDE.test(text)) return split(text);
  const words = [...new Intl.Segmenter(document.documentElement.lang, { granularity: 'word' }).segment(text)].flatMap(({ segment }) => split(segment));
  const telling = words.filter((word) => !PARTICLES.test(word));
  return telling.length ? telling : words;
}

/** A text made ready to look in: its letters, and its words. */
export const readyText = (text: string) => {
  const letters = plain(text);
  return { letters, words: split(letters) };
};

export const matches = ({ letters, words }: ReturnType<typeof readyText>, term: string) =>
  WIDE.test(term) ? letters.includes(term) : words.some((word) => word.startsWith(term));
