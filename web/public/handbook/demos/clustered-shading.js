// Interactive 2D frustum cross-section comparing 2D tiled vs 3D clustered shading
(() => {
  const { define, U } = window.Demo;
  const { C } = U;

  const MAX_LIGHTS = 250;
  const MAX_SLICES = 32;
  const Z_NEAR = 0.5;
  const Z_FAR = 72;
  const FOV_HALF = 0.42; // radians

  // Pre-allocated buffers to keep draw/update allocation-free per frame.
  const clusterCounts = new Uint16Array(MAX_SLICES);
  const sliceEdges = new Float32Array(MAX_SLICES + 1);
  const heatRgb = [
    [31, 44, 41],
    [111, 211, 207],
    [181, 217, 107],
    [255, 180, 84],
    [255, 125, 102],
  ];

  function heatColor(t) {
    const x = U.clamp(t, 0, 1) * (heatRgb.length - 1);
    const i = Math.min(heatRgb.length - 2, Math.floor(x));
    const f = x - i;
    const a = heatRgb[i], b = heatRgb[i + 1];
    return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)},${Math.round(a[1] + (b[1] - a[1]) * f)},${Math.round(a[2] + (b[2] - a[2]) * f)})`;
  }

  function makeLights() {
    const xs = new Float32Array(MAX_LIGHTS);
    const ys = new Float32Array(MAX_LIGHTS);
    const cs = new Uint8Array(MAX_LIGHTS);
    const rng = U.rng(40219);
    // Cluster most lamps around realistic street/interior depths plus a few deep alley lamps.
    for (let i = 0; i < MAX_LIGHTS; i++) {
      let z;
      if (i % 5 === 0) z = 2.5 + rng() * 14;
      else if (i % 3 === 0) z = 14 + rng() * 28;
      else z = 38 + rng() * 31;
      const halfH = Math.tan(FOV_HALF) * z;
      const y = (rng() * 2 - 1) * halfH * 0.92;
      xs[i] = z;
      ys[i] = y;
      cs[i] = i % 5;
    }
    return { xs, ys, cs, extra: 0 };
  }

  function computeSlices(n, mode) {
    const ratio = Z_FAR / Z_NEAR;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      sliceEdges[i] = mode === 'Exponential'
        ? Z_NEAR * Math.pow(ratio, t)
        : Z_NEAR + (Z_FAR - Z_NEAR) * t;
    }
  }

  function sliceIndexForZ(z, n, mode) {
    const cz = U.clamp(z, Z_NEAR, Z_FAR - 1e-4);
    if (mode === 'Exponential') {
      const idx = Math.floor(n * Math.log(cz / Z_NEAR) / Math.log(Z_FAR / Z_NEAR));
      return U.clamp(idx, 0, n - 1);
    }
    const idx = Math.floor(n * (cz - Z_NEAR) / (Z_FAR - Z_NEAR));
    return U.clamp(idx, 0, n - 1);
  }

  // Test a circle in (z, y) view space against the axis-aligned bounding box of a depth slice.
  function circleHitsSliceAABB(lz, ly, r, z0, z1) {
    const halfH = Math.tan(FOV_HALF) * z1;
    const cz = U.clamp(lz, z0, z1);
    const cy = U.clamp(ly, -halfH, halfH);
    const dz = lz - cz;
    const dy = ly - cy;
    return dz * dz + dy * dy <= r * r;
  }

  define('clustered-shading', {
    h: 360,
    fidelity: 'model',
    modelNote: '2D side-view frustum cross-section running the real exponential vs linear depth-slicing formula and circle-vs-AABB culling math in JS. A real GPU renderer extends this across a 2D screen-tile grid (e.g. 16×9×24 = 3,456 clusters) in a compute shader.',
    tip: 'Click inside a view to drop a light; drag the near wall left/right',
    hint: 'Top: 2D tiled shading keeps every light along the whole sightline in one list, so the near railing pays for lights 60 m behind it. Bottom: 3D clustered shading splits the frustum along depth so each slice only tests nearby lights. Set Z slices to 8, drag the wall to 3 m and switch Depth split to Linear. The first slice is now 9 m deep, and the near wall tests 16 lights instead of 8.',
    params: [
      { k: 'n', label: 'Lights', min: 10, max: 250, step: 5, v: 90 },
      { k: 'slices', label: 'Z slices', min: 4, max: 32, step: 2, v: 16 },
      { k: 'range', label: 'Light range', min: 2, max: 14, step: 1, v: 6, unit: ' m' },
      { k: 'split', label: 'Depth split', type: 'select', options: ['Exponential', 'Linear'], v: 'Exponential' },
      { k: 'cap', label: 'Cluster cap', min: 8, max: 64, step: 8, v: 32 },
      { k: 'heat', label: 'Heatmap overlay', type: 'bool', v: true },
    ],
    init() {
      return {
        t: 0,
        lights: makeLights(),
        wallZ: 7.5,
        alleyZ: 62,
        draggingWall: false,
        customCount: 0,
        totalLights: 90,
      };
    },
    update(S, dt, P, I) {
      S.t += dt;
      const ox = 56;
      const viewW = 556;
      const zToX = (z) => ox + (z / Z_FAR) * viewW;
      const xToZ = (x) => ((x - ox) / viewW) * Z_FAR;

      if (!I.auto && I.mouse.inside) {
        const wallX = zToX(S.wallZ);
        if (I.mouse.clicked) {
          if (Math.abs(I.mouse.x - wallX) < 12) {
            S.draggingWall = true;
          } else if (I.mouse.x > ox && I.mouse.x < ox + viewW && I.mouse.y > 28 && I.mouse.y < 338) {
            const z = U.clamp(xToZ(I.mouse.x), Z_NEAR + 0.5, Z_FAR - 1);
            const laneMidY = I.mouse.y < 182 ? 106 : 264;
            const halfH = Math.tan(FOV_HALF) * z;
            const laneHalfPx = Math.max(8, halfH / (Math.tan(FOV_HALF) * Z_FAR) * 54);
            const y = U.clamp(((I.mouse.y - laneMidY) / laneHalfPx) * halfH, -halfH * 0.9, halfH * 0.9);
            const slot = (P.n + S.customCount) % MAX_LIGHTS;
            S.lights.xs[slot] = z;
            S.lights.ys[slot] = y;
            S.lights.cs[slot] = slot % 5;
            S.customCount++;
          }
        }
        if (S.draggingWall) {
          if (I.mouse.down) S.wallZ = U.clamp(xToZ(I.mouse.x), 2, 42);
          else S.draggingWall = false;
        }
      } else {
        S.draggingWall = false;
      }
      S.totalLights = Math.min(MAX_LIGHTS, P.n + Math.min(S.customCount, MAX_LIGHTS - P.n));
    },
    draw(ctx, S, P, W, H) {
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, H);

      const active = S.totalLights;
      const nSlices = P.slices;
      const mode = P.split;
      const range = P.range;
      const cap = P.cap;
      const lightPalette = [C.accent, C.info, C.yellow, C.pink, C.blue];

      computeSlices(nSlices, mode);
      let maxCluster = 0;
      let overflows = 0;
      let tiledCount = 0;

      for (let s = 0; s < nSlices; s++) clusterCounts[s] = 0;

      for (let i = 0; i < active; i++) {
        const lz = S.lights.xs[i];
        const ly = S.lights.ys[i];
        if (circleHitsSliceAABB(lz, ly, range, Z_NEAR, Z_FAR)) tiledCount++;
        for (let s = 0; s < nSlices; s++) {
          if (circleHitsSliceAABB(lz, ly, range, sliceEdges[s], sliceEdges[s + 1])) {
            clusterCounts[s]++;
          }
        }
      }
      for (let s = 0; s < nSlices; s++) {
        if (clusterCounts[s] > maxCluster) maxCluster = clusterCounts[s];
        if (clusterCounts[s] > cap) overflows++;
      }

      const wallSlice = sliceIndexForZ(S.wallZ, nSlices, mode);
      const wallClusterChecks = clusterCounts[wallSlice];
      const alleySlice = sliceIndexForZ(S.alleyZ, nSlices, mode);
      const alleyClusterChecks = clusterCounts[alleySlice];

      const ox = 56;
      const viewW = 556;
      const maxHalfPx = 54;
      const maxHalfWorld = Math.tan(FOV_HALF) * Z_FAR;
      const zToX = (z) => ox + (z / Z_FAR) * viewW;
      const yToPx = (y, midY) => midY + (y / maxHalfWorld) * maxHalfPx;

      function drawLane(midY, title, isClustered) {
        const topY = midY - 78;
        // Lane backdrop
        ctx.fillStyle = C.bg2;
        ctx.fillRect(0, topY, W, 152);
        ctx.fillStyle = C.rule;
        ctx.fillRect(0, topY + 26, W, 1);

        // Header strip
        U.text(ctx, title, 14, topY + 17, C.ink, 11);
        if (!isClustered) {
          const statColor = tiledCount > cap ? C.bad : C.accent;
          U.text(ctx, `Near: ${tiledCount}  ·  Alley: ${tiledCount}`, W - 14, topY + 17, statColor, 10.5, 'right', U.MONO);
        } else {
          const nearCol = wallClusterChecks > cap ? C.bad : overflows > 0 ? C.accent : C.good;
          const ov = overflows > 0 ? `  ·  ${overflows} ovf` : '';
          U.text(ctx, `Near: ${Math.min(wallClusterChecks, cap)}/${wallClusterChecks}  ·  Alley: ${Math.min(alleyClusterChecks, cap)}/${alleyClusterChecks}${ov}`, W - 14, topY + 17, nearCol, 10.5, 'right', U.MONO);
        }

        // Draw frustum fill (heat or neutral)
        if (!isClustered) {
          ctx.beginPath();
          ctx.moveTo(zToX(Z_NEAR), midY - 2);
          ctx.lineTo(zToX(Z_FAR), midY - maxHalfPx);
          ctx.lineTo(zToX(Z_FAR), midY + maxHalfPx);
          ctx.lineTo(zToX(Z_NEAR), midY + 2);
          ctx.closePath();
          ctx.fillStyle = P.heat ? heatColor(tiledCount / Math.max(cap, 1)) : '#192624';
          ctx.globalAlpha = P.heat ? 0.24 : 0.9;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = C.line;
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          for (let s = 0; s < nSlices; s++) {
            const z0 = sliceEdges[s], z1 = sliceEdges[s + 1];
            const x0 = zToX(z0), x1 = zToX(z1);
            const h0 = Math.max(2, (Math.tan(FOV_HALF) * z0 / maxHalfWorld) * maxHalfPx);
            const h1 = Math.max(2, (Math.tan(FOV_HALF) * z1 / maxHalfWorld) * maxHalfPx);
            ctx.beginPath();
            ctx.moveTo(x0, midY - h0);
            ctx.lineTo(x1, midY - h1);
            ctx.lineTo(x1, midY + h1);
            ctx.lineTo(x0, midY + h0);
            ctx.closePath();

            const cnt = clusterCounts[s];
            const isHighlighted = s === wallSlice || s === alleySlice;
            if (P.heat) {
              ctx.fillStyle = cnt > cap ? C.bad : heatColor(cnt / Math.max(cap, 1));
              ctx.globalAlpha = isHighlighted ? 0.42 : 0.22;
              ctx.fill();
              ctx.globalAlpha = 1;
            } else if (isHighlighted) {
              ctx.fillStyle = C.good;
              ctx.globalAlpha = 0.14;
              ctx.fill();
              ctx.globalAlpha = 1;
            }
            ctx.strokeStyle = isHighlighted ? (cnt > cap ? C.bad : C.good) : C.grid;
            ctx.lineWidth = isHighlighted ? 1.5 : 1;
            ctx.stroke();
          }
        }

        // Camera icon on the left
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.moveTo(26, midY - 6);
        ctx.lineTo(42, midY);
        ctx.lineTo(26, midY + 6);
        ctx.closePath();
        ctx.fill();

        // Near wall and far alley markers
        const wallX = zToX(S.wallZ);
        const wallH = Math.max(8, (Math.tan(FOV_HALF) * S.wallZ / maxHalfWorld) * maxHalfPx * 0.58);
        ctx.fillStyle = C.ink;
        ctx.fillRect(Math.round(wallX) - 2, midY - wallH, 4, wallH * 2);

        const alleyX = zToX(S.alleyZ);
        const alleyH = Math.min(maxHalfPx, (Math.tan(FOV_HALF) * S.alleyZ / maxHalfWorld) * maxHalfPx * 0.68);
        ctx.fillStyle = C.mute;
        ctx.fillRect(Math.round(alleyX) - 2, midY - alleyH, 4, alleyH * 2);

        // Draw point lights & faint range circles
        for (let i = 0; i < active; i++) {
          const lz = S.lights.xs[i];
          const ly = S.lights.ys[i];
          const lx = zToX(lz);
          const lpy = yToPx(ly, midY);
          const col = lightPalette[S.lights.cs[i]];
          const rPx = (range / Z_FAR) * viewW;

          const hitsWall = !isClustered
            ? true
            : circleHitsSliceAABB(lz, ly, range, sliceEdges[wallSlice], sliceEdges[wallSlice + 1]);

          ctx.globalAlpha = hitsWall ? 0.14 : 0.04;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(lx, lpy, rPx, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = hitsWall ? 0.95 : 0.28;
          ctx.fillStyle = col;
          ctx.fillRect(Math.round(lx) - 1.5, Math.round(lpy) - 1.5, 3, 3);
        }
        ctx.globalAlpha = 1;

        // Axis ticks for near/far
        if (isClustered) {
          U.text(ctx, `${Z_NEAR} m`, ox, midY + maxHalfPx + 12, C.mute, 9.5, 'left', U.MONO);
          U.text(ctx, `${S.wallZ.toFixed(1)} m`, wallX, midY - wallH - 6, C.ink, 9.5, 'center', U.MONO);
          U.text(ctx, `${S.alleyZ} m`, alleyX, midY - alleyH - 6, C.mute, 9.5, 'center', U.MONO);
          U.text(ctx, `${Z_FAR} m`, ox + viewW, midY + maxHalfPx + 12, C.mute, 9.5, 'right', U.MONO);
        } else {
          U.text(ctx, '1 sightline · 1 list', ox + 8, midY + maxHalfPx + 12, C.mute, 9.5, 'left', U.MONO);
          U.text(ctx, 'drag wall', wallX, midY - wallH - 6, C.mute, 9.5, 'center', U.MONO);
        }
      }

      // Top lane: 2D tiled (no Z subdivision)
      drawLane(106, '2D tiled shading (no depth slices)', false);
      // Divider
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 180, W, 6);
      // Bottom lane: 3D clustered (depth slices)
      drawLane(264, `3D clustered (${nSlices} ${mode === 'Exponential' ? 'exp' : 'lin'} Z slices)`, true);

      // Footer bar summary
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, H - 20, W, 20);
      ctx.fillStyle = C.rule;
      ctx.fillRect(0, H - 20, W, 1);
      const savings = tiledCount > 0 ? Math.max(0, (1 - wallClusterChecks / tiledCount) * 100) : 0;
      U.text(
        ctx,
        `Max/cluster: ${maxCluster}/${cap}  ·  Near-wall savings: ${savings.toFixed(0)}%  ·  Grid @16×9×${nSlices}: ${(16 * 9 * nSlices * 40 / 1024).toFixed(0)} KB`,
        14, H - 6, C.mute, 10, 'left', U.MONO,
      );
    },
  });
})();
