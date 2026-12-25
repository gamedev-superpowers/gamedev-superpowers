import { mountBattle } from './battle';
import { bugOf } from './bugs';
import { mountControls, mountReview, type Stoppable } from './controls';
import { dayDate, dayNumber, formats, type Question, showRounds } from './puzzle';
import { shareControls } from './share';
import { sound } from './sound';
import {
  combo, type Day, finished, gradeOf, HINT_COST, load, MAX_POINTS, type Played, pointsFor, RETRY_POINTS, ROUND_POINTS,
  save, score, squares, stats, tries, WIN,
} from './stats';
import { button, element, labels, lessonLink, marks, squareRow } from './ui';

const shortDate = (day: number) =>
  new Date(dayDate(day) + 'T12:00:00Z').toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(total / 3600)).padStart(2, '0');
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

/** Counts a number up to its new value so a score change reads as a gain. */
function countUp(node: HTMLElement, from: number, to: number, format: (n: number) => string) {
  const start = performance.now();
  const duration = 600;
  const step = (now: number) => {
    const t = Math.min((now - start) / duration, 1);
    node.textContent = format(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(step);
  };
  node.textContent = format(from);
  requestAnimationFrame(step);
}

function requestedDay(today: number) {
  const params = new URLSearchParams(location.search);
  const number = Number(params.get('day'));
  if (Number.isInteger(number) && number >= 1 && number <= today) return number;
  const date = Date.parse(params.get('date') ?? '');
  if (date >= Date.parse(dayDate(1)) && date < Date.parse(dayDate(today + 1))) return dayNumber(date);
  return today;
}

export async function mountDaily(root: HTMLElement) {
  const today = dayNumber();
  const day = requestedDay(today);
  const stage = root.querySelector<HTMLElement>('[data-stage]')!;
  const track = root.querySelector<HTMLOListElement>('[data-track]')!;
  const notice = root.querySelector<HTMLElement>('[data-storage]')!;
  const archive = root.querySelector<HTMLDetailsElement>('[data-archive]')!;
  const chime = sound(root.querySelector<HTMLButtonElement>('[data-sound]')!);
  root.querySelector('[data-number]')!.textContent = '#' + day;
  const bug = bugOf(day);
  root.querySelector('[data-foe]')!.textContent = bug.name;
  root.querySelector('[data-crime]')!.textContent = bug.crime;
  const health = root.querySelector<HTMLProgressElement>('[data-health]')!;
  const healthText = root.querySelector<HTMLElement>('[data-health-text]')!;
  health.max = WIN;
  const battle = mountBattle(root.querySelector<HTMLCanvasElement>('[data-battle]')!, bug, (total) => {
    health.value = Math.max(0, WIN - total);
    healthText.textContent = total < WIN ? `${WIN - total}/${WIN} HP` : total > WIN ? `Fixed · +${total - WIN} bonus` : 'Fixed';
  });
  const url = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href;
  // Past the last planned day the rounds start over, until tools/daily.py plans more.
  const planned = ((day - 1) % Number(root.dataset.count)) + 1;
  const response = await fetch(`${root.dataset.days}${planned}.json`);
  if (!response.ok) throw new Error('Daily questions unavailable');
  const rounds = showRounds(day, (await response.json()) as Question[]);
  const days = load(notice);
  const dayUrl = (n: number) => (n === today ? location.pathname : `${location.pathname}?day=${n}`);

  // Keep an open tab on its current puzzle. Offer the next one when UTC rolls over.
  const nextMidnight = Date.parse(dayDate(today + 1));
  setTimeout(() => {
    const next = element('a', 'daily-link', 'A new day is ready. Play today’s five rounds →');
    next.href = location.pathname;
    track.before(next);
  }, Math.max(0, nextMidnight - Date.now()));

  let practice = false;
  let results: Played[] = days[day]?.rounds ?? [];
  let countdownTimer: number | undefined;
  let activeKeyHandler: ((event: KeyboardEvent) => void) | undefined;

  const clearKeyHandler = () => {
    if (activeKeyHandler) {
      document.removeEventListener('keydown', activeKeyHandler);
      activeKeyHandler = undefined;
    }
  };
  const clearCountdown = () => {
    if (countdownTimer !== undefined) {
      window.clearInterval(countdownTimer);
      countdownTimer = undefined;
    }
  };

  // The saved entry appears on the first answer, so opening an old day does not mark it started.
  const entry = (): Day | null => {
    if (practice) return null;
    return (days[day] ??= { rounds: results, ...(day !== today && { late: true }) });
  };
  const views: Stoppable[] = [];
  const clearScenes = (all = true) => {
    for (let i = views.length - 1; i >= 0; i--) {
      if (!all && views[i].keepOnResult) continue;
      views[i].stop();
      views.splice(i, 1);
    }
  };

  function drawArchive() {
    archive.hidden = today === 1;
    const list = archive.querySelector('[data-days]')!;
    list.replaceChildren(
      ...Array.from({ length: today }, (_, i) => today - i).map((n) => {
        const saved = days[n];
        const item = element('li');
        const link = element('a');
        link.href = dayUrl(n);
        if (n === day) link.setAttribute('aria-current', 'page');
        const status = finished(saved) ? `${score(saved!.rounds)}` : saved?.rounds.length ? `${saved.rounds.length}/5` : 'Play';
        const tag = element('span', 'daily-day-score', status);
        if (finished(saved)) tag.dataset.win = String(score(saved!.rounds) >= WIN);
        link.append(element('span', 'daily-day-number', '#' + n), element('span', '', n === today ? 'Today' : shortDate(n)), tag);
        item.append(link);
        return item;
      }),
    );
  }
  archive.onkeydown = (event) => {
    if (event.key === 'Escape' && archive.open) {
      archive.open = false;
      archive.querySelector('summary')!.focus();
    }
  };
  archive.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !archive.contains(event.relatedTarget)) archive.open = false;
  });

  function drawTrack(activeIndex: number, viewingIndex = activeIndex) {
    track.replaceChildren(
      ...rounds.map((round, i) => {
        const item = element('li');
        const played = results[i];
        const grade = played && gradeOf(played);
        const marker = element('span', 'daily-key', played ? marks[grade!] : String(i + 1));
        marker.setAttribute('aria-hidden', 'true');
        const canOpen = Boolean(played) || (i === results.length && viewingIndex !== i);
        const target = canOpen ? button('', 'daily-track-btn') : element('span', 'daily-track-static');
        target.append(marker, element('span', '', formats[round.kind][0]));
        if (played) {
          item.dataset.grade = String(grade);
          target.append(element('span', 'daily-track-points', String(played.points)));
          target.append(element('span', 'visually-hidden', `${labels[grade!]}, ${played.points} points. Click to review.`));
          if (target instanceof HTMLButtonElement) {
            target.title = `Review round ${i + 1}: ${formats[round.kind][0]}`;
            target.onclick = () => reviewRound(i);
          }
        } else if (i === results.length && target instanceof HTMLButtonElement) {
          target.title = `Return to active round ${i + 1}`;
          target.onclick = () => showRound(results.length);
        }
        if (i === viewingIndex) {
          item.setAttribute('aria-current', 'step');
          if (played) item.dataset.reviewing = '';
        }
        item.append(target);
        return item;
      }),
    );
  }

  function reviewRound(index: number) {
    const played = results[index];
    if (!played) return;
    clearScenes(true);
    clearKeyHandler();
    clearCountdown();
    const round = rounds[index];
    const slots = tries(round);
    const grade = gradeOf(played);
    const allDone = results.length === rounds.length;
    drawTrack(allDone ? -1 : results.length, index);

    const card = element('article', 'daily-round daily-review-card');
    card.dataset.grade = String(grade);

    const top = element('div', 'daily-row daily-step');
    const topLeft = element('div', 'daily-step-left');
    topLeft.append(element('span', '', `Review · ${index + 1}/5 · ${formats[round.kind][1]}`));
    if (round.topic) topLeft.append(element('span', 'daily-topic', round.topic));
    const badge = element('span', 'daily-score', `${played.points}/${ROUND_POINTS} pts`);
    top.append(topLeft, badge);

    const prompt = element('h2', '', round.prompt);
    prompt.tabIndex = -1;
    const body = element('div', 'daily-body');
    const result = element('div', 'daily-result');

    const verdict = element('h3', '');
    const title = played.solved ? (played.hint ? 'With the hint' : labels[played.misses ? 1 : 2]) : played.points ? 'Close' : labels[0];
    verdict.append(squareRow(squares(played, slots)), ' ' + title);
    const gain = element('span', 'daily-gain', '+' + played.points);
    gain.setAttribute('aria-label', `${played.points} points`);
    const head = element('div', 'daily-row');
    head.append(verdict, gain);
    result.append(head, element('p', 'daily-why', round.why));

    const links = element('div', 'daily-actions');
    links.append(lessonLink(root, round));
    const source = element('a', 'daily-link', round.kind === 'quiz' ? 'Lesson source ↗' : 'Source ↗');
    source.href = round.source;
    source.target = '_blank';
    links.append(source);
    const study = element('a', 'daily-link', 'Answer its question →');
    study.href = `${root.dataset.lessonUrl}${round.lesson}/check/`;
    links.append(study);

    const nav = element('div', 'daily-row daily-review-nav');
    const stepBtns = element('div', 'daily-actions');
    if (index > 0) {
      const prev = button('← Prev', 'daily-secondary');
      prev.onclick = () => reviewRound(index - 1);
      stepBtns.append(prev);
    }
    if (index + 1 < results.length) {
      const next = button('Next →', 'daily-secondary');
      next.onclick = () => reviewRound(index + 1);
      stepBtns.append(next);
    }
    const back = button(allDone ? 'Back to results →' : `Resume round ${results.length + 1} →`);
    back.onclick = () => (allDone ? summary() : showRound(results.length));
    nav.append(stepBtns, back);

    result.append(links, nav);
    card.append(top, prompt, body, result);
    stage.replaceChildren(card);
    prompt.focus({ preventScroll: true });

    activeKeyHandler = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) return;
      if (event.key === 'ArrowLeft' && index > 0) {
        event.preventDefault();
        reviewRound(index - 1);
      } else if (event.key === 'ArrowRight' && index + 1 < results.length) {
        event.preventDefault();
        reviewRound(index + 1);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        back.click();
      }
    };
    document.addEventListener('keydown', activeKeyHandler);

    mountReview(body, round, views);
  }

  function showRound(index: number, focus = true) {
    clearScenes();
    clearKeyHandler();
    clearCountdown();
    const round = rounds[index];
    const slots = tries(round);
    drawTrack(index);
    const card = element('article', 'daily-round');
    const top = element('div', 'daily-row daily-step');
    const topLeft = element('div', 'daily-step-left');
    topLeft.append(element('span', '', `${index + 1}/5 · ${formats[round.kind][1]}`));
    if (round.topic) topLeft.append(element('span', 'daily-topic', round.topic));
    const counter = element('span', 'daily-score');
    const setScore = (from = score(results)) => {
      const run = combo(results);
      countUp(counter, from, score(results), (n) => `${n}/${MAX_POINTS}` + (run > 1 ? ` · ${run}× combo` : ''));
      counter.toggleAttribute('data-combo', run > 1);
    };
    setScore();
    top.append(topLeft, counter);
    const prompt = element('h2', '', round.prompt);
    prompt.tabIndex = -1;
    const body = element('div', 'daily-body');
    const hint = element('details', 'daily-tip');
    const help = element('summary', '', `Hint · −${HINT_COST}`);
    hint.append(help);
    if (round.kind === 'quiz') {
      const clue = round.hint ? `${round.hint}. ` : '';
      const lesson = lessonLink(root, round);
      lesson.target = '_blank';
      hint.append(clue, 'Lesson: ', lesson);
    } else {
      hint.append(round.hint);
    }
    const tip = element('div', 'daily-row daily-note');
    const feedback = element(
      'span',
      '',
      slots === 1 ? `One pick · ${ROUND_POINTS} points` : `${ROUND_POINTS} first try · ${RETRY_POINTS} on retry`,
    );
    feedback.setAttribute('role', 'status');
    const pips = element('span', 'daily-pips');

    const keyHintText =
      round.kind === 'look'
        ? 'Keys: A/B pick · H hint'
        : round.kind === 'quiz'
          ? 'Keys: A–C pick · H hint'
          : round.kind === 'bug'
            ? 'Keys: 1–4 pick line · H hint'
            : 'Key: H hint';
    const keyHint = element('span', 'daily-keys-note', keyHintText);
    tip.append(feedback, pips, keyHint, hint);

    card.append(top, prompt, body, tip);
    stage.replaceChildren(card);
    if (focus) {
      prompt.focus({ preventScroll: true });
      if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    const pending = practice ? undefined : days[day]?.pending;
    let misses = pending?.misses ?? 0;
    let hinted = pending?.hint ?? false;
    let autoOpen = false;
    let done = false;
    let nextButton: HTMLButtonElement | undefined;

    const drawPips = () => pips.replaceChildren(squareRow(squares({ misses, solved: false, hint: false, points: 0 }, slots)));
    drawPips();
    const remember = () => {
      const saved = entry();
      if (!saved) return;
      saved.pending = { misses, hint: hinted };
      save(days, notice);
    };
    const markHint = () => {
      hint.dataset.used = '';
      help.textContent = `Hint used · −${HINT_COST}`;
    };
    if (hinted) {
      markHint();
      hint.open = true;
    }
    // Opening the hint yourself costs points; the hint that opens after a miss is free.
    hint.addEventListener('toggle', () => {
      if (!hint.open || autoOpen || misses || hinted) {
        autoOpen = false;
        return;
      }
      hinted = true;
      markHint();
      remember();
    });
    if (misses) {
      feedback.textContent = `One retry left · ${RETRY_POINTS - (hinted ? HINT_COST : 0)} points`;
      autoOpen = !hint.open;
      hint.open = true;
    }

    activeKeyHandler = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) return;
      const k = event.key.toLowerCase();
      if (done) {
        if (event.key === 'Enter' && nextButton) {
          event.preventDefault();
          nextButton.click();
        }
        return;
      }
      if (k === 'h' && hint.isConnected) {
        event.preventDefault();
        hint.open = !hint.open;
        return;
      }
      const choices = [...body.querySelectorAll<HTMLButtonElement>('[data-choice-index]')];
      if (!choices.length) return;
      let idx = -1;
      if (round.kind === 'bug' && ['1', '2', '3', '4'].includes(k)) idx = Number(k) - 1;
      else if (round.kind === 'look' && ['a', 'b', '1', '2'].includes(k)) idx = k === 'a' || k === '1' ? 0 : 1;
      else if (round.kind === 'quiz' && ['a', 'b', 'c', '1', '2', '3'].includes(k)) {
        idx = { a: 0, b: 1, c: 2, '1': 0, '2': 1, '3': 2 }[k]!;
      }
      if (idx >= 0 && choices[idx] && !choices[idx].disabled) {
        event.preventDefault();
        choices[idx].click();
      }
    };
    document.addEventListener('keydown', activeKeyHandler);

    function answer(correct: boolean, detail?: string, near?: number) {
      if (!correct && misses + 1 < slots) {
        misses++;
        remember();
        chime(0, 0);
        battle.taunt();
        drawPips();
        feedback.textContent = `Not quite · ${RETRY_POINTS - (hinted ? HINT_COST : 0)} points left`;
        autoOpen = !hint.open;
        hint.open = true;
        feedback.classList.add('daily-miss');
        // Restart the flash even when two misses land close together.
        card.removeAttribute('data-flash');
        void card.offsetWidth;
        card.dataset.flash = 'miss';
        tip.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        return false;
      }
      done = true;
      if (!correct) misses++;
      const before = score(results);
      const played: Played = { misses: Math.min(misses, slots), solved: correct, hint: hinted, points: pointsFor(correct, misses, hinted, near) };
      results.push(played);
      const saved = entry();
      if (saved) {
        delete saved.pending;
        save(days, notice);
      }
      const grade = gradeOf(played);
      chime(grade, combo(results));
      if (played.points) battle.hit(played.points, score(results), combo(results));
      else battle.miss(score(results));
      setScore(before);
      clearScenes(false);
      drawTrack(index);
      tip.remove();
      body
        .querySelectorAll<HTMLButtonElement | HTMLInputElement>('.daily-interact button, .daily-interact input, .daily-pair button, .daily-slider input, .daily-adjust button')
        .forEach((control) => (control.disabled = true));
      body.querySelectorAll('.daily-actions, .daily-action').forEach((control) => control.remove());
      card.dataset.grade = String(grade);
      const result = element('div', 'daily-result');
      const verdict = element('h3', '');
      const title = correct ? (played.hint ? 'With the hint' : labels[misses ? 1 : 2]) : played.points ? 'Close' : labels[0];
      verdict.append(squareRow(squares(played, slots)), ' ' + title);
      verdict.tabIndex = -1;
      const gain = element('span', 'daily-gain', '+' + played.points);
      gain.setAttribute('aria-label', `${played.points} points`);
      const head = element('div', 'daily-row');
      head.append(verdict, gain);
      result.append(head);
      if (detail) result.append(element('p', 'daily-detail', detail));
      result.append(element('p', 'daily-why', round.why));
      const links = element('div', 'daily-actions');
      links.append(lessonLink(root, round));
      const source = element('a', 'daily-link', round.kind === 'quiz' ? 'Lesson source ↗' : 'Source ↗');
      source.href = round.source;
      source.target = '_blank';
      links.append(source);
      const last = index === rounds.length - 1;
      const next = button(last ? 'See results →' : 'Next round →');
      next.onclick = () => (last ? summary() : showRound(index + 1));
      nextButton = next;
      const foot = element('div', 'daily-row');
      foot.append(next, element('span', 'daily-keys-note', 'Press Enter'));
      result.append(links, foot);
      card.append(result);
      verdict.focus({ preventScroll: true });
      // Wait until the controls have been replaced with the corrected answer.
      requestAnimationFrame(() => result.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
      return true;
    }
    mountControls(body, round, answer, views);
  }

  function summary() {
    clearScenes(true);
    clearKeyHandler();
    clearCountdown();
    intro();
    drawTrack(-1);
    drawArchive();
    const points = score(results);
    battle.reset(points, true);
    const late = !!days[day]?.late;
    const { played, winRate, average, current, best, distribution } = stats(days, today);
    const card = element('article', 'daily-round daily-summary');

    const grid = element('div', 'daily-summary-grid');
    const leftCol = element('div', 'daily-summary-col');
    const rightCol = element('div', 'daily-summary-col');

    const hero = element('div', 'daily-summary-hero');
    const total = element('p', 'daily-total');
    const value = element('span', 'daily-total-value');
    total.append(value, element('span', 'daily-total-max', '/' + MAX_POINTS));
    countUp(value, 0, points, String);
    const title = element('h2', '', points === MAX_POINTS ? `Perfect run. ${bug.name} is fixed` : points >= WIN ? `${bug.name} is fixed` : `${bug.name} got away`);
    title.tabIndex = -1;
    card.dataset.grade = points === MAX_POINTS ? '2' : points >= WIN ? '1' : '0';
    hero.append(total, title);

    if (day === today) {
      const clock = element('p', 'daily-countdown', `Next Daily in ${formatCountdown(nextMidnight - Date.now())}`);
      countdownTimer = window.setInterval(() => {
        if (!clock.isConnected) return clearCountdown();
        const left = nextMidnight - Date.now();
        clock.textContent = left > 0 ? `Next Daily in ${formatCountdown(left)}` : 'Today’s new Daily is ready!';
      }, 1000);
      hero.append(clock);
    }

    leftCol.append(hero);

    const recap = element('ul', 'daily-recap');
    rounds.forEach((round, i) => {
      const result = results[i];
      const grade = gradeOf(result);
      const row = element('li');
      row.dataset.grade = String(grade);
      const review = button('', 'daily-recap-row');
      review.title = `Review round ${i + 1}`;
      review.onclick = () => reviewRound(i);
      review.append(
        element('span', 'daily-recap-name', formats[round.kind][0]),
        element('span', 'daily-recap-lesson', round.name),
        squareRow(squares(result, tries(round))),
        element('span', 'daily-recap-points', String(result.points)),
      );
      row.append(review);
      recap.append(row);
    });
    leftCol.append(recap);

    if (!practice) {
      rightCol.append(shareControls({ rounds, results, day, bug: bug.name, streak: current, late, url }));
      const metrics = element('dl', 'daily-stats');
      for (const [key, val] of [
        ['Played', played],
        ['Win rate', winRate + '%'],
        ['Average', average],
        ['Streak', current],
        ['Best', best],
      ]) {
        const item = element('div');
        item.append(element('dt', '', String(key)), element('dd', '', String(val)));
        metrics.append(item);
      }
      const chart = element('details', 'daily-chart');
      chart.append(element('summary', '', 'Score distribution'));
      distribution.forEach((count, i) => {
        const row = element('label');
        const bar = element('meter');
        bar.max = Math.max(...distribution, 1);
        bar.value = count;
        const from = i * 50;
        bar.setAttribute('aria-label', `${count} runs scoring ${from === MAX_POINTS ? MAX_POINTS : `${from} to ${from + 49}`}`);
        if ((points >= from && points < from + 50) || (i === 10 && points === MAX_POINTS)) row.dataset.current = '';
        row.append(String(from), bar, String(count));
        chart.append(row);
      });
      rightCol.append(metrics, chart);
      rightCol.append(
        element(
          'p',
          'daily-note',
          late ? 'Archive runs count toward your stats, not your streak.' : `Finish each day to keep your streak. Score ${WIN} or more to beat the bug.`,
        ),
      );
    } else {
      rightCol.append(element('p', 'daily-note', 'Practice leaves your saved score unchanged.'));
    }

    // Past days you have not finished, newest first, so one run leads to the next.
    const open = Array.from({ length: today }, (_, i) => today - i)
      .filter((n) => n !== day && !finished(days[n]))
      .slice(0, 6);
    if (open.length) {
      const more = element('div', 'daily-more');
      more.append(element('h3', '', 'Play another day'));
      const list = element('div', 'daily-actions');
      for (const n of open) {
        const link = element('a', 'daily-secondary daily-day', `#${n} · ${n === today ? 'Today' : shortDate(n)}`);
        link.href = dayUrl(n);
        list.append(link);
      }
      more.append(list);
      rightCol.append(more);
    }

    const actions = element('div', 'daily-actions');
    const again = button('Practice this day again', 'daily-secondary');
    again.onclick = () => {
      practice = true;
      results = [];
      battle.reset(0);
      intro();
      showRound(0);
    };
    actions.append(again);
    rightCol.append(actions);

    grid.append(leftCol, rightCol);
    card.append(grid);
    stage.replaceChildren(card);
    title.focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  function intro() {
    const line = root.querySelector<HTMLElement>('[data-intro]')!;
    const back = element('a', 'daily-link', 'Back to today');
    back.href = location.pathname;
    if (practice) line.replaceChildren(`Practice · #${day} · `, back);
    else if (day !== today) line.replaceChildren(`Archive · ${shortDate(day)} · Counts toward stats, not streaks · `, back);
    else {
      const streak = stats(days, today).current;
      line.textContent = 'A new bug at 00:00 UTC' + (streak ? ` · ${streak}‑day streak` : '');
    }
  }
  intro();
  drawArchive();
  battle.reset(score(results));
  if (results.length === rounds.length) summary();
  else showRound(results.length, results.length > 0);
}
