// Deterministic timelines. Scrubbing a parameter also updates a paused frame.
(() => {
  const { define, GL, U } = Demo;
  const { accent: mint, good: lilac, bad: coral, ink, mute: muted, line: track } = U.C;
  function label(c, x, y, str, color = ink, align = 'left') {
    c.fillStyle = color; c.font = U.font(14, 600); c.textAlign = align;
    c.fillText(str, x, y);
  }
  function box(c, x, y, w, h, color) {
    c.fillStyle = color; c.fillRect(x, y, w, h);
  }
  const range = (k,label,min,max,v,step=1,unit='') => ({ k,label,min,max,v,step,unit });
  const H = 340;
  // These are scripted timelines of a protocol, not live network code: say so on the demo.
  const NOTES = {
    'rpc-replication': 'A scripted timeline of reliable RPCs versus replicated state for a late joiner; no packets are sent and no network is simulated.',
    'server-transfer': 'A scripted timeline of a seamless server handoff; the loading time and early start are the only inputs, no real servers or latency are involved.',
    'host-migration': 'A scripted timeline of host migration from snapshots plus an input log; the step counts are computed, but no peers or network run.',
  };
  function timeline(slug, duration, params, hint, draw) {
    define(slug, {
      fidelity: 'model', modelNote: NOTES[slug],
      h: H, duration, params, hint, init: () => ({ t: 0 }),
      update(s, dt) { s.t = (s.t + dt) % duration; },
      draw(c, s, p) { U.clear(c, H); draw(c, s.t, p); },
    });
  }
  // Thin time line under a scene, with named moments.
  function clock(c, y, now, marks, color) {
    box(c, 20, y, 600, 4, track);
    box(c, 20, y, 600 * now, 4, color);
    marks.forEach((at) => box(c, 18 + 600 * at, y - 5, 4, 14, ink));
  }

  timeline('rpc-replication', 6, [range('join', 'Player joins at', 0, 4, 2.5, 0.1, ' s'), range('open', 'Gate opens at', 0.5, 3, 1.5, 0.1, ' s')],
    'The blue robot is in the match when the gate opens, and a second player joins later. Watch the gate change as the picture switches to the screen of the new player. Then let that player join before the gate opens, and both ways work.', (c, t, p) => {
      const joined = t >= p.join, fired = t >= p.open;
      const lanes = [0, 1].map((i) => ({ missed: joined && p.join > p.open && !i, open: fired && (!joined || i || p.join <= p.open) }));
      const verdict = ({ missed, open }) => (missed ? 'never got the message' : open ? 'the gate is open' : 'the gate is closed');
      U.lanes(c, H, [
        { label: 'send one message', good: false, verdict: verdict(lanes[0]), verdictGood: lanes[0].missed ? false : null, caption: 'whoever joins later never hears about the gate' },
        { label: 'share the state of the gate', good: true, verdict: verdict(lanes[1]), verdictGood: joined && lanes[1].open ? true : null, caption: 'a late player is told how the world looks right now' },
      ], (c, w, h, i) => {
        const { open, missed } = lanes[i], ground = h - 46, gate = 400, start = p.open;
        U.world(c, 0, 28, w, h - 28, { theme: 'castle', line: ground - 28, ground: true, seed: 3 });
        U.torch(c, 250, ground - 34, t); U.torch(c, 540, ground - 34, t + 2);
        const lift = open ? U.clamp((t - start) * 2, 0, 1) : 0;
        U.wall(c, gate - 46, ground - 78, 16, 78); U.wall(c, gate + 30, ground - 78, 16, 78);
        c.save(); c.beginPath(); c.rect(gate - 30, ground - 78, 60, 78); c.clip();
        for (let k = 0; k < 6; k++) box(c, gate - 28 + k * 11, ground - 78 - lift * 66, 4, 76, missed ? coral : '#8b98a0');
        for (let k = 0; k < 4; k++) box(c, gate - 30, ground - 66 + k * 20 - lift * 66, 60, 3, missed ? coral : '#8b98a0');
        c.restore();
        U.wall(c, gate - 46, ground - 90, 92, 14);
        const inside = 330 + U.clamp((t - p.open - 0.4) * 1.3, 0, 1) * 250, going = inside > 330 && inside < 580;
        U.shadow(c, inside, ground); U.hero(c, inside, ground, { h: 38, color: U.C.blue, run: going ? inside * 0.12 : null });
        U.tag(c, 12, 46, joined ? 'the screen of the new player' : 'the screen of a player inside', joined ? (missed ? coral : lilac) : U.C.blue, 'left');
        if (joined) {
          const walk = U.clamp((t - p.join) * 1.1, 0, 1), pass = open ? U.clamp((t - Math.max(start + 0.4, p.join + 0.9)) * 0.7, 0, 1) : 0, x = 60 + walk * 225 + pass * 245;
          U.shadow(c, x, ground); U.hero(c, x, ground, { h: 38, color: missed ? coral : i ? lilac : mint, run: (walk < 1) || (pass > 0 && pass < 1) ? x * 0.12 : null, hurt: missed && walk === 1 });
          if (missed && walk === 1) U.text(c, '?', x, ground - 46, ink, 16, 'center', U.MONO);
        }
        clock(c, h - 22, t / 6, [p.open / 6, p.join / 6], i ? lilac : coral);
        const first = p.open <= p.join;
        U.text(c, 'gate opens', 20 + p.open * 100 + (first ? 4 : -4), h - 31, ink, 10, first ? 'right' : 'left');
        U.text(c, U.phone ? 'joins' : 'second player joins', 20 + p.join * 100 + (first ? -4 : 4), h - 31, ink, 10, first ? 'left' : 'right');
      });
    });

  timeline('server-transfer', 6, [range('prep', 'Loading time', 100, 1500, 900, 50, ' ms'), range('lead', 'Start early by', 0, 1500, 650, 50, ' ms')],
    'The border between the two servers is in the middle. Start loading earlier and the robot stops for less time.', (c, t, p) => {
      const waits = [0, p.lead].map((lead) => Math.max(0, p.prep - lead));
      const verdict = (ms) => (ms ? `stops for ${ms} ms` : 'never stops');
      U.lanes(c, H, [
        { label: 'load at the border', good: false, verdict: verdict(waits[0]), caption: 'the second server starts to prepare only when the player arrives' },
        { label: 'load before the border', good: true, verdict: verdict(waits[1]), verdictGood: waits[1] < waits[0], caption: 'the green bar is the second server getting ready while the player still walks' },
      ], (c, w, h, i) => {
        const ground = h - 42, start = 2 - (i ? p.lead : 0) / 1000, end = 2 + waits[i] / 1000, ready = U.clamp(((t - start) * 1000) / p.prep, 0, 1), waiting = t >= 2 && t < end;
        U.world(c, 0, 28, w / 2, h - 28, { theme: 'dusk', line: ground - 28, ground: true, sun: false });
        c.globalAlpha = 0.25 + ready * 0.75; U.world(c, w / 2, 28, w / 2, h - 28, { theme: 'desert', line: ground - 28, ground: true, sun: false, seed: 4 }); c.globalAlpha = 1;
        for (let y = 34; y < ground; y += 10) box(c, w / 2 - 1, y, 3, 5, ink);
        const x = 40 + 140 * Math.min(2, t) + 140 * Math.min(2, Math.max(0, t - end));
        U.shadow(c, x, ground); U.hero(c, x, ground, { h: 38, color: waiting ? coral : i ? lilac : mint, run: waiting || x >= 600 ? null : x * 0.12, hurt: waiting });
        if (waiting) U.tag(c, x, ground - 50, 'wait', coral);
        box(c, w / 2 + 20, h - 28, 280, 8, U.C.bg); box(c, w / 2 + 20, h - 28, 280 * ready, 8, lilac);
      });
    });

  timeline('host-migration', 8, [range('every', 'Save every', 2, 30, 16, 1, ' steps'), range('lost', 'Host leaves at step', 30, 95, 71), { k: 'log', type: 'bool', label: 'Keep the list of inputs', v: true }],
    'Green flags are saves. Turn the list of inputs off to see how much of the match is lost.', (c, t, p) => {
      const step = Math.min(p.lost, Math.floor((t / 3) * p.lost)), saved = Math.floor(step / p.every) * p.every, gone = t >= 3, ready = t >= 4, gap = step - saved;
      const replayed = ready && p.log ? Math.min(gap, Math.floor((t - 4) * 12)) : 0, at = saved + replayed, X = (k) => 40 + k * 5.6;
      U.lanes(c, H, [
        { label: 'the first host', good: null, verdict: gone ? `left at step ${p.lost}` : `step ${step}`, verdictGood: gone ? false : null, caption: 'it saves the match from time to time' },
        { label: 'the new host', good: !ready || at === step || p.log, verdict: !gone ? 'ready to help' : !ready ? `loads step ${saved}` : at === step ? 'caught up, nothing lost' : `${step - at} steps behind`, caption: p.log ? 'it loads the last save, then plays the missing inputs again very fast' : 'it loads the last save, and everything after it is lost' },
      ], (c, w, h, i) => {
        const ground = h - 36;
        U.world(c, 0, 28, w, h - 28, { theme: 'dusk', line: ground - 28, ground: true, seed: 5 + i });
        for (let k = 0; k <= step; k += p.every) if (!i || k <= saved) U.prop(c, 'flag', X(k) + 6, ground, 24, { color: lilac });
        if (!i) {
          box(c, X(0), ground + 8, step * 5.6, 5, gone ? coral : mint);
          U.hero(c, X(step), ground, { h: 38, color: gone ? coral : mint, run: gone ? null : step * 0.6, alpha: gone ? U.clamp(4 - t, 0.15, 1) : 1, hurt: gone });
          return;
        }
        if (gone) { box(c, X(0), ground + 8, step * 5.6, 5, coral); box(c, X(0), ground + 8, at * 5.6, 5, lilac); }
        const x = gone ? X(ready ? at : saved * U.clamp(t - 3, 0, 1)) : X(0);
        U.shadow(c, x, ground); U.hero(c, x, ground, { h: 38, color: lilac, run: gone && (at < step || !ready) ? t * 24 : null, alpha: gone ? 1 : 0.5 });
      });
    });

  function field() {
    const T = GL.T,
      D = Demo.Diorama;
    const { scene } = D.stage('night', 2.28, 29, 52);
    const camera = new T.OrthographicCamera(-16, 16, 7, -7, 0.1, 100);
    camera.position.set(0, 22, 14);
    camera.lookAt(0, 0, 0);
    const b = new D.Batch();
    D.island(b, 0, 0, 0, 31.1, 15.79, 'night');
    b.box(D.paint.pine, 0, 0.017, 0, 29.84, 0.05, 14.5);
    for (let k = 0; k < 28; k++) {
      const x = k * 1.08 - 14.56;
      for (const side of [-1, 1]) {
        D.rock(b, x, 0, side * 7.54, 0.31 + 0.44 * Demo.U.hash(k, side));
        if (k % 4 === 1) b.prop(D.pine(), x, 0, side * 7.48, 1.62);
      }
    }
    for (const side of [-1, 1])
      for (let k = -3; k <= 3; k++) {
        b.prop(k % 3 === 0 ? D.lantern() : D.pine(), side * 15, 0, k * 1.82, 1.68);
      }
    b.build(scene);
    const mesh = new T.InstancedMesh(D.robot(D.paint.snow), D.lit, 180);
    mesh.frustumCulled = false;
    const observer = D.place(scene, D.robot(), 0, 0, 0, 1.62);
    const halo = D.place(
      scene,
      new T.RingGeometry(0.73, 0.81, 48),
      0,
      0,
      0,
      1,
      0,
      new T.MeshBasicMaterial({ color: Demo.U.C.ink }),
    );
    halo.rotation.x = -Math.PI / 2;
    const ring = D.place(
      scene,
      new T.RingGeometry(0.98, 1, 96),
      0,
      0,
      0,
      1,
      0,
      new T.MeshBasicMaterial({ color: Demo.U.C.accent, side: T.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    const disc = D.place(
      ring,
      new T.CircleGeometry(1, 96),
      0,
      0,
      0,
      1,
      0,
      new T.MeshBasicMaterial({ color: Demo.U.C.accent, transparent: true, opacity: 0.15, depthWrite: false }),
    );
    disc.position.z = -0.004;
    scene.add(mesh);
    return { scene, camera, mesh, ring, observer, halo, object: new T.Object3D(), color: new T.Color() };
  }
  define('interest-management', {
    h: 340,
    params: [
      range('radius', 'Radius', 1, 7, 4, 0.5, ' m'),
      range('count', 'Entities', 20, 180, 120),
      range('rate', 'Updates', 1, 60, 20, 1, ' Hz'),
    ],
    tip: 'Move the pointer to walk', hint: 'Move the pointer to walk with the white robot. Make the circle bigger and watch the traffic grow.',
    init() {
      const rng = Demo.U.rng(51);
      const points = Array.from({ length: 180 }, (_, i) => [
        ((i % 20) - 9.5) * 1.41 + 0.38 * (rng() - 0.5),
        (Math.floor(i / 20) - 4) * 1.41 + 0.38 * (rng() - 0.5),
        rng() * Math.PI * 2,
      ]);
      for (let i = points.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [points[i], points[j]] = [points[j], points[i]];
      }
      return { t: 0, points };
    },
    update(s, dt) {
      s.t += dt;
    },
    dispose(s) {
      Demo.Diorama.dispose(s.view?.scene);
    },
    draw(c, s, p, w, h, I) {
      const view = GL.ok() ? (s.view ||= field()) : null;
      const observer = I.mouse.inside ? Demo.U.clamp(I.mouse.x / 20 - 16, -14, 14) : 8 * Math.sin(s.t * 0.75);
      const projection = view ? 22 / Math.hypot(22, 14) : 1;
      const depth = I.mouse.inside
        ? Demo.U.clamp((I.mouse.y - 170) / (20 * projection), -6, 6)
        : 3 * Math.sin(s.t * 1.5);
      const cells = s.points;
      box(c, 0, 0, w, h, Demo.U.C.bg);
      let count = 0;
      for (let i = 0; i < p.count; i++) {
        const [baseX, baseZ, phase] = cells[i];
        const x = baseX + 0.32 * Math.cos(s.t + phase),
          z = baseZ + 0.32 * Math.sin(s.t * 0.7 + phase);
        const active = Math.hypot(x - observer, z - depth) <= p.radius,
          color = active ? Demo.U.C.accent : Demo.U.themes.snow.ground[3];
        if (active) count++;
        if (view) {
          const { object, mesh } = view;
          object.scale.setScalar(active ? 1.11 : 0.79);
          object.rotation.y = 0.15 * Math.cos(phase + s.t);
          object.rotation.x = -0.42;
          object.position.set(x, 0.08, z);
          object.updateMatrix();
          mesh.setMatrixAt(i, object.matrix);
          mesh.setColorAt(i, view.color.set(color));
        } else box(c, 317 + 20 * x, 166 + 20 * z, 7, 7, color);
      }
      if (view) {
        view.mesh.count = p.count;
        view.mesh.instanceMatrix.needsUpdate = true;
        view.mesh.instanceColor.needsUpdate = true;
        view.observer.position.set(observer, 0.17, depth);
        view.observer.rotation.x = -0.49;
        view.halo.position.set(observer, 0.11, depth);
        view.ring.position.set(observer, 0.09, depth);
        view.ring.scale.setScalar(p.radius);
        GL.render(c, view.scene, view.camera, 0, 30, 640, 280);
      } else {
        c.strokeStyle = mint;
        c.beginPath();
        c.arc(320 + observer * 20, 170 + depth * 20, p.radius * 20, 0, Math.PI * 2);
        c.stroke();
        box(c, 315 + observer * 20, 165 + depth * 20, 10, 10, ink);
      }
      const rate = (n) => ((n * p.rate * 40) / 1000).toFixed(1) + ' kB/s';
      label(c, 12, 19, `${count} of ${p.count} robots are sent`);
      label(c, 628, 19, `${rate(count)} instead of ${rate(p.count)}`, lilac, 'right');
      U.captions = [
        { color: mint, caption: 'only the robots inside the circle are sent to this player' },
        { color: muted, caption: 'the others keep moving on the server, and the player never notices' },
      ];
    },
  });
})();
