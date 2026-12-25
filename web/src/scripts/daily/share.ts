import { GUESSES, misses, points, type Run } from './rules';

/** The result as text: the first secret, which everybody sees, then one square per clue. It does not name the game. */
export function shareText(day: number, run: Run, secret: string, link: string) {
  const missed = misses(run);
  const hints = run.hints?.length ?? 0;
  const help = hints ? `${hints} ${hints > 1 ? 'hints' : 'hint'}` : 'no hints';
  const squares = '🟥'.repeat(missed) + (run.won ? '🟩' + '⬜'.repeat(GUESSES - missed - 1) : '');
  return [
    `GameDev Daily #${day}`,
    `“${secret}”`,
    'Can you name the game?',
    '',
    `${squares} ${run.won ? `I got it on clue ${missed + 1} of ${GUESSES}` : 'It beat me'}`,
    ...(run.won ? [`${points(run)} points, ${help}`] : []),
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
