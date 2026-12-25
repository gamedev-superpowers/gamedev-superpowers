import { fill, words } from '../words';
import { GUESSES, misses, points, type Run } from './rules';

/** The result as text: the first secret, which everybody sees, then one square per clue. It does not name the game. */
export function shareText(day: number, run: Run, secret: string, link: string) {
  const missed = misses(run);
  const hints = run.hints?.length ?? 0;
  const { share, hints: named } = words.daily;
  const help = hints ? fill(named[hints > 1 ? 1 : 0], { count: hints }) : share.noHints;
  const squares = '🟥'.repeat(missed) + (run.won ? '🟩' + '⬜'.repeat(GUESSES - missed - 1) : '');
  return [
    `GameDev Daily #${day}`,
    fill(share.quote, { secret }),
    share.ask,
    '',
    `${squares} ${run.won ? fill(share.won, { count: missed + 1, all: GUESSES }) : share.lost}`,
    ...(run.won ? [fill(share.score, { points: points(run), help })] : []),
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
