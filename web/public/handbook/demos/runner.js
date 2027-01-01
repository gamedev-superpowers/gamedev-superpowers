// Mounts a demo into an element: canvas + sliders, runs only while visible.
(() => {
  const { U, defs } = window.Demo;
  const ICONS = {
    pause: 'M5.5 3.5v9M10.5 3.5v9',
    play: 'M5 3l8 5-8 5z',
    restart: 'M12.5 9A4.7 4.7 0 1 1 11.5 4.7M12 2v3.2H8.8',
    expand: 'M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5l-4 4M2.5 13.5l4-4',
    collapse: 'M13.5 6.5h-4v-4M2.5 9.5h4v4M9.5 6.5l4-4M6.5 9.5l-4 4',
    pad: 'M4.5 5h7a3 3 0 0 1 3 3v.5a2.5 2.5 0 0 1-4.6 1.3L9.3 9H6.7l-.6.8A2.5 2.5 0 0 1 1.5 8.5V8a3 3 0 0 1 3-3zM4.5 7v2M3.5 8h2M11 7.5h.01M12 8.5h.01',
  };
  // Caption colours come from the demo palette. They reach the page through one shared
  // constructable stylesheet (a rule per colour), never through inline style.
  const toneSheet = typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document ? new CSSStyleSheet() : null;
  if (toneSheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets, toneSheet];
  const tones = new Map();
  function toneId(color) {
    if (!color || !toneSheet || !CSS.supports('color', color)) return '';
    if (!tones.has(color)) {
      const id = `t${tones.size}`;
      tones.set(color, id);
      toneSheet.insertRule(`[data-tone="${id}"] { --tone: ${color}; }`, toneSheet.cssRules.length);
    }
    return tones.get(color);
  }
  const icon = (name) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
  // How real a demo is, so a teaching model is never mistaken for a measurement of real hardware.
  const FIDELITY = {
    'live-gpu': ['Live GPU', 'Rendered or computed by your GPU right now'],
    'live-sim': ['Interactive', 'The simulation runs in this tab and answers to the controls below it'],
    playable: ['Interactive', 'The simulation runs in this tab and you can take control of it'],
    model: ['Conceptual model', 'A teaching model of the idea, not a benchmark of real hardware'],
  };
  // explicit def.fidelity wins; otherwise playable demos are 'playable' and the rest 'live-sim'
  const fidelityOf = (def) => (def && FIDELITY[def.fidelity] ? def.fidelity : def?.play ? 'playable' : 'live-sim');
  const esc = (text) => String(text).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const tuned = {}; // slug -> current param values (shared with the agent brief)
  const io = new IntersectionObserver((es) => es.forEach((e) => { e.target._demo && (e.target._demo.visible = e.isIntersecting); }), { rootMargin: '100px' });

  function fmt(p, v) { return p.fmt ? p.fmt(v) : p.type === 'bool' ? (v ? 'on' : 'off') : p.type === 'select' ? v : `${+v.toFixed(3)}${p.unit || ''}`; }

  function mount(host, slug) {
    const def = defs[slug]; if (!def) return null;
    const H = def.h || 300;
    const P = tuned[slug] ? { ...tuned[slug] } : Object.fromEntries(def.params.map((p) => [p.k, p.v]));
    def.prepare?.(P);
    tuned[slug] = P;
    const fidelity = fidelityOf(def), [fidelityLabel, fidelityTitle] = FIDELITY[fidelity];
    if (def.play) host.dataset.tap = def.play.tap; // demo.css lets a finger steer these instead of scrolling the page
    const playable = Boolean(def.play);
    // A page can show a demo as something to watch. Playing it is then an offer, not the point.
    const takeOver = 'watch' in host.dataset ? 'Play it yourself' : 'Take control';
    host.classList.toggle('is-playable', playable);
    host.innerHTML = `<div class="demo-stage">
        <canvas width="${U.W}" height="${H}" tabindex="0"></canvas>
        ${playable ? `<p class="demo-turn" aria-hidden="true">Your turn: ${esc(def.play.controls)}</p>` : ''}
        <div class="demo-views" role="group" aria-label="Pause one part" hidden></div>
      </div>
      ${def.duration ? `<label class="demo-scrub">Time <input type="range" min="0" max="${def.duration}" step="0.01" value="0"><output></output></label>` : ''}
      <div class="demo-bar">
        <button type="button" class="demo-pause" data-a="pause"></button>
        <button type="button" class="icon-button" data-a="reset" aria-label="Restart">${icon('restart')}</button>
        ${playable ? `<button type="button" class="demo-mode" data-a="mode" aria-pressed="false">${icon('pad')}<span data-mode-label>${takeOver}</span></button>` : def.tip ? `<p class="demo-tip">${def.tip}</p>` : ''}
        <span class="demo-spacer"></span>
        <span class="demo-fidelity" data-fidelity="${fidelity}" title="${esc(fidelityTitle)}">${fidelityLabel}</span>
        <details class="demo-more"><summary>Options</summary><div>
          <label>Speed <select class="field" aria-label="Playback speed"><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1×</option></select></label>
          <button type="button" class="quiet" data-a="step">Step one frame</button>
          <button type="button" class="quiet" data-a="defaults">Default values</button></div></details>
        <button type="button" class="icon-button" data-a="expand" aria-label="Full window">${icon('expand')}</button>
      </div>
      <ul class="demo-captions" aria-label="What each view shows"></ul>
      <div class="demo-params"></div>
      <details class="demo-help"><summary>What you are looking at</summary><p class="demo-hint">${def.hint || ''}</p>${def.modelNote ? `<p class="demo-note" data-fidelity="${fidelity}"><b>${fidelityLabel}:</b> ${esc(def.modelNote)}</p>` : ''}</details>`;
    const canvas = host.querySelector('canvas'), page = canvas.getContext('2d');
    // On a phone a split demo draws on a sheet of its own, and its views are laid out on the canvas from there.
    const phone = window.Demo.phone, type = phone.type(page);
    let ctx = page, words = type, plan = null, pieces = null, sheet = null, split = -1;
    let sc = 1; // the canvas keeps the demo's aspect ratio through its width and height attributes
    // render at the size the canvas is shown at (times the screen's pixel ratio), so text and lines stay sharp when it is stretched
    const width = () => canvas.clientWidth || U.W;
    const narrow = () => width() < phone.WIDTH && matchMedia('(width < 44rem)').matches;
    const fit = () => {
      const ratio = window.devicePixelRatio || 1;
      if (plan && !narrow()) { apart(null); split = -1; }
      sc = Math.min(3, (width() * ratio * (plan?.zoom || 1)) / U.W);
      const w = Math.round(U.W * sc), h = Math.round(H * sc), { canvas: paper } = ctx;
      if (paper.width !== w || paper.height !== h) { paper.width = w; paper.height = h; }
    };
    function apart(next) {
      plan = next; pieces = null;
      if (plan && !sheet) {
        const paper = document.createElement('canvas');
        paper.closest = (selector) => canvas.closest(selector);
        sheet = { ctx: paper.getContext('2d') };
        sheet.words = phone.type(sheet.ctx);
      }
      if (plan) type.begin(1, 1, H);
      ctx = plan ? sheet.ctx : page; words = plan ? sheet.words : type;
    }
    let dirty = true;
    const resize = new ResizeObserver(() => { fit(); dirty = true; });
    fit(); resize.observe(canvas);
    const speed = host.querySelector('.demo-more select');
    const pause = host.querySelector('[data-a="pause"]');
    const paramsEl = host.querySelector('.demo-params');
    // Chromium has no styleable filled track, so the stylesheet reads the fill from data-fill.
    const fill = (el) => { el.dataset.fill = (((el.valueAsNumber - +el.min) / ((+el.max - +el.min) || 1)) * 100).toFixed(1) + '%'; };
    function renderParams() {
      host.querySelector('.demo-hint').textContent = def.help?.(P) || def.hint || '';
      paramsEl.innerHTML = def.params.filter(p=>!def.visible || def.visible(p,P)).map((p) => {
        const v = P[p.k];
        if (p.type === 'bool') return `<label class="dp"><span>${p.label}</span><input type="checkbox" data-k="${p.k}" ${v ? 'checked' : ''}></label>`;
        if (p.type === 'select') return `<label class="dp"><span>${p.label}</span><select class="field" data-k="${p.k}">${p.options.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
        const changed = v !== p.v;
        return `<label class="dp ${changed ? 'changed' : ''}"><span>${p.label} <b>${fmt(p, v)}</b></span><input type="range" data-k="${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}"></label>`;
      }).join('');
      paramsEl.querySelectorAll('input[type="range"]').forEach(fill);
    }
    renderParams();
    const st = { S: def.init(P), visible: false, paused: false, last: 0 };
    function restart() { def.dispose?.(st.S); st.S = def.init(P); }
    function setPaused(value) {
      st.paused = value;
      pause.innerHTML = `${icon(value ? 'play' : 'pause')}<span>${value ? 'Play' : 'Pause'}</span>`;
      host.classList.toggle('is-paused', value);
    }
    // Every demo plays as soon as it scrolls into view; the pause button stops it.
    setPaused(false);
    const scrub = host.querySelector('.demo-scrub input');
    scrub?.addEventListener('input', () => {
      setPaused(true);
      st.S.t = scrub.valueAsNumber;
      fill(scrub);
      dirty = true;
    });
    function syncTime() {
      if (!scrub) return;
      scrub.value = st.S.t;
      fill(scrub);
      scrub.nextElementSibling.value = st.S.t.toFixed(2) + ' / ' + def.duration.toFixed(1) + ' s';
    }
    syncTime();
    const I = { keys: new Set(), pressed: new Set(), mouse: { x: -1, y: -1, down: false, clicked: false, inside: false }, auto: true, held: new Set() };
    paramsEl.addEventListener('input', (e) => {
      const k = e.target.dataset.k; if (!k) return; const p = def.params.find((x) => x.k === k);
      dirty = true;
      P[k] = p.type === 'bool' ? e.target.checked : p.type === 'select' ? e.target.value : +e.target.value;
      const lab = e.target.closest('.dp'); if (p.type !== 'bool' && p.type !== 'select') { fill(e.target); lab.querySelector('b').textContent = fmt(p, P[k]); lab.classList.toggle('changed', P[k] !== p.v); }
      def.prepare?.(P);
      if (p.reset) restart();
      if (def.visible && p.type === 'select') {
        renderParams();
        paramsEl.querySelector('[data-k="'+k+'"]')?.focus({preventScroll:true});
      }
    });
    host.querySelector('.demo-bar').addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return;
      dirty = true;
      if (a === 'pause') setPaused(!st.paused);
      if (a === 'step') { setPaused(true); st.step = true; }
      if (a === 'reset') { releaseViews(); restart(); I.auto = true; I.pinned = false; }
      if (a === 'mode') { restart(); I.pinned = I.auto; I.auto = !I.auto; setPaused(false); if (!I.auto) canvas.focus({ preventScroll: true }); }
      if (a === 'defaults') { def.params.forEach((p) => (P[p.k] = p.v)); def.prepare?.(P); renderParams(); releaseViews(); restart(); }
      if (a === 'expand') expand(!host.classList.contains('expanded'));
    });
    // Full screen where the browser allows it, otherwise a window-filling overlay.
    const expandButton = host.querySelector('[data-a="expand"]');
    function syncExpand(on) {
      host.classList.toggle('expanded', on);
      document.body.classList.toggle('noscroll', on && !document.fullscreenElement);
      expandButton.innerHTML = icon(on ? 'collapse' : 'expand');
      expandButton.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
      dirty = true;
    }
    function expand(on) {
      if (on) {
        document.querySelectorAll('.demo.expanded').forEach((d) => d !== host && d.classList.remove('expanded'));
        if (host.requestFullscreen && document.fullscreenEnabled) host.requestFullscreen().catch(() => syncExpand(true));
        syncExpand(true);
      } else {
        if (document.fullscreenElement === host) document.exitFullscreen?.().catch(() => {});
        syncExpand(false);
      }
    }
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && host.classList.contains('expanded')) syncExpand(false); });
    expandButton.innerHTML = icon('expand');
    expandButton.setAttribute('aria-label', 'Full screen');
    // touch and mouse stand in for the keys of playable demos: a tap is one key, 'steer' holds the arrow toward the pressed side
    let held = null;
    function press() {
      if (!def.play) return;
      const dx = I.mouse.x / U.W - 0.5, dy = I.mouse.y / H - 0.5;
      held = def.play.tap !== 'steer' ? def.play.tap : Math.abs(dx) > Math.abs(dy) * 0.6 ? (dx < 0 ? 'ArrowLeft' : 'ArrowRight') : dy < 0 ? 'ArrowUp' : 'ArrowDown';
      I.keys.add(held); I.pressed.add(held);
    }
    // A vertical drag uses the same range control as the keyboard.
    if (def.dragY) {
      const drag = (event) => {
        const field = paramsEl.querySelector('input[data-k="' + def.dragY + '"]');
        const rect = canvas.getBoundingClientRect();
        const fraction = U.clamp((event.clientY - rect.top) / rect.height, 0, 1);
        field.valueAsNumber = Number(field.max) - fraction * (field.max - field.min);
        field.dispatchEvent(new Event('input', { bubbles: true }));
      };
      canvas.addEventListener('pointerdown', event => {
        canvas.setPointerCapture(event.pointerId);
        drag(event);
      });
      canvas.addEventListener('pointermove', event => {
        if (canvas.hasPointerCapture(event.pointerId)) drag(event);
      });
    }
    const pos = (e) => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      Object.assign(I.mouse, pieces ? phone.point(pieces, x, y) : { x: (x / r.width) * U.W, y: (y / r.height) * H });
    };
    canvas.addEventListener('pointermove', (e) => { pos(e); I.mouse.inside = true; dirty = true; });
    canvas.addEventListener('pointerleave', () => { I.mouse.inside = false; release(); dirty = true; });
    canvas.addEventListener('pointerdown', (e) => { pos(e); I.mouse.inside = true; I.mouse.down = true; I.mouse.clicked = true; I.auto = false; I.lastInput = performance.now(); canvas.focus(); press(); });
    const release = () => { I.mouse.down = false; if (held) I.keys.delete(held); held = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('keydown', (e) => { if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (!e.repeat) I.pressed.add(e.code); I.keys.add(e.code); I.auto = false; I.lastInput = performance.now(); });
    canvas.addEventListener('keyup', (e) => I.keys.delete(e.code));
    canvas.addEventListener('blur', () => I.keys.clear());

    canvas.setAttribute('aria-label', (host.dataset.name || slug) + ' demo');
    const modeBtn = host.querySelector('[data-a="mode"]');
    const modeLabel = modeBtn?.querySelector('[data-mode-label]');
    const captionsEl = host.querySelector('.demo-captions');
    const captionItems = [];
    // One line per distinct caption: lanes that say the same thing share a line, without a colour.
    function syncCaptions() {
      const lines = [];
      U.captions.filter(({ caption }) => caption).forEach(({ color, caption }) => {
        const same = lines.find((line) => line.caption === caption);
        if (same) same.color = same.color === color ? color : null;
        else lines.push({ caption, color });
      });
      lines.forEach(({ color, caption }, k) => {
        const item = captionItems[k] ||= captionsEl.appendChild(document.createElement('li'));
        if (item.textContent !== caption) item.textContent = caption;
        const tone = color ? toneId(color) : '';
        if (item.dataset.tone !== tone) item.dataset.tone = tone;
        item.hidden = false;
      });
      for (let k = lines.length; k < captionItems.length; k++) captionItems[k].hidden = true;
    }
    // A split demo can pause one view while the other runs. The paused view is a still of its last frame,
    // so on release it joins the running view again and the comparison stays fair.
    const viewsEl = host.querySelector('.demo-views');
    const stills = new Map();
    const viewButtons = [];
    let views = [];
    let viewCount = 0;
    function paintView(k) {
      const held = def.tracks ? I.held.has(k) : stills.has(k);
      const name = def.tracks ? def.tracks[k] : views[k].label;
      const button = viewButtons[k];
      button.innerHTML = `${icon(held ? 'play' : 'pause')}${def.tracks ? `<span>${esc(name)}</span>` : ''}`;
      button.setAttribute('aria-pressed', String(held));
      button.setAttribute('aria-label', `${held ? 'Resume' : 'Pause'} ${name || `view ${k + 1}`}`);
      button.title = button.getAttribute('aria-label');
    }
    function toggleView(k) {
      dirty = true;
      if (def.tracks) {
        if (!I.held.delete(k)) I.held.add(k);
      } else if (!stills.delete(k)) {
        const { x, y, w, h } = views[k];
        const still = document.createElement('canvas');
        still.width = Math.max(1, Math.round(w)); still.height = Math.max(1, Math.round(h));
        still.getContext('2d').drawImage(ctx.canvas, x, y, w, h, 0, 0, still.width, still.height);
        stills.set(k, { still, caption: U.captions.length === views.length ? U.captions[k] : null });
      }
      paintView(k);
    }
    function releaseViews() {
      stills.clear(); I.held.clear();
      viewButtons.forEach((_, k) => paintView(k));
    }
    function syncViews() {
      const count = def.tracks ? def.tracks.length : U.views.length;
      views = U.views;
      if (count !== viewCount) {
        viewCount = count;
        stills.clear();
        viewButtons.length = 0;
        viewsEl.replaceChildren();
        viewsEl.hidden = count < 2;
        const across = plan?.bands.length === 1 ? plan.bands[0].across : count;
        viewsEl.dataset.layout = def.tracks ? 'tracks' : across === 1 || (views[1] && views[1].y > views[0].y) ? 'rows' : across < count ? 'pairs' : 'columns';
        if (count > 1) for (let k = 0; k < count; k++) {
          const button = viewsEl.appendChild(document.createElement('button'));
          button.type = 'button';
          button.addEventListener('click', () => toggleView(k));
          viewButtons.push(button);
          paintView(k);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      stills.forEach(({ still, caption }, k) => {
        const { x, y, w, h } = views[k];
        ctx.drawImage(still, x, y, w, h);
        if (caption && U.captions.length === views.length) U.captions[k] = caption;
      });
    }
    const demo = { visible: false };
    // watch the canvas, not the host: a page may lay the host out with display: contents, which has no box to intersect
    host._demo = canvas._demo = demo; io.observe(canvas);
    function frame(t) {
      if (!host.isConnected) { resize.disconnect(); def.dispose?.(st.S); io.unobserve(canvas); return; }
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - (st.last || t)) / 1000); st.last = t;
      if (!demo.visible || !ready) return;
      if (!I.auto && !I.pinned && !I.keys.size && !I.mouse.down && performance.now() - (I.lastInput || 0) > 3000) I.auto = true; // back to the self-playing demo after 3 s idle
      if (modeBtn) {
        const label = I.auto ? takeOver : 'Back to autoplay';
        if (modeLabel.textContent !== label) modeLabel.textContent = label;
        if (modeBtn.getAttribute('aria-pressed') !== String(!I.auto)) { modeBtn.setAttribute('aria-pressed', String(!I.auto)); host.classList.toggle('is-your-turn', !I.auto); }
      }
      if (st.paused && !dirty) return;
      dirty = false;
      if (!st.paused || st.step) {
        try { def.update(st.S, st.step ? 1/60 : dt * Number(speed.value), P, I); st.step = false; } catch (err) { console.error(slug, err); setPaused(true); }
      }
      syncTime();
      try { draw(); } catch (err) { console.error(slug, err); setPaused(true); }
      syncViews();
      show();
      syncCaptions();
      I.pressed.clear(); I.mouse.clicked = false;
    }
    function draw() {
      window.Demo._mouse = I.mouse;
      U.captions = []; U.views = []; U.parts = []; U.apart = Boolean(plan); U.phone = narrow();
      words.begin(sc, narrow() && !def.asDrawn ? width() / U.W : 1, H, pieces);
      ctx.setTransform(sc, 0, 0, sc, 0, 0);
      try { def.draw(ctx, st.S, P, U.W, H, I); } finally { U.apart = false; words.end(); }
      if (!narrow() || split === U.parts.length) return;
      split = U.parts.length;
      apart(phone.arrange(unitViews(), H));
      fit();
      draw();
    }
    function show() {
      if (plan) pieces = phone.compose(page, ctx.canvas, sc, unitViews(), plan, H, width(), Math.min(3, window.devicePixelRatio || 1));
    }
    const unitViews = () => U.parts.map(({ head, x, y, w, h }) => ({ head: { ...head, top: head.top / sc, bottom: head.bottom / sc }, x: x / sc, y: y / sc, w: w / sc, h: h / sc }));
    // First frame: drawing it asks for the art of this demo. The demo starts when that art is there.
    let ready = false;
    const first = () => {
      try {
        draw(); show();
        if (narrow()) { draw(); draw(); show(); } // now every word knows its place and its neighbours
      } catch (err) { console.error(slug, err); }
    };
    // A demo may have measured a picture that was not complete yet, so it starts over.
    const begin = () => { restart(); try { def.update(st.S, 1 / 60, P, I); } catch (err) { console.error(slug, err); } };
    try { def.update(st.S, 1 / 60, P, I); } catch (err) { console.error(slug, err); }
    window.Demo.art.first(first).then((incomplete) => { if (incomplete) { begin(); first(); } ready = true; host.dataset.ready = ''; });
    syncCaptions();
    host.querySelector('.demo-help').open = !captionItems.length;
    requestAnimationFrame(frame);
    return demo;
  }
  // poster: simulate a demo for a moment off-screen and draw one frame into a thumbnail canvas
  function poster(canvas, slug, seconds = 1.5) {
    const def = defs[slug]; if (!def) return false; const H = def.h || 300, P = tuned[slug] || Object.fromEntries(def.params.map((p) => [p.k, p.v]));
    canvas.width = U.W; canvas.height = H; const ctx = canvas.getContext('2d'), I = { keys: new Set(), pressed: new Set(), mouse: { x: -1, y: -1, down: false, clicked: false, inside: false }, auto: true };
    let S;
    try { S = def.init(P); const t0 = performance.now(); for (let t = 0; t < seconds && performance.now() - t0 < 60; t += 1 / 60) def.update(S, 1 / 60, P, I); window.Demo._mouse = I.mouse; def.draw(ctx, S, P, U.W, H, I); return true; }
    catch (err) { console.error('poster', slug, err); return false; }
    finally { if (S) def.dispose?.(S); }
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.fullscreenElement) { document.querySelectorAll('.demo.expanded').forEach((d) => { d.classList.remove('expanded'); d.querySelector('[data-a="expand"]')?.setAttribute('aria-label', 'Full screen'); }); document.body.classList.remove('noscroll'); } });
  function tunedText(slug) {
    const def = defs[slug], P = tuned[slug]; if (!def || !P) return '';
    const ch = def.params.filter((p) => (!def.visible || def.visible(p,P)) && P[p.k] !== p.v);
    return ch.length ? 'Tuned in the demo: ' + ch.map((p) => `${p.label} = ${fmt(p, P[p.k])}`).join(', ') + '.' : '';
  }
  Object.assign(window.Demo, { mount, tuned, tunedText, poster, fidelityOf: (slug) => fidelityOf(defs[slug]), FIDELITY });
})();
