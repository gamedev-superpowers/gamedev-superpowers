// HTN planning: a real total-order forward decomposition planner running on a small guard domain.
// The planner keeps a stack of tasks, a working copy of the world and a history of decompositions; each step pops one task.
(() => {
  const { U, define } = window.Demo;
  const { C } = U;
  const HEADER = 28, FOOTER = 28;

  const LABEL = { seesEnemy: 'sees enemy', heardNoise: 'heard noise', hasAmmo: 'has ammo', coverFree: 'cover free', inCover: 'in cover' };
  const FACTS = ['seesEnemy', 'heardNoise', 'hasAmmo', 'coverFree'];

  // compound tasks: methods are tried in order, the first whose condition holds is used
  const DOMAIN = {
    BeGuard: [
      { cond: 'seesEnemy', sub: ['Attack'] },
      { cond: 'heardNoise', sub: ['Investigate'] },
      { cond: null, sub: ['Patrol'] },
    ],
    Attack: [
      { cond: 'hasAmmo', sub: ['TakeCover', 'FireBurst', 'Reload'] },
      { cond: null, sub: ['Charge', 'MeleeHit'] },
    ],
    Investigate: [{ cond: null, sub: ['WalkToNoise', 'LookAround'] }],
    Patrol: [{ cond: null, sub: ['NextWaypoint', 'WalkThere', 'Wait'] }],
  };
  // primitive tasks: a precondition on the (working) world and effects applied when the planner adds them
  const PRIM = {
    TakeCover: { pre: 'coverFree', eff: { inCover: true } },
    FireBurst: { pre: 'inCover', eff: { hasAmmo: false } },
    Reload: { pre: null, eff: { hasAmmo: true } },
    Charge: { pre: null, eff: {} },
    MeleeHit: { pre: null, eff: {} },
    WalkToNoise: { pre: null, eff: {} },
    LookAround: { pre: null, eff: {} },
    NextWaypoint: { pre: null, eff: {} },
    WalkThere: { pre: null, eff: {} },
    Wait: { pre: null, eff: {} },
  };
  const ORDER = ['BeGuard', 'Attack', 'Investigate', 'Patrol'];
  const SCENES = [
    { seesEnemy: true, hasAmmo: true, coverFree: true },
    { seesEnemy: true, hasAmmo: true, coverFree: false },
    { seesEnemy: true, hasAmmo: false, coverFree: true },
    { heardNoise: true, hasAmmo: true },
    {},
  ];
  const full = (f) => ({ seesEnemy: false, heardNoise: false, hasAmmo: false, coverFree: false, inCover: false, ...f });

  function start(facts) {
    return {
      ws: full(facts), real: full(facts), stack: [{ task: 'BeGuard', from: 0 }], plan: [], hist: [], steps: 0, rollbacks: 0,
      done: false, failed: false, ms: {}, cur: null, bad: null, msg: 'Planning starts from the root task, BeGuard, with a copy of the world.',
    };
  }

  function rollback(Pn, why) {
    Pn.rollbacks++;
    const h = Pn.hist.pop();
    if (!h) { Pn.failed = true; Pn.done = true; Pn.msg = `${why}: nothing left to roll back to, so there is no plan`; return; }
    Pn.ms[h.task + h.m] = 'failed';
    Pn.stack = h.stack; Pn.stack.push({ task: h.task, from: h.m + 1 });
    Pn.plan.length = h.plan; Pn.ws = h.ws;
    Pn.msg = `${why}: roll back to ${h.task} and try its next method`;
  }

  function step(Pn) {
    if (Pn.done) return;
    const top = Pn.stack.pop();
    Pn.steps++; Pn.cur = top.task; Pn.bad = null;
    const methods = DOMAIN[top.task];
    if (methods) {
      let m = top.from;
      while (m < methods.length && methods[m].cond && !Pn.ws[methods[m].cond]) { Pn.ms[top.task + m] = 'skip'; m++; }
      if (m < methods.length) {
        const me = methods[m];
        Pn.ms[top.task + m] = 'chosen';
        Pn.hist.push({ task: top.task, m, stack: Pn.stack.map((x) => ({ ...x })), plan: Pn.plan.length, ws: { ...Pn.ws } });
        for (let i = me.sub.length - 1; i >= 0; i--) Pn.stack.push({ task: me.sub[i], from: 0 });
        Pn.msg = `${top.task}: method ${m + 1} ${me.cond ? `needs "${LABEL[me.cond]}", which is true` : 'has no condition'}, so it becomes ${me.sub.join(', ')}`;
      } else rollback(Pn, `${top.task}: no method has a true condition`);
    } else {
      const pr = PRIM[top.task];
      if (pr.pre && !Pn.ws[pr.pre]) { Pn.bad = top.task; rollback(Pn, `${top.task} needs "${LABEL[pr.pre]}", which is false`); }
      else {
        Pn.plan.push(top.task);
        const eff = Object.entries(pr.eff);
        eff.forEach(([k, v]) => { Pn.ws[k] = v; });
        Pn.msg = `${top.task}: ${pr.pre ? `needs "${LABEL[pr.pre]}", true; ` : ''}added to the plan${eff.length ? `, then the working world gets ${eff.map(([k, v]) => `${LABEL[k]} = ${v ? 'yes' : 'no'}`).join(', ')}` : ''}`;
      }
    }
    if (!Pn.failed && !Pn.stack.length) { Pn.done = true; Pn.cur = null; }
  }

  define('htn-planning', {
    h: 380, fidelity: 'live-sim',
    modelNote: 'Runs a real total-order forward decomposition planner: a task stack, a working copy of the world, and a history to roll back to. The domain is a small made-up guard, and the plan is only listed, not animated. Production planners add partial planning, expected effects, priority checks against the previous plan, and operators that run over many frames.',
    tip: 'Click a fact on the left to change the world and plan again',
    hint: 'A guard NPC described as a hierarchy. BeGuard is a compound task with methods tried in order; the first one whose condition holds in the working world is used, and its subtasks go on a stack. Primitive tasks are added to the plan if their precondition holds and then change the working world, so later tasks see what earlier ones will have done. When a precondition fails or no method fits, the planner restores the world and stack it had when it last chose a method, and tries that task\u2019s next method. Click a fact on the left to change the world: the planner starts over and builds a new plan. Cover free and no cover is the case that shows a rollback.',
    params: [
      { k: 'speed', label: 'Planner steps per second', min: 0.5, max: 8, step: 0.5, v: 1.5 },
      { k: 'auto', label: 'Cycle through situations', type: 'bool', v: true },
    ],
    init: () => ({ scene: 0, Pn: start(SCENES[0]), acc: 0, hold: 0 }),
    update(S, dt, P, I) {
      const m = I.mouse;
      if (m.clicked && m.x < 172) {
        const y = m.y - (HEADER + 12), k = Math.floor(y / 34);
        if (k >= 0 && k < FACTS.length && y - k * 34 < 26) {
          const f = { ...S.Pn.real }; f[FACTS[k]] = !f[FACTS[k]];
          delete f.inCover; S.Pn = start(f); S.acc = 0; S.hold = 0; S.touched = true;
          S.Pn.msg = `The world changed, so the planner starts over from BeGuard.`;
        }
      }
      S.acc += P.speed * dt;
      while (S.acc >= 1) { S.acc--; step(S.Pn); }
      if (S.Pn.done) {
        S.hold += dt;
        if (P.auto && !S.touched && S.hold > 3.5) { S.scene = (S.scene + 1) % SCENES.length; S.Pn = start(SCENES[S.scene]); S.hold = 0; }
      }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const Pn = S.Pn;
      const verdict = Pn.failed ? 'no plan' : Pn.done ? `plan of ${Pn.plan.length} · ${Pn.steps} steps · ${Pn.rollbacks} rollback${Pn.rollbacks === 1 ? '' : 's'}` : `planning, step ${Pn.steps}`;
      U.lanes(ctx, H, [{
        label: 'one big task, broken into small ones', good: Pn.failed ? false : Pn.done ? true : null, verdict,
        caption: 'the planner pops the top task off a stack. A compound task is replaced by the subtasks of its first method whose condition is true in the working world; a primitive task joins the plan if its precondition holds, and its effects change the working world; a failure restores the state saved at the last method choice and tries the next method',
      }], (c, w, h) => {
        // world facts: click to toggle
        U.text(c, 'world', 12, HEADER + 11, C.mute, 10);
        FACTS.forEach((f, k) => {
          const on = Pn.real[f], y = HEADER + 12 + k * 34;
          U.shape(c, 12, y, 150, 26, on ? U.mix(C.bg2, C.good, 0.35) : C.bg2, on ? C.good : C.line);
          U.circle(c, 26, y + 13, 5, on ? C.good : C.bg, on ? C.good : C.mute);
          U.text(c, LABEL[f], 38, y + 17, on ? C.ink : C.mute, 11);
        });
        // the planner's working copy
        const wy = HEADER + 12 + FACTS.length * 34 + 8;
        U.text(c, 'after the plan so far', 12, wy + 6, C.mute, 10);
        ['hasAmmo', 'inCover'].forEach((f, k) => {
          const y = wy + 14 + k * 24, changed = Pn.ws[f] !== Pn.real[f] && f === 'hasAmmo' || (f === 'inCover' && Pn.ws[f]);
          U.shape(c, 12, y, 150, 20, C.bg2, changed ? C.accent : C.line);
          U.text(c, `${LABEL[f]}: ${Pn.ws[f] ? 'yes' : 'no'}`, 22, y + 14, changed ? C.accent : C.mute, 10.5);
        });
        // the domain: compound tasks and their methods
        const dx = 186, dw = 270;
        let y = HEADER + 8;
        ORDER.forEach((t) => {
          const cur = Pn.cur === t;
          U.shape(c, dx, y, dw, 21, cur ? U.mix(C.bg2, C.accent, 0.3) : C.bg2, cur ? C.accent : C.line);
          U.text(c, t, dx + 8, y + 15, C.ink, 11);
          y += 24;
          DOMAIN[t].forEach((me, i) => {
            const st = Pn.ms[t + i], col = st === 'chosen' ? C.good : st === 'failed' ? C.bad : st === 'skip' ? C.mute : C.ink;
            c.globalAlpha = st ? 1 : 0.6;
            c.fillStyle = st === 'chosen' ? C.good : st === 'failed' ? C.bad : C.line; c.fillRect(dx + 10, y + 1, 2, 17);
            const txt = `${i + 1}. ${me.cond ? LABEL[me.cond] : 'otherwise'} \u2192 ${me.sub.join(', ')}`;
            U.text(c, txt, dx + 18, y + 14, col, 10);
            if (st === 'skip') { c.fillStyle = C.mute; c.fillRect(dx + 18, y + 10, Math.min(dw - 26, txt.length * 5.1), 1); }
            c.globalAlpha = 1;
            y += 20;
          });
          y += 3;
        });
        // the plan so far, and the stack
        const px = 470, pw = w - px - 12;
        U.text(c, Pn.failed ? 'no plan' : Pn.done ? 'plan' : 'plan so far', px, HEADER + 14, Pn.failed ? C.bad : Pn.done ? C.good : C.mute, 11);
        Pn.plan.forEach((a, k) => {
          const yy = HEADER + 22 + k * 27;
          U.shape(c, px, yy, pw, 22, C.bg2, Pn.done ? C.good : C.line);
          U.text(c, `${k + 1}. ${a}`, px + 8, yy + 15, C.ink, 10.5);
        });
        if (Pn.bad) {
          const yy = HEADER + 22 + Pn.plan.length * 27;
          U.shape(c, px, yy, pw, 22, U.mix(C.bg2, C.bad, 0.3), C.bad);
          U.text(c, `\u2717 ${Pn.bad}`, px + 8, yy + 15, C.bad, 10.5);
        }
        const sy = HEADER + 22 + 4 * 27 + 12;
        const items = Pn.stack.slice().reverse().slice(0, 6);
        if (U.phone) { U.text(c, `still to do: ${items.map((it) => it.task).join(', ') || 'nothing'}`, dx, HEADER + 278, C.ink, 10); items.length = 0; } // the words are larger there and would cover the methods
        else U.text(c, 'still to do', px, sy, C.mute, 10);
        if (!items.length && !U.phone) U.text(c, '(empty)', px, sy + 16, C.mute, 10);
        items.forEach((it, k) => U.text(c, it.task, px, sy + 16 + k * 14, k ? C.mute : C.ink, 10));
        if (Pn.stack.length > 6 && !U.phone) U.text(c, `+${Pn.stack.length - 6} more`, px, sy + 16 + 6 * 14, C.mute, 9);
        // what the last step did
        U.text(c, Pn.msg, 12, h - FOOTER - 8, Pn.failed ? C.bad : C.ink, 10.5);
      });
    },
  });
})();
