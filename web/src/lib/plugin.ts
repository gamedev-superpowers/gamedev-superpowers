// The plugin: how each agent installs it, and its own index for the search on its page.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PluginIndex } from '../scripts/plugin-search';
import { posterUrl, stillUrl } from './handbook';
import { repository, repositoryUrl } from './site';

/** Commands for a terminal. The agent without a name stands for all others. */
export const installs: { name?: string; command: string }[] = [
  { name: 'Claude Code', command: `claude plugin install gamedev-superpowers --marketplace ${repository}` },
  { name: 'Codex', command: `codex plugin marketplace add ${repository}\ncodex plugin add gamedev-superpowers@gamedev-superpowers` },
  { name: 'Gemini CLI', command: `gemini extensions install ${repositoryUrl}` },
  { name: 'Antigravity', command: `agy plugin install ${repositoryUrl}` },
  { command: `npx skills add ${repository}` },
];

const index = JSON.parse(readFileSync(resolve('src/generated/plugin.json'), 'utf8')) as PluginIndex;

export const pluginIndex: PluginIndex = {
  ...index,
  lessons: index.lessons.map((lesson) => ({ ...lesson, picture: stillUrl(lesson.slug) ?? posterUrl(lesson.slug) })),
};

/** What people ask in the examples. The search reads English, so the page shows these words in every language. */
export const QUESTIONS = ['the jump feels floaty', 'bullets go through walls', 'combat has no impact', 'my water looks fake', 'I got shot behind cover', 'my level is boring'];
