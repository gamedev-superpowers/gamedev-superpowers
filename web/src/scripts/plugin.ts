import { brief, causesOf, createSearch, type Found, type PluginIndex } from './plugin-search';
import { mountStorm } from './storm';
import { lessonHref, words } from './words';

const COPIED_FOR = 6000;
const LETTER = 18;
const TYPING_REST = 160;

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The command of each agent, and the button that copies it and calls the lightning. */
export function mountGet(section: HTMLElement) {
  const tabs = [...section.querySelectorAll<HTMLButtonElement>('[role=tab]')];
  const panel = section.querySelector<HTMLElement>('[role=tabpanel]')!;
  const command = panel.querySelector('code')!;
  const button = section.querySelector<HTMLButtonElement>('button[data-super]')!;
  const label = button.querySelector('span')!;
  const status = section.querySelector<HTMLElement>('[role=status]')!;
  const before = [label.textContent, status.textContent];
  const storm = still ? undefined : mountStorm(section.querySelector('canvas')!, section.querySelector('.plug-robot img')!);
  let timer = 0;

  const say = (name: string | null, text: string | null, done = false) => {
    label.textContent = name;
    status.textContent = text;
    status.toggleAttribute('data-done', done);
  };
  const reset = () => {
    clearTimeout(timer);
    say(before[0], before[1]);
  };
  const choose = (index: number) => {
    tabs.forEach((tab, other) => {
      tab.setAttribute('aria-selected', String(other === index));
      tab.tabIndex = other === index ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tabs[index].id);
    command.textContent = tabs[index].dataset.command!;
    reset();
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => choose(index));
    tab.addEventListener('keydown', ({ key }) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
      if (!step) return;
      const next = (index + step + tabs.length) % tabs.length;
      choose(next);
      tabs[next].focus();
    });
  });
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    button.style.minWidth = `${button.offsetWidth}px`;
    try {
      await navigator.clipboard.writeText(command.textContent!);
      say(words.site.copied, words.plugin.pasteNow, true);
      storm?.();
    } catch {
      // Without the clipboard the command is at least selected.
      getSelection()?.selectAllChildren(command);
      say(words.site.copyFailed, before[1]);
    }
    timer = window.setTimeout(reset, COPIED_FOR);
  });
}

/** The search of the plugin. The page comes with the first answer, so the index loads only for somebody who asks. */
export function mountTry(section: HTMLElement) {
  const input = section.querySelector('input')!;
  const examples = [...section.querySelectorAll<HTMLButtonElement>('[data-question]')];
  const note = section.querySelector<HTMLElement>('.plug-note')!;
  const answer = section.querySelector<HTMLElement>('.plug-answer')!;
  const part = <T extends HTMLElement>(selector: string) => answer.querySelector<T>(selector)!;
  let found: Found[] = [];
  let names: Record<string, [name: string, tagline: string]> = {};
  let asked = input.value.trim().toLowerCase();
  let typing = 0;
  let rest = 0;

  const json = async <T>(address: string) => {
    const response = await fetch(address);
    if (!response.ok) throw new Error(`${address}: ${response.status}`);
    return (await response.json()) as T;
  };
  let loading: Promise<ReturnType<typeof createSearch>> | undefined;
  const load = () =>
    (loading ??= Promise.all([json<PluginIndex>(section.dataset.index!), section.dataset.names ? json<typeof names>(section.dataset.names) : {}])
      .then(([index, own]) => {
        names = own;
        return createSearch(index);
      })
      .catch((error) => {
        loading = undefined;
        throw error;
      }));

  const nameOf = ({ lesson }: Found) => names[lesson.slug]?.[0] ?? lesson.name;
  const write = (text: string) => {
    note.textContent = text;
    note.hidden = !text;
  };

  function show(at = 0) {
    answer.hidden = found.length === 0;
    if (found.length === 0) return write(asked ? words.plugin.missing : words.plugin.empty);
    write(found[0].share < 0.5 ? words.plugin.unsure : '');

    const { lesson } = found[at];
    const tagline = names[lesson.slug]?.[1] ?? lesson.tagline.replaceAll('==', '');
    const causes = causesOf(lesson);
    const picture = part('.plug-picture');
    const image = picture.querySelector('img')!;
    image.hidden = !lesson.picture;
    if (lesson.picture) image.src = lesson.picture;
    picture.querySelector('span')!.textContent = lesson.picture ? '' : tagline;
    answer.querySelectorAll<HTMLAnchorElement>('[data-open]').forEach((link) => (link.href = lessonHref(lesson.slug, section.dataset.lessons!)));
    part('h3').textContent = nameOf(found[at]);
    part('[data-tagline]').textContent = lesson.picture ? tagline : '';
    part('.plug-also').replaceChildren(
      part('.plug-also > span'),
      ...found.flatMap((other, index) => {
        if (index === at || index > 3) return [];
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.slug = other.lesson.slug;
        button.textContent = nameOf(other);
        return [button];
      }),
    );
    part('.plug-also').hidden = found.length < 2;
    part('[data-head]').textContent = lesson.levers.length ? words.plugin.levers : words.plugin.tells;
    part('[data-head]').hidden = causes.length === 0;
    part('ul').replaceChildren(
      ...causes.map(({ name, text }, index) => {
        const item = document.createElement('li');
        const line = document.createElement('span');
        if (name) {
          const bold = document.createElement('b');
          bold.textContent = name;
          line.append(bold, ' ');
        }
        line.append(text);
        item.dataset.i = String(index);
        item.append(line);
        return item;
      }),
    );
    part('[data-avoid]').textContent = brief(lesson.avoid);
    part('[data-check]').textContent = lesson.check;
    delete answer.dataset.fresh;
    void answer.offsetWidth;
    answer.dataset.fresh = '';
  }

  async function ask() {
    const question = input.value.trim().toLowerCase();
    examples.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.question!.toLowerCase() === question)));
    if (question === asked) return;
    asked = question;
    try {
      const search = await load();
      if (question !== asked) return;
      found = question ? search(question) : [];
      show();
    } catch {
      asked = '';
      write(words.plugin.failed);
    }
  }

  input.addEventListener('focus', () => void load().catch(() => {}), { once: true });
  input.addEventListener('input', () => {
    clearInterval(typing);
    clearTimeout(rest);
    rest = window.setTimeout(ask, TYPING_REST);
  });
  examples.forEach((button) => {
    button.addEventListener('pointerenter', () => void load().catch(() => {}), { once: true });
    button.addEventListener('click', () => {
      const question = button.dataset.question!;
      clearInterval(typing);
      clearTimeout(rest);
      examples.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      if (still) {
        input.value = question;
        return void ask();
      }
      let length = 0;
      input.value = '';
      typing = window.setInterval(() => {
        input.value = question.slice(0, ++length);
        if (length < question.length) return;
        clearInterval(typing);
        void ask();
      }, LETTER);
    });
  });
  answer.addEventListener('click', async ({ target }) => {
    const slug = (target as HTMLElement).closest<HTMLElement>('[data-slug]')?.dataset.slug;
    if (!slug) return;
    try {
      // The first answer came with the page, so its list is not known yet.
      const search = await load();
      if (!found.length) found = search(asked);
      show(found.findIndex(({ lesson }) => lesson.slug === slug));
    } catch {
      write(words.plugin.failed);
    }
  });
}
