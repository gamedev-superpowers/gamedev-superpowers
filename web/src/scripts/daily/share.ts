import { words } from '../words';
import { GUESSES, misses, points, type Run } from './rules';

/** Three lines: the day, the row of colored squares with points, and the link back to this day. */
export function shareText(day: number, run: Run, link: string) {
  const missed = misses(run);
  const squares = '🟥'.repeat(missed) + (run.won ? '🟩' + '⬜'.repeat(GUESSES - missed - 1) : '');
  return [
    `GameDev Daily #${day}`,
    `${squares}  ${points(run)} ${words.daily.points}`,
    link,
  ].join('\n');
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
