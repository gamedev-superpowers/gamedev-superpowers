import { words } from './words';

const COPY_FEEDBACK_MS = 1800;

export function mountCopyButtons(root: ParentNode) {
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
}
