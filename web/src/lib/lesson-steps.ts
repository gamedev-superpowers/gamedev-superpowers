import {
  findDemoScripts,
  lessonSection,
  relatedLessons,
  type Lesson,
} from './handbook';
import { isPhrase, loadDeepDive, renderCodeBlock, renderInline, renderMarkdown, splitIntoBullets, stripMarks } from './markdown';
import { casesIn, lessonIn, lessonsIn, questionOf, words } from './translations';

export type Act = 'learn' | 'try' | 'deeper' | 'check' | 'done';

export type StepKind = 'idea' | 'try' | 'html' | 'use' | 'why' | 'variants' | 'shipped' | 'recall' | 'check' | 'finish';

export interface LessonStep {
  id: string;
  title: string;
  act: Act;
  kind: StepKind;
  html?: string;
}

export interface RecallCard {
  /** The sentence, with a [data-gap] button in place of every key term. */
  html: string;
  terms: string[];
}

export interface Recall {
  cards: RecallCard[];
  tiles: string[];
}

export const ACTS: Act[] = ['learn', 'try', 'deeper', 'check', 'done'];

export const GEOMETRY_MARKER = '<!--shadow-geometry-->';

// Lesson-authored headings must not reuse the ids of the page's own steps and sections.
const RESERVED_IDS = new Set([
  'idea', 'simulation', 'science', 'variants', 'shipped-games', 'timeline',
  'recall', 'check', 'prove', 'sources', 'related', 'finish',
]);
const safeId = (id: string) => (RESERVED_IDS.has(id) ? `notes-${id}` : id);
const safeIds = (html: string) => html.replace(/\sid="([^"]+)"/g, (_match, id: string) => ` id="${safeId(id)}"`);
const slugify = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const PAGE_SECTIONS = new Set([
  'When to use it', 'Implementation example', 'Common mistakes', 'Common myths', 'Why it matters today', 'Timeline',
]);

/** A myth is written as “the claim” followed by the answer. */
function parseMyth(text: string) {
  const [, claim, answer] = text.match(/^[“「]([^”」]+)[”」]\s*(.+)$/s) ?? [];
  return claim ? { claim, answer } : undefined;
}

const contents = new WeakMap<Lesson, ReturnType<typeof readContent>>();

/** The steps of a lesson and what they say. A lesson is asked for once per step and on two pages, so the answer is kept. */
export function lessonContent(lesson: Lesson) {
  const content = contents.get(lesson) ?? readContent(lesson);
  contents.set(lesson, content);
  return content;
}

function readContent(lesson: Lesson) {
  const t = words(lesson.language).page.lesson;
  const render = (body: string) => renderMarkdown(body, (code, lang, plain) => renderCodeBlock(code, lang, plain, t)).html;
  const deepDive = loadDeepDive(
    lesson.slug,
    (code, lang, plain) =>
      lesson.slug === 'shadow-maps' && lang === 'text' && code.includes('C0') ? GEOMETRY_MARKER : renderCodeBlock(code, lang, plain, t),
    lesson.language,
  );
  const chunks = deepDive ? safeIds(deepDive.html).split(/(?=<h2[\s>])/) : [];

  const implementation = lessonSection(lesson, 'Implementation example');
  const hasCode = implementation.includes('```');
  // An example without code walks through the demo or its numbers, so it belongs beside the demo.
  const guide = implementation && !hasCode && !deepDive ? safeIds(render(implementation)) : '';
  const mistakeText = lessonSection(lesson, 'Common mistakes');
  // A translation puts each mistake on a line of its own.
  const mistakes = lesson.language ? mistakeText.split('\n').filter(Boolean) : splitIntoBullets(mistakeText);
  const myth = parseMyth(lessonSection(lesson, 'Common myths'));
  const whenToUse = lessonSection(lesson, 'When to use it');
  const whyToday = lessonSection(lesson, 'Why it matters today');
  const timeline = lessonSection(lesson, 'Timeline')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [year, ...rest] = line.split('|');
      return { year, text: rest.join('|') };
    });
  const studies = casesIn(lesson.language ?? 'en', lesson.slug);

  const deepSteps = chunks.map((chunk): LessonStep => {
    const id = chunk.match(/<h2[^>]*\bid="([^"]+)"/)?.[1] ?? '';
    const heading = deepDive!.headings.find((item) => item.level === 2 && safeId(item.id) === id);
    return {
      id,
      title: heading ? stripMarks(heading.text) : id,
      act: 'deeper',
      kind: 'html',
      html: chunk.replace(/(<h2[^>]*?)\s+id="[^"]*"/, '$1'),
    };
  });

  const shortSteps: (LessonStep | false | '' | undefined)[] = [
    hasCode && {
      id: 'implementation',
      title: t.implementation,
      act: 'deeper',
      kind: 'html',
      html: `<h2>${t.implementation}</h2>${safeIds(render(implementation))}`,
    },
    ...lesson.sections
      .filter(([title]) => !PAGE_SECTIONS.has(title))
      .map(([title, body, shown = title]): LessonStep => ({
        id: safeId(slugify(title)),
        title: shown,
        act: 'deeper',
        kind: 'html',
        html: `<h2>${renderInline(shown)}</h2>${safeIds(render(body))}`,
      })),
    (whenToUse || whyToday || mistakes.length > 0 || myth) && {
      id: 'when-to-use-it',
      title: mistakes.length > 0 ? t.useWell : t.matters,
      act: 'deeper',
      kind: 'use',
    },
  ];

  const steps = [
    { id: 'idea', title: t.idea, act: 'learn', kind: 'idea' },
    findDemoScripts(lesson.slug) && { id: 'simulation', title: t.try, act: 'try', kind: 'try' },
    lesson.brain && { id: 'science', title: t.science, act: 'deeper', kind: 'why' },
    ...(deepDive ? deepSteps : shortSteps),
    lesson.family && { id: 'variants', title: t.variants, act: 'deeper', kind: 'variants' },
    (studies.length > 0 || timeline.length > 0) && {
      id: studies.length ? 'shipped-games' : 'timeline',
      title: studies.length ? t.shipped : t.timeline,
      act: 'deeper',
      kind: 'shipped',
    },
    { id: 'recall', title: t.recall, act: 'check', kind: 'recall' },
    questionOf(lesson) && { id: 'prove', title: t.question, act: 'check', kind: 'check' },
    { id: 'finish', title: t.done, act: 'done', kind: 'finish' },
  ].filter((step): step is LessonStep => Boolean(step));

  return { steps, isDeep: Boolean(deepDive), guide, mistakes, myth, whenToUse, whyToday, timeline, studies };
}

