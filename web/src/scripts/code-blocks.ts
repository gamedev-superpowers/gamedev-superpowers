import { words } from './words';

const COPY_FEEDBACK_MS = 1800;

/** The copy buttons, and the switch between code and plain language. */
export function mountCodeBlocks(root: ParentNode) {
  root.querySelectorAll<HTMLButtonElement>('[data-copy-code]').forEach((button) => {
    button.addEventListener('click', async () => {
      const code = button.closest('.code-block')?.querySelector('pre')?.textContent ?? '';
      try {
        await navigator.clipboard.writeText(code);
        button.textContent = words.site.copied;
      } catch {
        button.textContent = words.site.copyFailed;
      }
      window.setTimeout(() => (button.textContent = words.site.copy), COPY_FEEDBACK_MS);
    });
  });

  // One choice for every block on the site. Base.astro restores it before the page is drawn.
  const page = document.documentElement;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-code-view]')];
  const press = () =>
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.codeView === page.dataset.codeMode)));
  press();
  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      const before = button.getBoundingClientRect().top;
      page.dataset.codeMode = button.dataset.codeView;
      press();
      // The blocks above change their height too. Keep this one where it was.
      window.scrollBy(0, button.getBoundingClientRect().top - before);
      try {
        localStorage.setItem('gfg.codeMode', button.dataset.codeView!);
      } catch {
        // Storage can be blocked. The choice then lasts for this page.
      }
    }),
  );
}
