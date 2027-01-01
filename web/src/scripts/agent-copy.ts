import { words } from './words';

const FEEDBACK_MS = 3200;
const briefCache = new Map<string, Promise<string>>();

function fetchBrief(agentUrl: string): Promise<string> {
  let pending = briefCache.get(agentUrl);
  if (!pending) {
    pending = fetch(agentUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch ${agentUrl}: ${res.status}`);
        return res.text();
      })
      .then((html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const text = doc.querySelector<HTMLElement>('[data-brief-text]')?.textContent?.trim();
        if (!text) throw new Error('Agent brief text not found');
        return text;
      });
    briefCache.set(agentUrl, pending);
  }
  return pending;
}

/** A button copies the brief of its lesson, with the values that the visitor set in the demo. */
export function mountAgentCopy(root: ParentNode) {
  root.querySelectorAll<HTMLButtonElement>('[data-agent-copy]').forEach((button) => {
    const status = button.parentElement!.querySelector<HTMLElement>('[role="status"]');
    const name = button.querySelector('span') ?? button;
    const label = name.textContent;
    let timer = 0;

    button.addEventListener('click', async () => {
      const agentUrl = button.dataset.agentCopy!;
      const tuned = window.Demo?.tunedText?.(button.dataset.slug!);
      clearTimeout(timer);
      const payloadPromise = fetchBrief(agentUrl).then((brief) => [brief, tuned].filter(Boolean).join('\n'));
      try {
        if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
          await navigator.clipboard.write([
            new ClipboardItem({ 'text/plain': payloadPromise.then((text) => new Blob([text], { type: 'text/plain' })) }),
          ]);
        } else {
          await navigator.clipboard.writeText(await payloadPromise);
        }
        name.textContent = words.agent.copied;
        if (status) status.textContent = tuned ? words.agent.tuned : words.agent.copied;
      } catch {
        briefCache.delete(agentUrl);
        name.textContent = words.agent.failed;
      }
      timer = window.setTimeout(() => {
        name.textContent = label;
        if (status) status.textContent = '';
      }, FEEDBACK_MS);
    });
  });
}
