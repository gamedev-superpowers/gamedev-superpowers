import { mountLessonMap } from './lesson-map';
import { doneSet, followPath, onProgress, paintProgress, type StudyPath } from './progress';

export function mountPathPage(root: HTMLElement) {
  const path = JSON.parse(root.querySelector('[data-path-data]')!.textContent!) as Omit<StudyPath, 'following'>;
  const start = root.querySelector<HTMLAnchorElement>('[data-path-start]')!;
  const rows = root.querySelector<HTMLElement>('[data-path-rows]')!;
  const linkTo = (slug: string) => rows.querySelector<HTMLAnchorElement>(`[data-lesson-slug="${slug}"] a`)!;

  const paint = () => {
    paintProgress(root);
    const done = doneSet();
    const next = path.lessons.find(({ slug }) => !done.has(slug));
    const started = path.lessons.some(({ slug }) => done.has(slug));
    start.href = linkTo((next ?? path.lessons[0]).slug).href;
    start.firstElementChild!.textContent = !next ? 'Go through it again' : started ? 'Continue the path' : 'Start the path';
  };

  root.addEventListener('click', ({ target }) => {
    if ((target as Element).closest('[data-course-link], [data-path-start]')) followPath(path);
  });
  onProgress(paint);
  paint();
  mountLessonMap(root.querySelector('[data-lesson-map]')!, [rows]);
}
