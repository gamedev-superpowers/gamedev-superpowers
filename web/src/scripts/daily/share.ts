import { FACT_ORDER, type Game, GUESSES, HINT_IDS, points, type Run, verdict } from './rules';

const SQUARES = { same: '🟩', near: '🟨', other: '⬛' };
const SKIPPED = '⬜'.repeat(FACT_ORDER.length);

/** The result as text: the score, then one row of squares per guess. It names no game. */
export function shareText(day: number, run: Run, answer: Game, find: (name: string) => Game, link: string) {
  const hints = HINT_IDS.filter((id) => run[id]).length;
  const help = hints ? `with ${hints} ${hints > 1 ? 'hints' : 'hint'}` : 'no hints';
  return [
    `GameDev Daily #${day}: ${points(run)} points`,
    `${run.won ? run.guesses.length : 'X'}/${GUESSES}, ${help}`,
    ...run.guesses.map((name) => (name ? FACT_ORDER.map((fact) => SQUARES[verdict(find(name), answer, fact)]).join('') : SKIPPED)),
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