const TERM = /==([^=\n]+?)==/g;
const FEWEST_TILES = 4;
const marksOf = (lesson: Lesson) => [...lesson.text.matchAll(TERM)].map(([, term]) => stripMarks(term));
// A whole phrase is too much to put back into a sentence, so only terms become gaps, unless a lesson has none.
const termsOf = (lesson: Lesson) => {
  const marks = marksOf(lesson), terms = marks.filter((mark) => !isPhrase(mark));
  return terms.length ? terms : marks;
};
/** Words of a term, or its letters where words have no spaces between them. */
const wordCount = (text: string) => (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text) ? text.length : text.split(/\s+/).length);

/** Turns the sentences that carry ==key terms== into gaps, with tiles to fill them and a few wrong ones. */
export function lessonRecall(lesson: Lesson): Recall {
  const sentences: string[] = [], gaps = new Set(termsOf(lesson));
  let open = '';
  for (const { segment } of new Intl.Segmenter(lesson.language, { granularity: 'sentence' }).segment(lesson.text)) {
    open += segment;
    // The segmenter can stop inside a marked term; keep reading until every mark is closed.
    if ((open.match(/==/g)?.length ?? 0) % 2) continue;
    const sentence = open.replace(TERM, (mark, term: string) => (gaps.has(stripMarks(term)) ? mark : term));
    if (sentence.includes('==')) sentences.push(sentence.trim());
    open = '';
  }

  const { gap } = words(lesson.language).page.recall;
  const cards = sentences.map((sentence): RecallCard => {
    const terms: string[] = [];
    const held = sentence.replace(TERM, (_match, term: string) => `\u0001${terms.push(stripMarks(term)) - 1}\u0001`);
    const html = renderInline(held).replace(
      /\u0001(\d+)\u0001/g,
      (_match, index: string) => `<button type="button" class="gap" data-gap="${index}" aria-label="${gap}"></button>`,
    );
    return { html, terms };
  });

  const right = [...new Set(cards.flatMap(({ terms }) => terms))];
  const text = stripMarks(lesson.text).toLowerCase();
  const sizes = right.map(wordCount);
  const wanted = Math.max(2, FEWEST_TILES - right.length);
  const known = lessonsIn(lesson.language ?? 'en').filter(({ slug }) => slug !== lesson.slug);
  const related = relatedLessons(lesson).flatMap(({ slug }) => lessonIn(lesson.language ?? 'en', slug) ?? []);
  const sameChapter = known.filter((item) => item.category_id === lesson.category_id);
  // A language with few lessons has few neighbours, so there every other lesson counts.
  const nearby = [...related, ...sameChapter, ...(lesson.language ? known : [])];
  const wrong = [...new Set(nearby.flatMap(termsOf))]
    .filter((term) => !text.includes(term.toLowerCase()) && !/\d/.test(term))
    .sort((a, b) => Number(!sizes.includes(wordCount(a))) - Number(!sizes.includes(wordCount(b))))
    .slice(0, wanted);
  return { cards, tiles: [...right, ...wrong].sort((a, b) => a.localeCompare(b, lesson.language)) };
}
