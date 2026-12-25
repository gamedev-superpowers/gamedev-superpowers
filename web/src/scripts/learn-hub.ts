import type { LearnPayload } from '../lib/learn';
import { last, lessonMemory, onProgress, paintProgress, resetAllProgress, snapshot, studyPath } from './progress';
import { fill, isTranslated, words } from './words';
import { mountStageBanner } from './scenes/stage-banner';

export async function mountLearnHub(root: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  root.querySelectorAll<HTMLCanvasElement>('[data-world-canvas]').forEach(mountStageBanner);

  let catalog: LearnPayload | undefined;

  const paint = async () => {
    paintProgress(root);
    const { done, review, xp } = snapshot();
    const card = find('[data-resume-card]');
    const lastSlug = last();
    const started = done.size > 0 || review.size > 0 || xp > 0;
    find('[data-learn-stats]').hidden = !started;
    find('[data-review-link]').hidden = review.size === 0;
    card.hidden = true;
    if (!lastSlug && !started) return;

    catalog ??= (await (await fetch(root.dataset.catalog!)).json()) as LearnPayload;
    const path = isTranslated ? undefined : studyPath();
    const route = path?.following ? path.lessons.map(({ slug }) => slug) : catalog.lessons.map(({ slug }) => slug);
    const from = route.indexOf(lastSlug ?? '') + 1;
    // The lesson left open comes first, then the next one not done yet on the same route.
    const target =
      lastSlug && !done.has(lastSlug) ? lastSlug : [...route.slice(from), ...route.slice(0, from)].find((slug) => !done.has(slug));
    const lesson = catalog.lessons.find(({ slug }) => slug === target);
    if (!lesson) return;

    const { step } = lessonMemory(lesson.slug);
    const at = path?.following ? route.indexOf(lesson.slug) : -1;
    find('[data-resume-name]').textContent = lesson.name;
    find('[data-resume-place]').textContent = [
      at >= 0 ? fill(words.resume.pathPlace, { path: path!.name, at: at + 1, all: route.length }) : lesson.chapter,
      step ? fill(words.resume.step, { at: step.at, all: step.of }) : fill(words.resume.minutes, { count: lesson.minutes }),
    ].join(' · ');
    find<HTMLAnchorElement>('[data-resume-link]').href = `${catalog.lessonBaseUrl}${lesson.slug}/${step ? `#${step.id}` : ''}`;
    card.hidden = false;
  };

  find('[data-reset-progress]').addEventListener('click', () => {
    if (confirm(words.resume.clear)) resetAllProgress();
  });
  onProgress(() => void paint().catch(console.error));
  await paint();
}
