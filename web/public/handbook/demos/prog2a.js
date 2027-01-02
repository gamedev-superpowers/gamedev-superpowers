// Small experiments in timing, contact mechanics, character motion and gameplay.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp, circle, hero, prop, arrow, world, shape, planet } = U;
  const { sin, cos, PI, abs, round, floor, max, min, hypot } = Math;
  const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, v, step, unit });
  const toggle = (k, label, v = true) => ({ k, label, v, type: 'bool' });
  const option = (k, label, options) => ({ k, label, options, type: 'select', v: options[0] });
  const model = modelNote => ({ fidelity: 'model', modelNote });
  const tick = () => ({ t: 0 });
  const down = m => m.down || m.clicked;
  function lab(tip, hint, params, draw, update, init = tick, extra = {}) {
    return {
      tip, hint, params, fidelity: 'live-sim', h: 320, init, ...extra,
      update(s, dt, p, i) {
        s.t += dt;
        if (update) update(s, dt, p, i.mouse, i);
      },
      draw(c, s, p, w, h) {
        U.clear(c, h);
        draw(c, s, p, h);
      },
    };
  }
  const panel = (c, h, label, verdict, paint) => U.lanes(c, h, [{ label, verdict }], paint);
  function pair(c, h, rows, draw) {
    U.pair(c, h, rows.map(([label, verdict, caption]) => ({ label, verdict, caption })),
      (ctx, w, top, base, i) => draw(i, w, base));
  }
  function outdoors(c, w, y, camera = 0, theme = 'dusk') {
    world(c, 0, 28, w, y, { theme, line: y - 28, camera, ground: true });
  }
  function line(c, a, b, color = C.ink, width = 2) {
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
  }
  function poly(c, points, tint, fill = tint + '44') {
    c.beginPath(); points.forEach(a => c.lineTo(...a)); c.closePath();
    c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = tint; c.stroke();
  }
  function target(c, x, y, color = C.accent) {
    circle(c, x, y, 11, C.bg2, color);
    U.burst(c, x, y, 8, color, 4, 0);
  }
  function scrub(s, dt, p, m) {
    if (down(m)) s.u = clamp((m.x - 40) / 560, 0, 1);
    else if (p.play) s.u = ((s.u || 0) + dt / 3) % 1;
    else s.u ??= 0;
  }
  function track(c, u, y, n = 10) {
    line(c, [40, y], [600, y], C.line, 4);
    for (let i = 0; i <= n; i++) circle(c, 40 + 560 * i / n, y, 4, C.mute);
    target(c, 40 + 560 * u, y);
  }
  function fixed(s, dt, rate, callback) {
    const h = 1 / rate;
    s.acc = (s.acc || 0) + min(dt, .1);
    while (s.acc >= h) { callback(h); s.acc -= h; }
  }

  // A deliberately slow loop. Draw reads the completed image, never the pending pose.
  define('anatomy-of-a-frame', lab('Hold either side to change direction',
    'The game does three jobs for every picture, here in slow motion. The green outline is where the hero already is after the second job. You see him move only when the third one is done.',
    [range('hz', 'Display', 30, 120, 60, 30, ' Hz'), range('slow', 'Slowdown', 10, 120, 60, 5, '×')],
    (c, s, p, h) => {
      const phase = min(2, floor(3 * s.phase));
      panel(c, h, ['1   Input', '2   Update', '3   Render'][phase],
        'Frame ' + s.frame + '  ·  ' + (1000 / p.hz).toFixed(2) + ' ms', () => {
          outdoors(c, 640, 238);
          for (let i = 0; i < 3; i++) U.bar(c, 26 + i * 198, 267, 190, 12, 3 * s.phase - i, [C.accent, C.good, C.info][i]);
          ['read the buttons', 'move the world', 'draw the picture'].forEach((name, i) => U.text(c, name, 121 + i * 198, 298, floor(3 * s.phase) === i ? C.ink : C.mute, 13, 'center'));
          prop(c, 'flag', s.goal, 238, 68);
          hero(c, s.image, 238, { h: 68, face: s.dir, run: s.frame * 2 });
          hero(c, s.x, 238, { h: 68, face: s.dir, ghost: true, color: C.good, run: s.frame * 2 });
          arrow(c, s.image, 146, s.image + s.dir * 45, 146, C.accent, 6);
        });
    }, (s, dt, p, m) => {
      s.goal = down(m) ? clamp(m.x, 70, 570) : s.auto;
      s.phase += dt * p.hz / p.slow;
      while (s.phase >= 1) {
        s.phase--; s.image = s.x; s.frame++; s.updated = false;
        if (abs(s.auto - s.x) < 35) s.auto = 640 - s.auto;
        s.dir = Math.sign((down(m) ? s.goal : s.auto) - s.x);
      }
      if (!s.updated && s.phase >= 1 / 3) {
        s.x = clamp(s.x + s.dir * 42, 70, 570); s.updated = true;
      }
    }, () => ({ t: 0, x: 175, image: 175, frame: 1, phase: 0, auto: 540, dir: 1 }),
    model('The three stages run in slow motion with equal time slots. They do not measure the browser’s display clock.')));

  function present(mode, now, cost) {
    const interval = 1000 / 60, queue = [];
    let next = cost, refresh = interval, shown = 0, previous = 0, dropped = 0, repeats = 0;
    while (min(next, refresh) <= now) {
      if (refresh < next) {
        if (queue.length) shown = queue.shift();
        else if (mode !== 'Immediate' || shown === previous) repeats++;
        previous = shown;
        if (next === Infinity) next = refresh + cost;
        refresh += interval;
      } else {
        if (mode === 'Immediate') shown = next;
        else {
          if (mode === 'Mailbox' && queue.length) { queue.pop(); dropped++; }
          queue.push(next);
        }
        next = queue.length === 3 ? Infinity : next + cost;
      }
    }
    return { shown, previous, dropped, repeats, queue };
  }
  define('frame-pacing', lab('Drag to scrub the display clock',
    'The faint runner is where the game already is, and the solid one is the picture you see. Every finished picture that waits in line puts you further behind. Choose Immediate to see a torn picture instead.',
    [option('mode', 'Compare FIFO with', ['Mailbox', 'Immediate']), range('cost', 'Render time', 5, 35, 10, 1, ' ms')],
    (c, s, p, h) => {
      const now = s.now, rows = ['FIFO', p.mode].map(mode => ({ mode, ...present(mode, now, p.cost) }));
      U.lanes(c, h, rows.map(r => ({ label: r.mode + '  ·  60 Hz', verdict: round(now - r.shown) + ' ms old  ·  ' + r.dropped + ' replaced  ·  ' + r.repeats + ' repeats' })),
        (ctx, w, height, i) => {
          const r = rows[i];
          function view(t) {
            outdoors(c, w, 122, t * .45, 'city');
            hero(c, 60 + t * .5, 122, { h: 52, run: t * .02, color: i ? C.good : C.blue });
          }
          view(r.shown);
          if (r.mode === 'Immediate') {
            const cut = 28 + (r.shown * .06 % 1) * 94;
            c.save(); c.beginPath(); c.rect(0, 28, w, cut - 28); c.clip(); view(r.previous); c.restore();
            line(c, [0, cut], [640, cut], C.accent, 1);
          }
          const ahead = 60 + now * .5 + (now - r.shown) * .45; // the camera of the shown picture, the place of the game
          hero(c, ahead, 122, { h: 52, run: now * .02, color: C.ink, alpha: .4 });
          U.text(c, 'game now', ahead, 62, C.ink, 12, 'center');
          r.queue.forEach((_, j) => shape(c, 20 + j * 35, 131, 30, 10, C.accent));
          U.text(c, r.queue.length ? 'waiting for the screen' : 'nothing is waiting', r.queue.length ? 24 + r.queue.length * 35 : 20, 141, C.mute, 12);
        });
    }, (s, dt, p, m) => { s.now = down(m) ? clamp(m.x / 640, 0, 1) * 1000 : (s.t * 135) % 1000; },
    tick, model('Simulates completion and refresh events with three FIFO slots. The immediate view shows the most recent scan split, not a real display capture.')));

  define('physics-interpolation', lab('Drag the platform through the scene',
    'Both robots stand on the same physics, which takes only a few steps a second. The faint outlines are its last two steps. The upper robot waits and jumps, the lower one is drawn on the way from one to the other.',
    [range('hz', 'Simulation', 2, 30, 5, 1, ' Hz')],
    (c, s, p, h) => {
      const u = s.acc * p.hz;
      U.lanes(c, h, [{ label: 'draw the newest step', good: false, verdict: 'waits, then jumps' },
        { label: 'draw between the last two steps', good: true, verdict: round(100 * u) + '% of the way' }],
        (ctx, w, height, i) => {
          outdoors(c, w, 143, 0, 'night');
          const x = i ? lerp(s.prev, s.x, u) : s.x;
          for (const pos of [s.prev, s.x]) hero(c, pos, 109, { h: 45, ghost: true, color: C.ink });
          U.platform(c, x - 42, 109, 84, 17); hero(c, x, 109, { h: 45, color: i ? C.good : C.accent });
        });
    }, (s, dt, p, m) => fixed(s, dt, p.hz, h => {
      s.clock += h; s.prev = s.x; s.x = down(m) ? clamp(m.x, 44, 596) : 320 + 250 * sin(s.clock * 1.6);
    }), () => ({ t: 0, prev: 320, x: 320, clock: 0 })));

  define('input-latency', lab('Drag the red target and watch both sights follow',
    'The white sight is what you see, and it trails the target. The strip below adds up the wait from the mouse to the screen, and the pink part is frames waiting in line. Take the line away and the sight catches up.',
    [range('queue', 'Queued frames', 0, 5, 3), range('hz', 'Refresh', 60, 240, 120, 30, ' Hz'), range('gpu', 'GPU', 2, 16, 7, 1, ' ms')],
    (c, s, p, h) => {
      const period = 1000 / p.hz;
      const rows = [p.queue, 0].map(n => {
        const parts = [period / 2, 3, n * max(period, p.gpu), p.gpu, period / 2];
        return { parts, total: parts.reduce((a, b) => a + b) };
      });
      U.lanes(c, h, rows.map((r, i) => ({ label: i ? 'No frame waits' : `${p.queue} ${p.queue === 1 ? 'frame waits' : 'frames wait'} in line`, verdict: r.total.toFixed(1) + ' ms  ·  6× slow motion' })),
        (ctx, w, height, i) => {
          const r = rows[i], x = s.history.findLast(a => a.time <= s.t - r.total * .006)?.x ?? s.history[0].x;
          outdoors(c, w, 120, 0, 'city');
          hero(c, s.x, 120, { h: 53, kind: 'brute', color: C.accent });
          circle(c, x, 92, 21, null, C.ink);
          line(c, [x - 28, 92], [x + 28, 92]); line(c, [x, 64], [x, 120]);
          let start = 16;
          r.parts.forEach((ms, j) => {
            const width = ms * 5;
            if (ms) shape(c, start, 127, width, 17, [C.info, C.blue, C.bad, C.good, C.violet][j]);
            if (j === 2 && width > 100) U.text(c, 'waiting in line', start + width / 2, 140, C.bg, 12, 'center');
            start += width + 2;
          });
          U.text(c, 'on screen', start + 6, 140, C.ink, 12);
        });
    }, (s, dt, p, m) => {
      s.x = down(m) ? clamp(m.x, 25, 615) : 320 + 243 * sin(2.4 * s.t);
      s.history.push({ x: s.x, time: s.t });
      while (s.history[0].time < s.t - 1) s.history.shift();
    }, () => ({ t: 0, history: [] }), model('Illustrative delay budget with average sampling wait and fixed CPU time. No hardware latency is measured.')));

  define('simulation-determinism', lab('Drag the contested coin',
    'The same race, played twice. Both runners reach the coin at the same moment, and the game gives it to the one it looks at first. Turn on the rule for a tie and both races end the same.',
    [toggle('stable', 'Resolve by actor ID (green wins a tie)', false)],
    (c, s, p, h) => {
      const u = min(1, s.t % 3 / 1.8);
      const winners = [[0, 1], [1, 0]].map(order => (p.stable ? order.sort() : order)[0]);
      U.lanes(c, h, winners.map((winner, i) => ({ label: i ? 'second time, violet is checked first' : 'first time, green is checked first',
        verdict: u < 1 ? 'tick ' + floor(108 * u) : 'tick 108  ·  ' + (winner ? 'violet' : 'green') + ' wins', verdictGood: u < 1 || winners[0] === winners[1] })),
        (ctx, w, height, i) => {
          outdoors(c, w, 131);
          const x = s.x ?? 320;
          [0, 1].forEach(id => hero(c, lerp(id ? 605 : 35, x + (id ? 25 : -25), u), 131,
            { h: 51, color: id ? C.violet : C.good, face: id ? -1 : 1, run: u < 1 ? s.t * 12 : null }));
          prop(c, 'coin', u < 1 ? x : x + (winners[i] ? 25 : -25), u < 1 ? 109 : 69, 28);
        });
    }, (s, dt, p, m) => { if (down(m)) s.x = clamp(m.x, 90, 550); }));

  // Convex queries. Vectors are [x, y] in canvas coordinates.
  const add = ([x,y], [a,b]) => [x+a, y+b];
  const sub = ([x,y], [a,b]) => [x-a, y-b];
  const mul = ([x,y], k) => [x*k, y*k];
  const dot = ([x,y], [a,b]) => x*a+y*b;
  const perp = ([x,y]) => [-y,x];
  const len = v => hypot(...v);
  const unit = v => len(v) < 1e-10 ? [1,0] : mul(v, 1/len(v));
  const rot = ([x,y], a) => [x*cos(a)-y*sin(a), x*sin(a)+y*cos(a)];
  const mix = (a,b,u) => add(a,mul(sub(b,a),u));
  const box = (x,y,w,h,a=0) => [[-w,-h],[w,-h],[w,h],[-w,h]].map(v => add([x,y],rot(v,a)));
  const normals = a => a.map((v,i) => unit(perp(sub(a[(i+1)%a.length],v))));
  function sat(a,b) {
    let best = { depth: Infinity };
    for (const n of [...normals(a), ...normals(b)]) {
      const A = a.map(v => dot(v,n)), B = b.map(v => dot(v,n));
      const pos = max(...A)-min(...B), neg = max(...B)-min(...A);
      if (min(pos,neg) < best.depth) best = { depth: min(pos,neg), n: pos < neg ? n : mul(n,-1) };
    }
    return best;
  }
  function gjk(a,b) {
    const extreme = (p,n) => p.reduce((v,w) => dot(v,n) > dot(w,n) ? v : w);
    const support = n => sub(extreme(a,n), extreme(b,mul(n,-1)));
    const hull = [support([1,0])];
    let dir = mul(hull[0],-1);
    // Keep the nearest feature of the simplex. A point on a segment
    // requests support perpendicular to it to complete a triangle.
    for (let k = 0; k < 24; k++) {
      const v = support(dir);
      if (dot(v,dir) < -1e-8) return { hull, hit:false, k:k+2, v };
      hull.push(v);
      if (hull.length === 3) {
        const [A,B,D] = hull;
        if (dot(perp(sub(B,A)),sub(D,A)) < 0) hull.reverse();
        const ns = normals(hull);
        if (hull.every((p,i) => dot(p,ns[i]) <= 1e-8)) {
          const simplex = hull.slice();
          // EPA uses the outward normal of the nearest edge of the hull.
          for (let j=0; j<32; j++) {
            const edges = normals(hull).map((inside,i) => ({ i, n:mul(inside,-1), depth:-dot(inside,hull[i]) }));
            const edge = edges.reduce((x,y) => x.depth < y.depth ? x : y);
            const point = support(edge.n);
            if (dot(point,edge.n)-edge.depth < 1e-6) return { hit:true, hull, simplex, ...edge, k:k+2, j };
            hull.splice(edge.i+1,0,point);
          }
          break;
        }
      }
      let near = Infinity, feature;
      for (let i=0; i<hull.length; i++) {
        const x=hull[i], y=hull[(i+1)%hull.length], e=sub(y,x);
        const u=clamp(-dot(x,e)/(dot(e,e)||1),0,1), q=mix(x,y,u);
        if (len(q) < near) {
          near=len(q); feature=u===0 ? [x] : u===1 ? [y] : [x,y];
          dir=near < 1e-8 ? perp(e) : mul(q,-1);
        }
      }
      hull.splice(0,hull.length,...feature);
    }
    return { hull, failed:true };
  }
  function polygons(gjkView) {
    return lab('Drag the amber box and change its angle',
      gjkView ? 'Right: every point of one box minus every point of the other. The cross is zero. When it lies inside, the boxes share a point. GJK finds the triangle around it, and EPA grows the outline to the shortest way out. Drag the boxes apart and watch the cross leave.'
        : 'The shortest exit or widest gap chooses the axis. Colored bars show both shadows on that axis. Drag the boxes apart until a gap opens.',
      [range('angle','Rotation',-90,90,34,1,'°')],
      (c,s,p,h) => {
        const a = box(129,155,71,43,-.26);
        const center = s.point ?? [226+55*cos(1.6*s.t),153+38*sin(s.t)];
        const b = box(...center,47,34,p.angle*PI/180);
        const r = gjkView ? gjk(a,b) : sat(a,b);
        const hit = gjkView ? r.hit : r.depth >= 0;
        const result = r.failed ? 'Iteration limit' : hit ? 'Exit ' + r.depth.toFixed(1) + ' px' : 'Separate';
        pair(c,h,[['Convex pair',result],[gjkView ? 'Their difference' : 'Axis projections',
          gjkView ? r.failed ? 'Not sure yet' : hit ? 'Zero inside: touching' : 'Zero outside: apart' : abs(r.depth).toFixed(1) + (hit ? ' px to exit' : ' px gap')]], i => {
          U.gridBg(c,320,h,24);
          if (!i) {
            poly(c,a,C.info); poly(c,b,C.accent); target(c,...center);
            if (hit) arrow(c,...center,...add(center,mul(r.n,r.depth)),C.ink,4);
          } else if (gjkView) {
            const scale = min(.88,132/max(...r.hull.map(len),len(r.v||[1,0])));
            const plot = v => add([160,160],mul(v,scale));
            if (r.simplex) poly(c,r.simplex.map(plot),C.violet);
            poly(c,r.hull.map(plot),hit ? C.good : C.bad);
            if (r.v) circle(c,...plot(r.v),5,C.bad);
            r.hull.forEach(v => circle(c,...plot(v),4,C.ink));
            line(c,[152,160],[168,160]); line(c,[160,152],[160,168]);
            if (hit) arrow(c,160,160,...plot(mul(r.n,r.depth)),C.accent,4);
          } else {
            const origin=[160,160], n=r.n;
            line(c,...[1,-1].map(k => add(origin,mul(n,k*142))),C.mute);
            [a,b].forEach((shape,i) => {
              const color=i ? C.accent : C.info;
              const points=shape.map(v=>add(origin,mul(sub(v,origin),.68)));
              const offset=mul(perp(n), i ? 11 : -11);
              const proj=points.map(v=>add(add(origin,offset),mul(n,dot(sub(v,origin),n))));
              poly(c,points,color,color+'18');
              points.forEach((v,j)=>line(c,v,proj[j],color+'88',1));
              proj.sort((x,y)=>dot(sub(x,y),n));
              line(c,proj[0],proj.at(-1),color,9);
            });
          }
        });
      }, (s,dt,p,m) => { if (down(m)) s.point = [clamp(m.x%320,55,265),clamp(m.y,85,235)]; });
  }
  define('separating-axis', polygons(false));
  define('gjk-epa', polygons(true));

  function sweep(boxes, axis) {
    const active = new Set(), hits = [];
    let tests = 0;
    const ends = boxes.flatMap((b,i)=>[-1,1].map(side=>({ i, side, at:b[axis]+side*b[axis+2] })));
    ends.sort((a,b)=>a.at-b.at || a.side-b.side);
    for (const {i,side} of ends) {
      if (side===1) { active.delete(i); continue; }
      const d=1-axis;
      for (const j of active) {
        tests++;
        if (abs(boxes[i][d]-boxes[j][d]) <= boxes[i][d+2]+boxes[j][d+2]) hits.push([i,j]);
      }
      active.add(i);
    }
    return { hits, tests };
  }
  define('sweep-and-prune',lab('Drag the gold crate across the convoy',
    'Same boxes, two sweep directions. The faint stripes are intervals. Only surviving pairs get a bright outline.',
    [range('n','Crates',6,24,15)],
    (c,s,p,h)=>{
      const boxes=list(p.n,i=>[...(i===0 && s.point ? s.point : [38+(i*137+s.t*25)%550,83+29*sin(i*9+s.t)]),19,16]);
      const results=[0,1].map(axis=>sweep(boxes,axis));
      U.lanes(c,h,results.map(({hits,tests},i)=>({ label:i?'Sweep Y':'Sweep X',verdict:tests+' candidates  ·  '+hits.length+' overlaps' })),
        (ctx,w,hh,i)=>{
          U.field(c,0,28,w,hh-40,{kind:'grass',seed:8});
          const live=new Set(results[i].hits.flat());
          boxes.forEach(([x,y,rx,ry],j)=>{
            c.fillStyle=C.ink+'18';
            if (i) c.fillRect(0,y-ry,w,2*ry);
            else c.fillRect(x-rx,28,2*rx,hh-40);
          });
          boxes.forEach(([x,y,rx,ry],j)=>{
            shape(c,x-rx,y-ry,2*rx,2*ry,j?C.bg2:C.accent,live.has(j)?C.bad:C.ink);
            prop(c,'chest',x,y+12,24);
            if (live.has(j)) circle(c,x,y,6,C.bad);
          });
        });
    },(s,dt,p,m)=>{ if(down(m)) s.point=[clamp(m.x,20,620),clamp(m.y%160,45,130)]; }));

  // Bound the first hit of a swept disk against a second disk.
  function advance(start,end,center,radius,limit) {
    const delta = sub(end,start), speed = len(delta), points=[];
    let t=0;
    for (let k=0; k<limit; k++) {
      const x=add(start,mul(delta,t)), gap=len(sub(x,center))-radius;
      points.push(x);
      if (gap<=.05) return { points,t,status:'Contact' };
      if (!speed || t+gap/speed>1) return { points:[...points,end],t:1,status:'Clear' };
      t+=gap/speed;
    }
    return { points,t,status:'Unresolved' };
  }
  define('conservative-advancement', lab('Drag the purple post into the shot',
    'Each circle marks a safe advance. Reduce the iteration budget near a graze to see why exhaustion must be reported separately.',
    [range('limit','Advance budget',1,40,14),range('r','Puck radius',5,30,18)],
    (c,s,p,h)=>{
      const start=[52,179],end=[591,131],center=s.point??[351,175+58*sin(s.t)];
      const r=advance(start,end,center,51+p.r,p.limit);
      panel(c,h,'Disk sweep  ·  '+r.points.length+' samples',r.status+(r.status==='Contact'?' at '+(100*r.t).toFixed(1)+'%':''),()=>{
        U.gridBg(c,640,h,28);
        line(c,start,end,C.line,3);
        planet(c,...center,51,C.violet); target(c,...center);
        circle(c,...center,51+p.r,null,C.violet);
        r.points.forEach((pt,j)=>{
          circle(c,...pt,p.r,C.info+'18',C.info);
          if(j) line(c,r.points[j-1],pt,C.info);
        });
        const pt=r.points.at(-1);
        planet(c,...pt,p.r,r.status==='Unresolved'?C.bad:C.good);
        if(r.status==='Contact') arrow(c,...pt,...add(pt,mul(unit(sub(pt,center)),46)),C.ink,3);
      });
    },(s,dt,p,m)=>{if(down(m))s.point=[clamp(m.x,150,500),clamp(m.y,83,252)];}));

  // Two perpendicular half-spaces, expanded by the character radius.
  function slide(goal, stop) {
    let x=[120,64], v=sub(goal,x);
    const path=[x];
    for(let k=0;k<3;k++) {
      let t=1, axis=-1;
      [193,229].forEach((edge,i)=>{
        if(v[i]>0 && (edge-x[i])/v[i]<t) { t=(edge-x[i])/v[i]; axis=i; }
      });
      x=add(x,mul(v,t)); path.push(x);
      if(axis<0 || stop) break;
      v=mul(v,1-t); v[axis]=0;
    }
    return path;
  }
  define('kinematic-controller', lab('Drag the destination around either room',
    'Both robots try the same long move to the target behind the wall. Pink stays where it first touched. Green drops only the part that points into the wall and slides on with the rest.',
    [],
    (c,s,p,h)=>{
      const goal=s.point??[285+10*sin(s.t),165+60*sin(s.t*1.6)];
      const paths=[true,false].map(stop=>slide(goal,stop));
      pair(c,h,paths.map((path,i)=>[i?'Collide and slide':'Stop on first contact', round(len(sub(path.at(-1),goal)))+' px from goal']),i=>{
        U.field(c,0,28,320,h-56,{kind:'grass',seed:3});
        U.wall(c,211,28,20,238,C.mute); U.wall(c,0,247,230,20,C.mute);
        target(c,...goal); line(c,paths[i][0],goal,C.line);
        const color=i?C.good:C.bad;
        paths[i].forEach((v,j)=>{ if(j) line(c,paths[i][j-1],v,color,5); });
        const [x,y]=paths[i].at(-1);
        c.globalAlpha=.55; circle(c,x,y,18,C.bg,C.ink); c.globalAlpha=1;
        hero(c,x,y+15,{h:32,color});
      });
    },(s,dt,p,m)=>{if(down(m))s.point=[clamp(m.x%320,22,298),clamp(m.y,50,267)];}));

  // Rigid bodies and contacts.
  function crate(c,x,y,a,w,h,color) {
    c.save(); c.translate(x,y); c.rotate(a);
    shape(c,-w/2,-h/2,w,h,C.bg2,color);
    for(const sign of [-1,1]) line(c,[-w*.39,sign*h*.36],[w*.39,-sign*h*.36],color,4);
    circle(c,0,0,5,C.ink,C.bg);
    c.restore();
  }
  define('rigid-bodies',lab('Drag up or down to choose the hit point',
    'The arrow always delivers 4 N·s to a 2 m wide crate. The lower lane changes only the vertical offset. The dashed line tracks the center. Yellow dots trace one corner.',
    [range('mass','Mass',1,8,2,1,' kg')],
    (c,s,p,h)=>{
      const offset=s.offset??-.55, inertia=p.mass*(4+1.44)/12;
      const v=4/p.mass, t=min(s.t%3,2.5);
      U.lanes(c,h,[0,offset].map((y,i)=>({ label:i?'Off-center kick':'Central kick',verdict:v.toFixed(2)+' m/s  ·  '+(-4*y/inertia).toFixed(2)+' rad/s' })),
        (ctx,w,hh,i)=>{
          outdoors(c,w,145,0,'night');
          const y=i?offset:0, omega=-4*y/inertia, x=115+v*t*44;
          const corner=u=>[115+v*u*44+44*cos(omega*u)+26*sin(omega*u),
            88+44*sin(omega*u)-26*cos(omega*u)];
          c.globalAlpha=.5; crate(c,115,88,0,88,53,C.mute); c.globalAlpha=1;
          c.setLineDash([5,5]); line(c,[115,88],[605,88],C.ink,1); c.setLineDash([]);
          for(let k=0;k<t;k+=.045)circle(c,...corner(k),2,C.yellow);
          crate(c,x,88,omega*t,88,53,i?C.accent:C.info);
          circle(c,...corner(t),5,C.yellow,C.bg);
          arrow(c,12,88+44*y,71,88+44*y,C.good,5);
          circle(c,71,88+44*y,4,C.ink);
          U.tag(c,65,44,abs(y).toFixed(2)+' m',C.good);
          U.tag(c,550,44,(v*t).toFixed(2)+' m traveled',C.ink);
        });
    },(s,dt,p,m)=>{ if(down(m)) { s.offset=clamp((m.y%160-88)/44,-.6,.6); s.t=0; } }));

  function blockFlight(t,friction,bounce,height) {
    const b={ x:48, y:height, vx:167, vy:0, path:[] };
    for(let k=0;k<floor(t*120);k++) {
      b.vy+=520/120; b.x+=b.vx/120; b.y+=b.vy/120;
      if(b.y>=222) {
        const after=b.vy>16 ? -bounce*b.vy : 0;
        b.vx=max(0,b.vx-friction*(b.vy-after));
        b.y=222; b.vy=after;
      }
      if(k%4===0)b.path.push([b.x,b.y]);
    }
    return b;
  }
  define('friction-restitution',lab('Drag vertically to set the release height',
    'Two blocks get the same throw and the same bounce. Only the green one has friction, so each landing takes some of its speed. Set friction to 0 and they move as one. Set the bounce to 0 and both stay down.',
    [range('mu','Friction',0,.8,.18,.01),range('e','Restitution (bounce)',0,1,.72,.01)],
    (c,s,p,h)=>{
      const t=s.t%3.3, blocks=[0,p.mu].map(f=>blockFlight(t,f,p.e,s.height??62));
      panel(c,h,'Same throw, same bounce',round(blocks[1].vx/1.67)+'% of its sideways speed left',()=>{
        outdoors(c,640,239,0,'city');
        blocks.forEach((b,i)=>{
          const color=i?C.good:C.ink; c.globalAlpha=i?1:.45;
          b.path.forEach(v=>circle(c,...v,2.5,color));
          crate(c,b.x,b.y,0,40,34,color); c.globalAlpha=1;
          if(i||b.x-blocks[1].x>95)U.tag(c,b.x,b.y-28,i?'friction '+p.mu.toFixed(2):'no friction',color);
        });
      });
    },(s,dt,p,m)=>{if(down(m)){s.t=0;s.height=clamp(m.y,49,219);}}));

  // A rod with a weight at one end and nothing else: two points that keep their distance and fall.
  const ROD=132, free=a=>{ const pin=[160,61]; return [pin,add(pin,rot([0,ROD],a))].map(x=>({x,old:x})); };
  function fall(ends,h) {
    ends.forEach((b,i)=>{
      const v=mul(sub(b.x,b.old),.998); b.old=b.x; b.x=add(add(b.x,v),[0,900*h*h]);
      const floor=i?269:283; if(b.x[1]>floor){ b.x=[b.x[0],floor]; b.old=[lerp(b.old[0],b.x[0],.2),floor]; }
    });
    const [a,b]=ends, d=sub(b.x,a.x), fix=(1-ROD/(len(d)||1));
    a.x=add(a.x,mul(d,fix*.85)); b.x=sub(b.x,mul(d,fix*.15)); // the weight is the heavy end
  }
  define('physics-joints',lab('Pull a hanging weight and release',
    'Both start as the same rod with the same weight. On the right a hinge holds the top of the rod on the red pin, so the weight can only swing. Pull either weight: the right one follows you only along its arc. The two lines are where the hinge has to stop.',
    [range('limit','Hinge limit',10,90,57,1,'°'),range('drag','Angular damping',0,3,.38,.01)],
    (c,s,p,h)=>{
      pair(c,h,[['No joint','Can move anywhere','nothing ties the rod to the wall, so it falls'],['Hinge joint','Can only turn','one point of the rod has to stay on the pin']],i=>{
        outdoors(c,320,287,0,'night');
        U.wall(c,90,28,140,24);
        const at=a=>add([160,61],rot([0,ROD],a));
        if(i){
          for(const sign of [-1,1])line(c,[160,61],at(sign*p.limit*PI/180),C.mute);
          list(45,k=>circle(c,...at((k/22-1)*p.limit*PI/180),2,C.mute));
        }
        const [top,x]=i?[[160,61],at(s.a)]:s.free.map(b=>b.x);
        line(c,top,x,C.ink,7);
        circle(c,160,61,10,i?C.accent:C.bg2,C.accent);
        planet(c,...x,18,i?C.good:C.bad);
        if(s.drag)target(c,...s.drag);
      });
    },(s,dt,p,m)=>{
      if(!s.mine&&s.t>5){ s.t=0; s.a=-.96; s.v=0; s.free=free(-.96); }
      if(down(m))s.mine=true;
      fixed(s,dt,120,h=>{
        s.drag=down(m)?[clamp(m.x%320,18,302),clamp(m.y,46,269)]:null;
        const lim=p.limit*PI/180;
        s.v+=h*(-8*sin(s.a)-p.drag*s.v);
        if(s.drag) {
          s.a=Math.atan2(160-s.drag[0],max(0,s.drag[1]-61)); s.v=0;
          s.free=free(0).map(b=>({x:add(b.x,sub(s.drag,[160,61+ROD]))})).map(b=>({x:b.x,old:b.x}));
        } else fall(s.free,h);
        s.a+=h*s.v;
        if(abs(s.a)>lim){ s.a=clamp(s.a,-lim,lim); if(s.a*s.v>0)s.v=0; }
      });
    },()=>({t:0,a:-.96,v:0,free:free(-.96)}),
    model('The hinge is solved as one angle, so its pin never opens a gap. A physics engine moves two free bodies and then closes the gap, which is why its joints give a little.')));

  // Connected components of a graph of horizontally sliding carts.
  function groups(n,edges) {
    const remaining=new Set(list(n,i=>i)), result=[];
    while(remaining.size) {
      const group=[remaining.values().next().value]; remaining.delete(group[0]);
      for(const i of group) for(const [a,b] of edges) {
        const j=i===a?b:i===b?a:-1;
        if(remaining.delete(j)) group.push(j);
      }
      result.push(group);
    }
    return result;
  }
  define('simulation-islands',lab('Tap any cart to wake its group',
    'Each cart rides a spring. Links transmit motion. Gray groups have met the quiet-time threshold and skip integration.',
    [toggle('bridge','Connect the two middle carts',false),range('delay','Quiet time',.1,2,.4,.1,' s')],
    (c,s,p,h)=>{
      panel(c,h,s.groups.length+' dynamic islands',s.carts.filter(b=>b.awake).length+' of 8 awake',()=>{
        outdoors(c,640,237,0,'lab');
        const at=i=>[61+i*74,163+s.carts[i].x];
        for(const [a,b] of s.edges)line(c,at(a),at(b),C.accent,7);
        s.carts.forEach((b,i)=>{
          const [x,y]=at(i),color=b.awake?C.good:C.mute;
          for(let j=0;j<8;j++)line(c,[x+6*(-1)**j,lerp(y,237,j/8)],[x-6*(-1)**j,lerp(y,237,(j+1)/8)],C.ink,3);
          crate(c,x,y,0,53,36,color);
          hero(c,x,y-18,{h:36,color,alpha:b.awake?1:.45});
        });
      });
    },(s,dt,p,m)=>{
      s.edges=[[0,1],[1,2],[2,3],[4,5],[5,6],[6,7]];
      if(p.bridge)s.edges.push([3,4]);
      s.groups=groups(8,s.edges);
      if(m.clicked || (!s.manual && s.t>=s.next)) {
        s.manual ||= m.clicked;
        const i=m.clicked?clamp(round((m.x-61)/74),0,7):(s.next/4)%2?6:1;
        Object.assign(s.carts[i],{v:-360,awake:true,idle:0}); s.next+=4;
      }
      fixed(s,dt,120,h=>{
        for(const g of s.groups) {
          if(!g.some(i=>s.carts[i].awake))continue;
          for(const i of g) {
            const b=s.carts[i]; b.v-=h*(65*b.x+4*b.v);
          }
          for(const [i,j] of s.edges) if(g.includes(i)){
            const a=s.carts[i],b=s.carts[j], impulse=180*(b.x-a.x)*h;
            a.v+=impulse;b.v-=impulse;
          }
          for(const i of g) {
            const b=s.carts[i];b.x+=h*b.v;
            b.idle=abs(b.v)<4&&abs(b.x)<.8?b.idle+h:0;
          }
          const awake=g.some(i=>s.carts[i].idle<p.delay);
          for(const i of g)s.carts[i].awake=awake;
        }
      });
    },()=>({t:0,next:0,carts:list(8,()=>({x:0,v:0,idle:10,awake:false}))})));

  // Speeds first, then a separate pass that moves overlapping boxes apart, as in Box2D 2.
  // With that correction in the speeds, a warm start would store it too, and the stack would hop.
  function stackStep(bodies,h,passes,warm) {
    const impulse=(i,d)=>{bodies[i].v+=d; if(i)bodies[i-1].v-=d;};
    const gap=i=>bodies[i].y-(i?bodies[i-1].y+24:0);
    bodies.forEach((b,i)=>{
      b.v-=600*h;
      b.gap=gap(i);
      if(!warm||b.gap>.1)b.lambda=0;
      b.kept=b.lambda;
      impulse(i,b.lambda);
    });
    for(let k=0;k<passes;k++)bodies.forEach((b,i)=>{
      if(b.gap>.1)return;
      const rel=b.v-(i?bodies[i-1].v:0);
      const next=max(0,b.lambda-rel/(i?2:1));
      impulse(i,next-b.lambda); b.lambda=next;
    });
    bodies.forEach(b=>{b.y+=h*b.v;});
    for(let k=0;k<passes;k++)bodies.forEach((b,i)=>{
      const move=max(0,-.6*(gap(i)+.03))/(i?2:1);
      b.y+=move; if(i)bodies[i-1].y-=move;
    });
  }
  define('stacking-stability',lab('Tap to drop the top box',
    'Every crate weighs the same, and both towers get the same passes. A bar is the push under a crate. Green was kept from the last tick, pink had to be found again. On the left the passes start from zero every tick and run out too early, so the tower sinks below the line. Add passes and watch it rise.',
    [range('passes','Passes',2,12,2),{...range('count','Boxes',3,8,7),reset:true}],
    (c,s,p,h)=>{
      pair(c,h,s.stacks.map((bs,i)=>[i?'Warm start: from the last push':'Cold start: from zero',
        'Sinks '+max(0,(p.count-1)*24-bs.at(-1).y).toFixed(1)+' px',
        i?'the last answer is almost right, so a few passes are enough':'the passes run out before the weight is carried down to the floor']),i=>{
        outdoors(c,320,280,0,'lab');
        const y=280-p.count*24;
        line(c,[40,y],[290,y],C.ink);
        U.text(c,i?'kept from last tick':'found every tick',310,y-10,i?C.good:C.bad,12,'right');
        s.stacks[i].forEach((b,j)=>{
          const top=280-b.y-24;
          crate(c,135,top+12,0,82,24,i?C.good:C.bad);
          U.bar(c,190,top+9,100,6,b.lambda/(p.count*10),C.bad);
          c.fillStyle=C.good; c.fillRect(190,top+9,100*min(b.kept,b.lambda)/(p.count*10),6);
        });
      });
    },(s,dt,p,m)=>{
      if(m.clicked) s.stacks.forEach(bs=>{bs.at(-1).y=(bs.length-1)*24+26;bs.at(-1).v=0;});
      fixed(s,dt,60,h=>s.stacks.forEach((bs,i)=>stackStep(bs,h,p.passes,i)));
    },p=>({t:0,stacks:list(2,()=>list(p.count,j=>({y:j*24,v:0,lambda:0,kept:0,gap:0})))}),{h:344}));

  // PBD, XPBD and jelly share prediction and a distance constraint.
  const particle=(x,y,w=1)=>({x:[x,y],v:[0,0],w});
  const link=(a,b)=>({a,b,rest:len(sub(a.x,b.x))});
  function project(edge,alpha,relax=1) {
    const {a,b,rest}=edge, d=sub(a.x,b.x), l=len(d);
    if(l<1e-8 || !a.w&&!b.w)return;
    const dl=(-(l-rest)-alpha*edge.lambda)/(a.w+b.w+alpha)*relax;
    edge.lambda+=dl;
    a.x=add(a.x,mul(d,dl*a.w/l)); b.x=sub(b.x,mul(d,dl*b.w/l));
  }
  const area=([a,b,d])=>dot(perp(sub(b.x,a.x)),sub(d.x,a.x))/2;
  function preserve(cell) {
    const tri=cell.tri;
    const g=tri.map((_,i)=>mul(perp(sub(tri[(i+2)%3].x,tri[(i+1)%3].x)),.5));
    const denom=g.reduce((sum,v,i)=>sum+tri[i].w*dot(v,v),0);
    if(denom<1e-9)return;
    const dl=(cell.rest-area(tri))/denom;
    tri.forEach((p,i)=>{p.x=add(p.x,mul(g[i],dl*p.w));});
  }
  function solve(net,h,opt) {
    const {points,edges,cells=[]}=net;
    for(const p of points) {
      p.old=p.x;
      if(!p.w)continue;
      p.v=add(mul(p.v,Math.exp(-h*opt.drag)),mul(opt.force,h));
      p.x=add(p.x,mul(p.v,h));
    }
    for(const edge of edges)edge.lambda=0;
    for(let k=0;k<opt.passes;k++) {
      for(const edge of edges) project(edge,opt.compliance/(h*h),opt.relax);
      if(opt.volume)for(const cell of cells)preserve(cell);
      if(opt.grab)opt.grab.x=mix(opt.grab.x,opt.goal,.48);
      for(const p of points)if(p.w) p.x=[clamp(p.x[0],12,628),clamp(p.x[1],38,opt.floor)];
    }
    for(const p of points) p.v=mul(sub(p.x,p.old),1/h);
  }
  function grab(s,m) {
    if(!down(m)){s.grab=null;return;}
    s.goal=[clamp(m.x,12,628),clamp(m.y,42,277)];
    const distance=p=>len(sub(p.x,s.goal));
    s.grab??=s.points.filter(p=>p.w).reduce((a,b)=>distance(a)<distance(b)?a:b);
  }
  define('position-based-dynamics',lab('Pull and release either weight',
    'Both springs carry the same weight and should stretch to the dashed ring. PBD corrects again in every pass, so more passes make it stiffer and it stops short. XPBD remembers what it already corrected and reaches the ring with any number of passes. Move the passes to 1 and back.',
    [range('passes','Passes',1,12,5),range('soft','Compliance',.005,.055,.035,.005,' m/N'),range('hz','Tick rate',30,120,60,30,' Hz')],
    (c,s,p,h)=>{
      pair(c,h,s.nets.map(({edges:[e]},i)=>[i?'XPBD':'PBD',
        (len(sub(e.a.x,e.b.x))-e.rest).toFixed(1)+' of '+(981*p.soft).toFixed(1)+' cm']),i=>{
        outdoors(c,320,291,0,'lab');
        const [a,b]=s.nets[i].points;
        circle(c,...a.x,102,null,C.mute);
        c.setLineDash([6,5]); circle(c,...a.x,102+981*p.soft,null,C.ink); c.setLineDash([]);
        line(c,a.x,b.x,i?C.good:C.accent,6);
        planet(c,...a.x,10,C.ink); planet(c,...b.x,19,i?C.good:C.accent);
      });
    },(s,dt,p,m)=>fixed(s,dt,p.hz,h=>{
      s.nets.forEach((net,i)=>{
        const goal=down(m)?[clamp(m.x%320,23,297),clamp(m.y,80,265)]:null;
        solve(net,h,{passes:p.passes,drag:3,force:[0,981],compliance:i?p.soft:0,
          relax:i?1:1/(1+p.soft*60*60),grab:goal&&net.points[1],goal,floor:267});
      });
    }),()=>({t:0,nets:list(2,()=>{
      const a=particle(160,65,0),b=particle(160,167); b.v=[200,0];
      return {points:[a,b],edges:[link(a,b)]};
    })}),{h:350}));

  function jellyMesh() {
    const nx=9, ny=7;
    const points=list(nx*ny,i=>{
      const x=i%nx,y=floor(i/nx);
      return particle(208+x*28,54+y*26);
    });
    const cells=[],edges=[];
    points.forEach((a,i)=>{
      const b=points[i+1],d=points[i+nx],e=points[i+nx+1];
      if(i%nx<nx-1)edges.push(link(a,b));
      if(d)edges.push(link(a,d));
      if(d&&i%nx<nx-1){
        edges.push(link(a,e));
        for(const tri of [[a,b,e],[a,e,d]])cells.push({tri,rest:area(tri)});
      }
    });
    return {points,cells,edges,t:0,nx};
  }
  define('soft-bodies',lab('Grab a corner and squeeze the jelly against the floor',
      'The press squeezes two copies of one 2D mesh. The filled jelly also keeps the area of every triangle, so it bulges out at the sides. The dashed pink outline starts from the same shape at every press and has only the springs: watch how much area it loses. In 3D the same rule keeps the volume.',
      [toggle('brace','Preserve area'),range('passes','Constraint passes',1,9,4)],
      (c,s,p,h)=>{
        const kept=m=>round(100*m.cells.reduce((n,e)=>n+area(e.tri),0)/m.cells.reduce((n,e)=>n+e.rest,0))+'%';
        panel(c,h,p.brace?'Springs and area preservation':'Springs only',
          kept(s)+' of its area left',()=>{
            outdoors(c,640,281,0,'lab');
            for(const x of [185,430]){
              shape(c,x,28,25,s.press-40,C.line);
              shape(c,x+5,28,6,s.press-40,C.mute);
            }
            shape(c,149,s.press-17,342,17,C.accent);
            for(let x=156;x<480;x+=22)line(c,[x,s.press-3],[x+8,s.press-14],C.bg,6);
            U.text(c,'Area left',18,66,C.ink,13);
            U.text(c,kept(s),18,95,C.info,24);
            if(p.brace){
              U.text(c,'Springs only',622,66,C.ink,13,'right');
              U.text(c,kept(s.plain),622,95,C.bad,24,'right');
            }
            ['Shrunk','At rest','Stretched','Inverted'].forEach((label,k)=>{
              circle(c,24,140+k*27,5,[C.violet,C.teal,C.yellow,C.bad][k]);
              U.text(c,label,38,145+k*27,C.ink,13);
            });
            s.cells.forEach(({tri,rest})=>{
              const strain=area(tri)/rest-1;
              const color=strain < -1?C.bad:U.mix(C.teal,strain<0?C.violet:C.yellow,min(1,abs(strain)*4));
              poly(c,tri.map(v=>v.x),color,color+'dc');
            });
            s.edges.forEach(e=>line(c,e.a.x,e.b.x,C.bg+'55',1));
            s.points.forEach((b,i)=>{
              if(i<s.nx||i>=s.points.length-s.nx||i%s.nx===0||i%s.nx===s.nx-1)circle(c,...b.x,3,C.ink,C.bg);
            });
            if(p.brace){
              const {points,nx}=s.plain,rows=points.length/nx;
              const rim=[...list(nx,x=>x),...list(rows-1,y=>(y+2)*nx-1),
                ...list(nx-1,x=>rows*nx-2-x),...list(rows-2,y=>(rows-2-y)*nx)];
              c.beginPath(); rim.forEach(i=>c.lineTo(...points[i].x)); c.closePath();
              c.setLineDash([7,5]); c.lineWidth=3; c.strokeStyle=C.bad; c.stroke(); c.setLineDash([]);
            }
            if(s.grab)target(c,...s.grab.x);
          });
      },(s,dt,p,m)=>{
        grab(s,m);
        fixed(s,dt,90,h=>{
          s.press=68+94*(.5-.5*cos(s.t*2));
          // the springs alone never unfold again, so each press gets a fresh copy
          if(floor(s.t/PI)!==s.round){
            s.round=floor(s.t/PI); s.plain=jellyMesh();
            s.plain.points.forEach((b,i)=>{b.x=s.points[i].x; b.v=s.points[i].v;});
          }
          for(const mesh of [s,s.plain]){
            solve(mesh,h,{passes:p.passes,drag:3,force:[0,680],compliance:.002,
              volume:mesh===s&&p.brace,grab:s.grab&&mesh.points[s.points.indexOf(s.grab)],goal:s.goal,floor:281});
            for(const b of mesh.points)if(b.x[0]>149&&b.x[0]<491&&b.x[1]<s.press){
              b.x[1]=s.press; b.v[1]=max(0,b.v[1]);
            }
          }
        });
      },()=>({...jellyMesh(),plain:jellyMesh()})));

  // Local shoulder and elbow tracks, with keys every 400 ms.
  const waves = [
    [[0,0],[40,12],[55,30],[40,12],[0,0]],
    [[0,0],[80,48],[108,52],[80,48],[0,0]],
  ];
  function sample(keys,u,hold=false) {
    const pos = u*(keys.length-1), i = min(floor(pos),keys.length-2);
    return mix(keys[i], keys[i+1], hold && u<1 ? 0 : pos-i);
  }
  function arm(pose) {
    const at=[287,149], vector=a=>rot([0,58],-a*PI/180);
    const elbow=add(at,vector(pose[0]));
    return [at,elbow,add(elbow,vector(pose[0]+pose[1]))];
  }
  function links(c,points,tint,width=12) {
    points.slice(1).forEach((v,i)=>{
      line(c,points[i],v,C.bg,width+5);
      line(c,points[i],v,tint,width);
    });
    points.forEach((v,i)=>{
      planet(c,...v,width*.8,i===points.length-1?C.accent:C.ink);
      circle(c,...v,width*.28,C.bg);
    });
  }
  define('keyframe-animation',lab('Scrub the timeline or change the high wave weight',
    'An animator set the poses at the large dots. The game works out every small dot between them. Turn on "Hold between keys" and the small dots are gone: the arm jumps from pose to pose. The pale arms are a low and a high wave, and the solid arm is the mix of the two.',
    [toggle('play','Play'),toggle('hold','Hold between keys',false),range('weight','High wave',0,100,65,1,'%')],
    (c,s,p,h)=>{
      const poses=waves.map(clip=>sample(clip,s.u,p.hold));
      const pose=mix(...poses,p.weight/100), from=min(floor(s.u*4),3), share=s.u*4-from;
      const tip=u=>arm(mix(...waves.map(clip=>sample(clip,u,p.hold)),p.weight/100))[2];
      panel(c,h,'5 saved poses, 96 pictures',p.hold?'holds pose '+(from+1):round(100*share)+'% of the way from pose '+(from+1)+' to '+(from+2),()=>{
        outdoors(c,640,257,0,'lab');
        hero(c,247,257,{h:162,color:C.info});
        for(const a of poses){ c.globalAlpha=.32;links(c,arm(a),C.ink,8);c.globalAlpha=1; }
        for(let k=0;k<=96;k++)circle(c,...tip(k/96),2,C.yellow);
        for(let k=0;k<5;k++){circle(c,...tip(k/4),9,C.bg);circle(c,...tip(k/4),7,C.yellow);}
        links(c,arm(pose),C.good,16);
        track(c,s.u,284,4);
      });
    },scrub,()=>({t:0,u:0})));

  function reach(goal,passes,ccd) {
    const base=[66,222], L=59;
    const chain=[base];
    for(const angle of [-1.6,-.7,.35])chain.push(add(chain.at(-1),rot([L,0],angle)));
    const residual=()=>len(sub(goal,chain.at(-1)));
    let iterations=0;
    const place=(a,b)=>add(a,mul(unit(sub(b,a)),L));
    if(len(sub(goal,base))>=3*L) {
      for(let j=1;j<=3;j++)chain[j]=place(chain[j-1],goal);
    } else while(iterations<passes && residual()>.05) {
      iterations++;
      if(ccd){
        for(let i=2;i>=0;i--){
          const a=chain[i], from=sub(chain[3],a), to=sub(goal,a);
          const angle=Math.atan2(dot(perp(from),to),dot(from,to));
          for(let j=i+1;j<=3;j++)chain[j]=add(a,rot(sub(chain[j],a),angle));
        }
      } else {
        chain[3]=goal;
        for(let i=2;i>=0;i--)chain[i]=place(chain[i+1],chain[i]);
        chain[0]=base;
        for(let i=1;i<=3;i++)chain[i]=place(chain[i-1],chain[i]);
      }
    }
    return {chain,iterations,error:residual()};
  }
  define('chain-ik',lab('Drag either target outside the reach arc',
    'The thin chains are the steps of one solve. 0 is the pose it starts from, 1 is the chain after one pass, and the thick chain is the result. The red line is the gap that is left. Raise the pass limit and watch it shrink. Outside the circle the arm is too short, and no pass helps.',
    [range('passes','Pass limit',1,20,2)],
    (c,s,p,h)=>{
      const goal=s.goal??[190+73*cos(1.7*s.t),136+64*sin(2*s.t)];
      const rows=[false,true].map(ccd=>reach(goal,p.passes,ccd));
      pair(c,h,rows.map((r,i)=>[i?'Cyclic coordinate descent':'FABRIK',
        r.iterations+' passes  ·  '+r.error.toFixed(2)+' px short']),i=>{
        outdoors(c,320,248,0,'lab');
        circle(c,66,222,177,null,C.mute);
        U.wall(c,29,222,74,26);
        list(min(rows[i].iterations,5),k=>reach(goal,k,!!i).chain).forEach((chain,k)=>{
          c.globalAlpha=.55;chain.slice(1).forEach((v,j)=>line(c,chain[j],v,C.ink,2));c.globalAlpha=1;
          U.tag(c,...add(chain[3],[0,-8]),''+k,C.ink);
        });
        links(c,rows[i].chain,i?C.violet:C.teal);
        line(c,rows[i].chain[3],goal,C.bad,3); target(c,...goal);
      });
    },(s,dt,p,m)=>{if(down(m))s.goal=[clamp(m.x%320,18,302),clamp(m.y,43,269)];}));

  // Rigid transforms use scalar-first quaternions. The dual part is t*q/2.
  const qmul=([w,x,y,z],[a,b,d,e])=>[
    w*a-x*b-y*d-z*e,w*b+x*a+y*e-z*d,w*d-x*e+y*a+z*b,w*e+x*d-y*b+z*a];
  const conjugate=([w,x,y,z])=>[w,-x,-y,-z];
  const qdot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const scaleQ=(q,k)=>q.map(x=>x*k);
  const blendQ=(a,b,u)=>a.map((v,i)=>lerp(v,b[i],u));
  const dual=(q,t)=>[q,scaleQ(qmul([0,...t],q),.5)];
  function blendRigid(a,b,u){
    if(qdot(a[0],b[0])<0)b=b.map(q=>scaleQ(q,-1));
    const real=blendQ(a[0],b[0],u), mag=hypot(...real);
    if(mag<1e-9)return a;
    const r=scaleQ(real,1/mag), d=scaleQ(blendQ(a[1],b[1],u),1/mag);
    const parallel=qdot(r,d);
    return [r,d.map((v,i)=>v-parallel*r[i])];
  }
  function transform([q,d],point){
    const inv=conjugate(q), t=qmul(d,inv);
    return qmul(qmul(q,[0,...point]),inv).map((v,i)=>v+2*t[i]).slice(1);
  }
  function sleeve(twist,rise,flip,dqs){
    const a=dual([1,0,0,0],[0,0,0]);
    const b=dual([cos(twist/2),sin(twist/2),0,0],[0,rise,0]).map(q=>scaleQ(q,flip?-1:1));
    const rings=list(17,i=>{
      const u=i/16, pose=blendRigid(a,b,u);
      return list(20,j=>{
        const angle=j*PI/10,v=[218*(u-.5),57*cos(angle),57*sin(angle)];
        return dqs?transform(pose,v):blendQ(transform(a,v),transform(b,v),u);
      });
    });
    const radius=hypot(...rings[8][0].map((v,i)=>v-rings[8][10][i]))/2;
    const faces=[];
    for(let i=0;i<16;i++)for(let j=0;j<20;j++){
      const k=(j+1)%20, vs=[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]];
      faces.push({vs,j,i,z:vs.reduce((sum,[x,y,z])=>sum+z-.21*x,0)});
    }
    return {faces:faces.sort((a,b)=>a.z-b.z),radius};
  }
  define('dual-quaternion-skinning',lab('Drag horizontally to twist the sleeve',
    'Each ring uses the same two bone weights in both meshes. The red seam follows the middle ring. Flipping both quaternion signs should leave the image unchanged.',
    [toggle('flip','Negate wrist quaternion',false),range('rise','Wrist offset',-36,36,-20,1,' px')],
    (c,s,p,h)=>{
      const angle=s.twist??min(180,112*(1-cos(s.t*1.45)));
      const rows=[false,true].map(dqs=>sleeve(angle*PI/180,p.rise,p.flip,dqs));
      pair(c,h,rows.map((row,i)=>[i?'Dual quaternion':'Linear blend',
        round(angle)+'° twist  ·  '+row.radius.toFixed(1)+' px radius']),i=>{
        U.gridBg(c,320,h,24);
        const project=([x,y,z])=>[160+x+.21*z,160+y+.11*x];
        for(const f of rows[i].faces){
          const color=f.i===8?C.accent:(f.j%5===0?C.ink:i?C.teal:C.violet);
          poly(c,f.vs.map(project),C.bg2,color);
        }
      });
    },(s,dt,p,m)=>{if(down(m))s.twist=clamp(m.x*180/640,0,180);}));

  // Uniform range reduction, bit packing and decoding of a single angle track.
  const attack=list(61,i=>.22+2.27*sin(PI*i/60)**2);
  function codec(keys,bits){
    const lo=min(...keys),hi=max(...keys), levels=2**bits-1;
    const bytes=new Uint8Array(Math.ceil(keys.length*bits/8));
    let pos=0;
    for(const a of keys){
      const q=round(levels*(a-lo)/(hi-lo||1));
      for(let j=0;j<bits;j++,pos++)bytes[pos>>3]|=((q>>j)&1)<<(pos%8);
    }
    pos=0;
    const decoded=keys.map(()=>{
      let q=0;
      for(let j=0;j<bits;j++,pos++)q|=((bytes[pos>>3]>>(pos%8))&1)<<j;
      return lerp(lo,hi,q/levels);
    });
    return {bytes,decoded};
  }
  function blade(c,angle,length,color){
    const base=[242,172], point=d=>add(base,rot([0,d],-angle));
    line(c,point(-18),point(27),C.bg,11);
    line(c,point(15),point(length),color,9);
    line(c,point(15),point(length),C.ink,2);
    const cross=rot([15,0],-angle);
    line(c,add(point(23),cross),sub(point(23),cross),C.accent,6);
    circle(c,...base,8,C.ink,C.bg);
    return point(length);
  }
  define('animation-compression',lab('Scrub the strike to inspect the decoded blade',
    'White dots follow the original tip. The other dots are decoded samples. Payload counts the packed keys alone. Each meter spans 80 pixels.',
    [toggle('play','Play'),range('bits','Bits per key',2,14,3),range('length','Blade length',.5,1.5,1.35,.05,' m')],
    (c,s,p,h)=>{
      const {bytes,decoded}=codec(attack,p.bits), L=p.length*80;
      const errors=attack.map((a,i)=>2000*p.length*abs(sin((a-decoded[i])/2)));
      const j=round(s.u*60);
      panel(c,h,bytes.length+' B for 61 keys  ·  float32 244 B',round(errors[j])+' mm now  ·  '+max(...errors).toFixed(2)+' mm peak',()=>{
        outdoors(c,640,264,0,'night');
        hero(c,205,264,{h:130,color:C.info});
        [attack,decoded].forEach((keys,i)=>{
          const color=i?C.accent:C.ink;
          for(const a of keys)circle(c,...add([242,172],rot([0,L],-a)),i?4:2,color);
          c.globalAlpha=i?1:.48;blade(c,keys[j],L,color);c.globalAlpha=1;
        });
        U.text(c,'how far the tip is off',410,256,C.ink,11);
        errors.forEach((e,i)=>U.bar(c,410+3*i,241,2,1,1,C.line));
        errors.forEach((e,i)=>{
          const height=e*.12;
          c.fillStyle=i===j?C.ink:C.accent;c.fillRect(410+i*3,240-height,2,height);
        });
        track(c,s.u,288,12);
      });
    },scrub,()=>({t:0,u:0})));

  // Cubic Hermite offset in radians, sampled with its time derivative.
  function swing(t,high){
    return [(high?2.1:.54)+.29*sin(t*4),1.16*cos(t*4)];
  }
  function corrected(s){
    const [angle,velocity]=swing(s.t,s.high);
    const u=clamp((s.t-s.start)/s.duration,0,1), a=s.offset, b=s.speed*s.duration;
    return [angle+(1-u)**2*(a+(2*a+b)*u),
      velocity+(6*u*(u-1)*a+(3*u*u-4*u+1)*b)/s.duration];
  }
  define('inertialization',lab('Tap repeatedly to interrupt a blend',
    'Both arms change to the new clip at the same moment. The left one is there at once, so it jumps. The pale arm on the right is the new clip, and the green arm starts where the old one was and closes the distance. The dots trace the last half second.',
    [range('duration','Correction',.1,1.5,.75,.05,' s')],
    (c,s,p,h)=>{
      const poses=[swing(s.t,s.high),corrected(s)];
      const left=1-clamp((s.t-s.start)/s.duration,0,1);
      pair(c,h,[['Hard cut','jumped '+round(s.jump)+'° in one frame'],['New clip plus a fading offset','no jump  ·  '+round(100*left)+'% of the time left']],i=>{
        outdoors(c,320,258,0,'lab');
        const color=i?C.good:C.bad;
        hero(c,86,258,{h:149,color});
        s.paths[i].forEach(a=>circle(c,...add([125,165],rot([0,105],-a)),3,color));
        const pose=a=>[[125,165],...[52,105].map(l=>add([125,165],rot([0,l],-a)))];
        if(i&&left){c.globalAlpha=.4;links(c,pose(poses[0][0]),C.ink,8);c.globalAlpha=1;}
        links(c,pose(poses[i][0]),color);
        if(i)U.bar(c,36,272,248,6,1-(s.t-s.start)/s.duration,C.good);
      });
    },(s,dt,p,m)=>{
      if(m.clicked||s.t>=s.next){
        const [a,v]=corrected(s), [cut]=swing(s.t,s.high);
        s.high=!s.high;
        const [a1,v1]=swing(s.t,s.high);
        Object.assign(s,{jump:abs(a1-cut)*180/PI,start:s.t,duration:p.duration,offset:a-a1,speed:v-v1,next:s.t+1.8});
      }
      [swing(s.t,s.high),corrected(s)].forEach(([a],i)=>{
        s.paths[i].push(a); if(s.paths[i].length>30)s.paths[i].shift();
      });
    },()=>({t:0,high:false,next:.35,start:0,duration:1,offset:0,speed:0,jump:0,paths:[[],[]]})));

  // Fit output weights of a Gaussian radial basis network by ridge regression.
  // All three networks train once, on synthetic strides from 1 to 3 m/s.
  const distance2=(a,b)=>a.reduce((sum,x,i)=>sum+(x-b[i])**2,0);
  function fit(inputs,outputs){
    const centers=inputs.filter((_,i)=>i%3===0);
    const basis=x=>centers.map(v=>Math.exp(-.66*distance2(x,v)));
    const features=inputs.map(basis), n=centers.length;
    const system=list(n,i=>list(n+outputs[0].length,j=>
      features.reduce((sum,f,k)=>sum+f[i]*(j<n?f[j]:outputs[k][j-n]),i===j?.001:0)));
    // The positive ridge makes the Gram matrix positive definite.
    for(let i=0;i<n;i++){
      const pivot=system[i][i];
      system[i]=system[i].map(x=>x/pivot);
      system.forEach((row,j)=>{
        if(i!==j){
          const scale=row[i];
          for(let k=i;k<row.length;k++)row[k]-=scale*system[i][k];
        }
      });
    }
    return x=>{
      const hidden=basis(x);
      return outputs[0].map((_,j)=>hidden.reduce((sum,f,i)=>sum+f*system[i][n+j],0));
    };
  }
  const stride=(v,a)=>[v-2,cos(a),sin(a)];
  const phaseStep=v=>(3+v)/30;
  function trainGait(){
    const samples=list(90,i=>{
      const v=1+floor(i/18)*.5,a=2*PI*(i%18)/18;
      const encode=t=>[v-2,cos(t),sin(t),v*sin(2*t)/3];
      const state=encode(a), next=encode(a+phaseStep(v));
      return {query:stride(v,a),state,delta:next.map((x,j)=>x-state[j]),
        feet:[v*15*cos(a),24*max(0,sin(a)),-v*15*cos(a),24*max(0,-sin(a))]};
    });
    const states=samples.map(row=>row.state);
    return {samples,project:fit(samples.map(row=>row.query),states),
      step:fit(states,samples.map(row=>row.delta)),decode:fit(states,samples.map(row=>row.feet))};
  }
  let gait;
  function walker(c,feet,color){
    const hip=[160,174];
    for(const j of [0,2]){
      const ankle=[160+feet[j],251-feet[j+1]], d=sub(ankle,hip);
      const knee=add(mix(hip,ankle,.5),mul(unit(perp(d)),-Math.sqrt(max(0,46**2-dot(d,d)/4))));
      links(c,[hip,knee,ankle],j?color:C.mute,10);
      shape(c,ankle[0]-7,ankle[1]-4,24,10,C.ink);
    }
    shape(c,142,121,36,56,color,C.bg);
    shape(c,137,85,51,42,C.ink,C.bg);
    shape(c,148,94,39,22,C.bg);
    for(const x of [158,175])shape(c,x,99,5,11,color);
  }
  define('learned-motion-matching',lab('Drag to change speed, including beyond 3 m/s',
    'The left side keeps all 90 recordings and searches for the nearest one, which lights up. The right side has no recordings. Project turns the speed into a state, step moves the state on, decode turns it into feet. The red rings are the recorded feet. Reproject less often, or drag past 3 m/s, and the feet leave the rings.',
    [range('period','Reproject every',1,100,30,1,' ticks')],
    (c,s,p,h)=>{
      const feet=gait.decode(s.state), ref=s.nearest.feet;
      const error=max(...[0,2].map(j=>hypot(feet[j]-ref[j],feet[j+1]-ref[j+1])));
      pair(c,h,[['Search 90 recordings',s.speed.toFixed(1)+' m/s  ·  '+(s.speed>3?'outside training':'in range')],
        ['Three networks, no recordings','feet '+error.toFixed(1)+' px off after '+s.age+' steps']],i=>{
          outdoors(c,320,257,s.distance,'city');
          for(let k=0;k<8;k++)shape(c,k*48-s.distance%48,262,22,4,C.mute);
          walker(c,i?feet:ref,i?C.good:C.info);
          if(i)for(const j of [0,2])circle(c,160+ref[j],251-ref[j+1],11,null,C.accent);
          shape(c,24,36,272,34,C.bg);
          if(i)['project','step','decode'].forEach((name,k)=>{
            const on=k===2||(k?s.age>0:s.age<6);
            shape(c,30+k*89,41,82,24,on?C.good:C.bg2);U.text(c,name,71+k*89,57,on?C.bg:C.mute,12,'center');
          });
          else gait.samples.forEach((row,k)=>{
            const on=row===s.nearest, x=34+(k%18)*14.2, y=40+floor(k/18)*5.6;
            c.fillStyle=on?C.yellow:C.info+'88';c.fillRect(x-(on?2:0),y-(on?2:0),on?14:10,on?8:3.6);
          });
          U.bar(c,34,280,252,5,(s.speed-1)/3,s.speed>3?C.bad:C.good);
        });
    },(s,dt,p,m)=>{
      if(down(m))s.manual=1+3*clamp(m.x/640,0,1);
      s.speed=s.manual??2.45+1.2*sin(s.t*1.4);
      const query=()=>stride(s.speed,s.phase);
      fixed(s,dt,30,()=>{
        s.phase+=phaseStep(s.speed);s.distance+=s.speed*2;
        if(!s.state||s.age+1>=p.period){s.state=gait.project(query());s.age=0;}
        else {
          const delta=gait.step(s.state);
          s.state=s.state.map((v,i)=>v+delta[i]);s.age++;
        }
      });
      const q=query();
      s.state??=gait.project(q);
      s.nearest=gait.samples.reduce((a,b)=>distance2(q,a.query)<distance2(q,b.query)?a:b);
    },()=>{gait??=trainGait();return {t:0,phase:0,distance:0,age:0};},
    model('Three small radial basis networks fit synthetic planar strides. The state includes a hand-designed gait feature. The paper trains larger networks on capture data with a learned latent code.')));

  // Route two bindings into one action. The pointer pads can latch for touch.
  define('input-actions',lab('Tap each pad to toggle it, or hold Space and X',
    'Both robots get the same two buttons. Hold the left one down, then the right one as well, and count the jumps.',
    [toggle('bind','Bind the second pad to jump')],
    (c,s,p,h)=>{
      U.lanes(c,h,s.lanes.map((a,i)=>({label:i?'both buttons mean one action: jump':'every button makes him jump',good:!!i,verdict:a.count+(a.count===1?' jump':' jumps'),
        caption:i?'he jumps when the first button goes down, and the second adds nothing':'the second button starts another jump, although the first is still down'})),
        (ctx,w,hh,i)=>{
          outdoors(c,w,138);
          const a=s.lanes[i];
          hero(c,320,138-61*max(0,1-(a.time*4-1)**2),{h:42,color:i?C.good:C.bad,air:a.time<.5});
          for(const j of [0,1]){
            const x=j?513:127, color=j?C.violet:C.info;
            const y=s.held[j]?103:89;
            shape(c,x-50,110,100,16,C.bg);
            shape(c,x-44,y,88,113-y,s.held[j]?color:C.mute,C.bg2);
            if(!j||p.bind)arrow(c,x,y-5,x,y-32,color,4);
            else line(c,[x-12,y-15],[x+12,y-15],C.mute,4);
            U.text(c,s.held[j]?'held':j?'button 2':'button 1',x,142,C.ink,12,'center');
          }
        });
    },(s,dt,p,m,input)=>{
      if(m.clicked||input.pressed.size){
        if(!s.manual){s.held=[false,false];s.lanes.forEach(a=>{a.count=0;a.time=1;});}
        s.manual=true;
        if(m.clicked)s.pad[+(m.x>=320)]=!s.pad[+(m.x>=320)];
      }
      const u=s.t%2.8;
      const held=s.manual?['Space','KeyX'].map((k,i)=>s.pad[i]||input.keys.has(k)||input.pressed.has(k))
        :[u>.3&&u<1.6,u>.95&&u<2.2];
      const mapped=held.map((v,j)=>v&&(!j||p.bind));
      const old=s.held.map((v,j)=>v&&(!j||p.bind));
      const edges=[mapped.filter((v,i)=>v&&!old[i]).length,+(mapped.some(Boolean)&&!old.some(Boolean))];
      s.lanes.forEach((a,i)=>{a.count+=edges[i];a.time=edges[i]?0:a.time+dt;});
      s.held=held;
    },()=>({t:0,pad:[false,false],held:[false,false],lanes:list(2,()=>({count:0,time:1}))})));

  define('camera-system',lab('Drag the runner across the flag and back',
    'Past the flag, the shot of the boss becomes more important than the shot that follows the runner. The upper camera jumps to it. The lower one moves over, and when you turn back halfway it starts from the picture you see. The bar shows how far the move is.',
    [range('duration','Blend time',.1,2,1,.1,' s'),range('priority','Boss priority',5,25,20)],
    (c,s,p,h)=>{
      const views=[s.winner.x,s.camera];
      U.lanes(c,h,views.map((x,i)=>({label:i?'move over to the new shot':'cut to the new shot',good:!!i,verdict:s.winner.id?'the boss has the camera':'the runner has the camera'})),
        (ctx,w,hh,i)=>{
          const x=views[i];
          outdoors(c,640,131,x,'night');
          for(let j=0;j<10;j++)prop(c,'tree',100*j-x,131,62);
          prop(c,'flag',425-x,131,71);
          hero(c,762-x,131,{h:88,kind:'brute',face:-1,color:C.bad});
          hero(c,s.x-x,131,{h:45,run:s.x*.07,color:C.good});
          if(i)U.bar(c,16,138,608,6,s.u,C.accent);
        });
    },(s,dt,p,m)=>{
      s.x=down(m)?clamp(m.x+85,85,725):425-265*cos(1.6*s.t);
      const shots=[{id:0,name:'Follow',x:s.x-220,priority:10}];
      if(s.x>=425)shots.push({id:1,name:'Boss',x:290,priority:p.priority});
      const winner=shots.sort((a,b)=>b.priority-a.priority||a.id-b.id)[0];
      if(s.winner?.id!==winner.id){s.from=s.camera??winner.x;s.elapsed=0;}
      s.winner=winner;s.elapsed+=dt;s.u=min(1,s.elapsed/p.duration);
      s.camera=lerp(s.from,winner.x,s.u*s.u*(3-2*s.u));
    }));

  // Keep fixtures serialized. Publish only a validated candidate.
  const catalog=['shield','potion','sword'];
  const today=['sword','shield','potion'];
  function migrate(bytes){
    let item=JSON.parse(bytes);
    if(item.version===1)item={version:2,key:catalog[item.slot]};
    if(item.version===2)item={...item,version:3,count:1};
    if(item.version!==3||!today.includes(item.key)||!Number.isSafeInteger(item.count)||item.count<0)
      return null;
    return item;
  }
  function icon(c,x,y,key,color){
    if(key==='sword'){
      line(c,[x-17,y+18],[x+23,y-22],color,9);
      line(c,[x-23,y+3],[x-4,y+22],C.accent,7);
    } else if(key==='potion'){
      shape(c,x-7,y-27,14,29,C.ink);
      planet(c,x,y+5,20,C.pink);
    } else if(key==='shield'){
      poly(c,[[x-21,y-22],[x+21,y-22],[x+18,y+9],[x,y+26],[x-18,y+9]],C.ink,color);
      line(c,[x,y-18],[x,y+19],C.accent,6);
    } else {
      for(const k of [-1,1])line(c,[x-15,y-15*k],[x+15,y+15*k],C.bad,6);
    }
  }
  define('save-migrations',lab('Tap an inventory slot to load it after a patch',
    'The save holds a number, and the item list was sorted after the player saved. Compare the three rows: the middle one should show the same item as the top one.',
    [option('version','Fixture',['v1 slot','v2 key','v3 zero count','v4 unknown','Bad slot'])],
    (c,s,p,h)=>{
      const slot=s.slot??[2,1,0][floor(s.t/2)%3];
      const bytes=JSON.stringify([{version:1,slot},{version:2,key:catalog[slot]},
        {version:3,key:catalog[slot],count:0},{version:4,slot},{version:1,slot:9}]
        [['v1 slot','v2 key','v3 zero count','v4 unknown','Bad slot'].indexOf(p.version)]);
      const raw=JSON.parse(bytes), migrated=migrate(bytes);
      const naive={key:raw.key??today[raw.slot],count:raw.count||1};
      const rows=[{key:catalog[slot]},naive,migrated];
      U.lanes(c,h,rows.map((a,i)=>({label:['what the player saved','looked up in today’s list','turned into a name first'][i],good:[null,false,true][i],
        caption:['in the old list, every item had this place','the list was sorted since, so the same number means another item','the old list says which item the number meant, and the name keeps its meaning'][i],
        verdict:i===0?'saved as number '+(raw.slot??slot):a?.key?a.key+' × '+a.count:i===1?'Invalid item':'Rejected  ·  bytes preserved',
        verdictGood:i===0?null:i===2||!!migrated&&a.key===migrated.key&&a.count===migrated.count})),
        (ctx,w,hh,i)=>{
          U.gridBg(c,w,hh,24);
          const keys=i?today:catalog;
          keys.forEach((name,j)=>{
            const x=109+211*j, selected=name===rows[i]?.key;
            shape(c,x-92,35,184,65,selected?C.line:C.bg2,selected?C.accent:C.grid);
            c.globalAlpha=selected?1:.26;icon(c,x,68,name,C.info);c.globalAlpha=1;
          });
          if(i&&!rows[i]?.key)icon(c,320,68,null);
        });
    },(s,dt,p,m)=>{if(m.clicked)s.slot=clamp(floor(m.x*3/640),0,2);},tick,{h:360}));

  const patrol=[['MOVE',1],['WAIT',2],['MOVE',-1],['WAIT',2],['JUMP',0]];
  function dispatch(actor,code,budget){
    actor.used=0;
    if(actor.wait>0){actor.wait--;return 'Waiting';}
    while(actor.used<budget){
      const instruction=code[actor.pc];
      if(!instruction)return 'Invalid PC';
      const [op,arg]=instruction;
      actor.used++;actor.pc++;
      if(op==='MOVE'){actor.dir=arg;actor.x+=arg*32;}
      else if(op==='WAIT'){actor.wait=arg;return 'Yield';}
      else if(op==='JUMP'){
        if(!Number.isInteger(arg)||arg<0||arg>=code.length)return 'Invalid target';
        actor.pc=arg;
      } else return 'Invalid opcode';
    }
    return 'Budget exhausted';
  }
  define('script-vm',lab('Tap to toggle a self-jump in the upper patrol',
    'Each block is one instruction, and the outlined one comes next. Both guards share the list, but each keeps its own place in it. When the upper jump turns pink it leads back to itself: that guard is stuck, and the lower one walks on.',
    [range('budget','Instructions per tick',1,12,4),range('hz','Tick rate',1,12,4,1,' Hz')],
    (c,s,p,h)=>{
      U.lanes(c,h,s.guards.map((a,i)=>{
        const stuck=a.status==='Budget exhausted',broken=!i&&s.loop;
        return {label:broken?'this script jumps to itself forever':'this script is right',good:!broken,
          verdict:stuck?'stopped after '+a.used+' instructions':a.status==='Waiting'?'waits, and reads nothing':'read '+a.used+' and then paused',verdictGood:!stuck,
          caption:broken?'without the limit of '+p.budget+' per tick, this loop would freeze the whole game':'at a wait the guard stops reading, and later goes on from the same block'};
      }),
        (ctx,w,hh,i)=>{
          const a=s.guards[i];
          outdoors(c,640,135,0,'night');U.wall(c,348,39,30,96);
          hero(c,a.x,135,{h:62,color:i?C.good:C.info,face:a.dir});
          shape(c,394,44,236,80,C.bg);
          patrol.forEach(([op],j)=>{
            const color=op==='MOVE'?C.info:op==='WAIT'?C.violet:!i&&s.loop?C.bad:C.good;
            const x=403+44*j;
            if(a.pc===j)shape(c,x-4,62,42,56,C.accent);
            shape(c,x,66,34,48,C.bg2);
            if(op==='WAIT')for(const d of [11,21])shape(c,x+d,78,5,24,color);
            else if(op==='MOVE')arrow(c,x+17-11*patrol[j][1],90,x+17+11*patrol[j][1],90,color,4);
            else {circle(c,x+17,90,10,null,color);arrow(c,x+25,84,x+14,80,color,3);}
            U.text(c,op.toLowerCase(),x+17,58,C.ink,11,'center');
          });
        });
    },(s,dt,p,m)=>{
      if(m.clicked){s.loop=!s.loop;s.manual=true;}
      if(!s.manual)s.loop=s.t%6>1.7;
      fixed(s,dt,p.hz,()=>s.guards.forEach((a,i)=>{
        const code=!i&&s.loop?[...patrol.slice(0,4),['JUMP',4]]:patrol;
        a.status=dispatch(a,code,p.budget);
      }));
    },()=>({t:0,guards:list(2,i=>({pc:0,x:184,dir:1,wait:i,used:0,status:'Ready'}))})));
})();
