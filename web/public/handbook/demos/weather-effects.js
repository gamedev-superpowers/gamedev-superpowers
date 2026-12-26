// Rain, snow and wet weather: a cabin cut open in a storm, with one line to drag across it.
// Left of the line the rain is a layer on top of the picture. Right of it, rain, wet ground, puddles and
// lightning all read one weather state and a height map of what the rain hits first.
//
// The scene is a 3D render kept in layers (media/demo-art/cabin.py): colour, distance and the light of each lamp on its own.
// This file puts them back together every frame, so the fire can flicker and the lightning can throw shadows.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const W = 480, H = 300;          // the picture, in its own pixels
  const VIEW = 400, STRIP = 58;    // the picture and the graph under it, in canvas units
  const LOOP = 24, OPENING = 6.2;  // seconds; the demo opens in the middle of the rain
  const REST = 0.531;              // where the line waits: both robots are whole
  const DROPS = 2600, DRIPS = 150;
  const HERE = document.currentScript?.src || location.href;
  const at = (name) => new URL(`../assets/weather-effects/${name}`, HERE).href;
  const LAYERS = ['color', 'warm', 'cold', 'shape', 'mask', 'normal', 'roof'];

  // ---- the weather: every effect below reads these numbers and nothing else ----
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const STRIKES = [[8.1, 1], [12.6, 0.8]];
  function weather(t, amount) {
    const falling = smooth(1.6, 4.6, t) * (1 - smooth(14.2, 15.8, t));
    const soak = 1 - Math.exp(-Math.max(0, Math.min(t, 15.2) - 2.2) * 0.22 * amount);
    const fill = 1 - Math.exp(-Math.max(0, Math.min(t, 15.6) - 3.4) * 0.24 * amount);
    let flash = 0;
    for (const [when, power] of STRIKES) {
      const s = t - when;
      if (s > 0 && s < 1.1) flash = Math.max(flash, power * (Math.exp(-s * 14) + (s > 0.16 ? 0.85 * Math.exp(-(s - 0.16) * 6) : 0)));
    }
    return {
      rain: falling * amount,
      wet: soak * (1 - smooth(15.4, 23.6, t)),
      pools: fill * (1 - smooth(16.5, 23.8, t)),
      storm: smooth(0.4, 3.6, t) * (1 - smooth(14.4, 18.2, t)) * smooth(0, 0.35, amount),
      flash: amount > 0.3 ? flash : 0,
      drip: amount * smooth(3.4, 5, t) * (1 - smooth(15, 21.5, t)),
    };
  }
  // What a layer on top of the picture knows: it is raining, or it is not.
  const overlay = (t, amount) => { const w = weather(t, amount); return { ...w, wet: w.rain > 0.02 ? 1 : 0, pools: w.rain > 0.02 ? 1 : 0 }; };

  // ---- shaders ----
  const COMMON = `
    uniform vec3 uCam, uRight, uUp, uBack; uniform float uTan, uNear, uFar;
    uniform sampler2D uRoof;
    uniform float uTime, uSplit;
    const vec2 SIZE = vec2(${W}.0, ${H}.0);
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { return noise(p) * 0.5 + noise(p * 2.03 + 7.1) * 0.27 + noise(p * 4.1 + 3.7) * 0.15 + noise(p * 8.3 + 1.9) * 0.08; }
    vec3 worldAt(vec2 p, float z) { vec2 n = vec2(p.x - SIZE.x * 0.5, SIZE.y * 0.5 - p.y) / (SIZE.x * 0.5) * uTan; return uCam + (uRight * n.x + uUp * n.y - uBack) * z; }
    // Height of the first thing the rain meets on its way down at this spot.
    float roofAt(vec2 ground) { return textureLod(uRoof, vec2(0.5 + ground.x / 26.0, 0.5 - ground.y / 26.0), 0.0).r * 8.0; }
  `;

  const FULLSCREEN = `in vec2 position; void main() { gl_Position = vec4(position * 2.0 - 1.0, 0.0, 1.0); }`;

  // Four small passes (sky, reflection, scene, atmosphere) compile in parallel without hitting D3D11/FXC inlining limits.
  const LIGHTS = `
    uniform vec4 uWeather, uOverlay, uMore;
    const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    const vec3 LUM = vec3(0.2126, 0.7152, 0.0722), FIRE = vec3(3.5, 1.22, 0.34), LAMP = vec3(1.75, 1.02, 0.46), LANTERN = vec3(2.1, 1.15, 0.42);
    const vec3 MOON = vec3(0.30, 0.46, 0.72), SKY = vec3(0.075, 0.125, 0.215), BOLT = vec3(0.95, 1.15, 1.45);
    const vec2 MOON_AT = vec2(388.0, 47.0);
    float bayer(vec2 p) { ivec2 i = ivec2(p) & 3; return (BAYER[i.y * 4 + i.x] + 0.5) / 16.0; }
    vec3 open(vec3 e) { vec3 q = e * e; return q / (1.004 - q); }
    float distanceIn(vec2 rg) { return uNear + (uFar - uNear) * (floor(rg.x * 255.0 + 0.5) * 256.0 + floor(rg.y * 255.0 + 0.5)) / 65535.0; }
    vec3 lights(vec3 warm, vec3 cold, float fire, float moon, float flash, vec2 p) {
      vec3 w = open(warm), k = open(cold);
      vec3 l = FIRE * w.r * fire + LAMP * w.g + LANTERN * w.b * (0.94 + 0.06 * uMore.y) + MOON * k.r * moon + SKY * k.g + BOLT * k.b * flash;
      // Light falls off in steps, like paint: a few shades per doubling, with the edge between two of them dithered.
      float lum = dot(l, LUM) + 1e-4, shade = exp2((floor(log2(lum) * 3.4 + bayer(p) * 0.85) + 0.35) / 3.4);
      return l * mix(1.0, shade / lum, 0.85);
    }
  `;

  // Sky covering y in [-30, 270] so both direct sky and inverted puddle reflections read from one pass.
  const SKY_PASS = `${COMMON}${LIGHTS}
    out vec4 result;
    float ridge(float x, float s, float a) { return a * (noise(vec2(x * 0.012 * s, s)) + 0.45 * noise(vec2(x * 0.05 * s, s + 4.0))); }
    void main() {
      vec2 p = vec2(gl_FragCoord.x, SIZE.y - gl_FragCoord.y - 30.0);
      float storm = uMore.x, flash = p.x > uSplit ? uWeather.w : 0.0;
      float h = clamp(p.y / 150.0, -0.2, 1.0);
      vec3 clear = mix(vec3(0.007, 0.015, 0.050), vec3(0.040, 0.098, 0.180), smoothstep(-0.1, 1.0, h));
      vec3 dark = mix(vec3(0.007, 0.012, 0.028), vec3(0.020, 0.043, 0.074), smoothstep(-0.1, 1.0, h));
      vec3 c = mix(clear, dark, storm);
      float star = hash(floor(p) + 3.0);
      c += (1.0 - storm) * step(0.9972, star) * (0.35 + 0.65 * hash(floor(p) + 9.0)) * (0.75 + 0.25 * sin(uTime * 3.0 + star * 900.0)) * vec3(0.75, 0.85, 1.0) * smoothstep(0.9, 0.3, h);
      vec2 d = p - MOON_AT; float r = length(d);
      float disk = step(r, 17.5);
      float crater = smoothstep(5.0, 3.6, length(d - vec2(-5.0, -3.0))) + smoothstep(3.6, 2.6, length(d - vec2(5.0, 6.0))) + smoothstep(2.6, 1.8, length(d - vec2(4.0, -8.0)));
      vec3 moon = mix(vec3(1.70, 1.60, 1.28), vec3(0.62, 0.66, 0.68), clamp(crater, 0.0, 1.0) * 0.8) * (0.86 + 0.14 * step(d.x + d.y, 9.0));
      float veil = fbm(vec2(p.x * 0.011 - uTime * 0.05, p.y * 0.026) + 4.0);
      float cover = smoothstep(mix(0.62, 0.20, storm), mix(0.80, 0.46, storm), veil);
      cover = max(cover, storm * smoothstep(34.0, 14.0, r) * 0.96); cover = floor(cover * 6.0 + bayer(p)) / 6.0;
      vec3 halo = vec3(0.30, 0.42, 0.62) * exp(-r * 0.030) * 0.55 * (1.0 - 0.8 * storm);
      c += halo; c = mix(c, moon, disk * (1.0 - storm));
      vec3 cloud = mix(vec3(0.026, 0.045, 0.082), vec3(0.012, 0.020, 0.036), storm) * (0.75 + 1.1 * veil) + vec3(0.42, 0.52, 0.70) * exp(-r * 0.034) * 0.55 * (1.0 - storm) * (1.2 - cover);
      cloud += flash * vec3(0.55, 0.66, 0.95) * (0.35 + 1.5 * fbm(p * 0.035 + 2.0)) * exp(-length((p - vec2(318.0, 20.0)) * vec2(0.010, 0.014)));
      c = mix(c, cloud, clamp(cover, 0.0, 1.0) * 0.93);
      float far = 128.0 - ridge(p.x, 1.0, 62.0), near = 142.0 - ridge(p.x + 90.0, 1.7, 44.0) - 5.0 * abs(fract(p.x * 0.11) - 0.5) - 3.0 * abs(fract(p.x * 0.27) - 0.5);
      c = mix(c, mix(vec3(0.024, 0.058, 0.108), vec3(0.015, 0.030, 0.052), storm) + flash * 0.10, step(far, p.y));
      c = mix(c, mix(vec3(0.012, 0.034, 0.062), vec3(0.009, 0.019, 0.032), storm) + flash * 0.05, step(near, p.y));
      result = vec4(c, 1.0);
    }`;

  // Reflected scene: lit upside-down layers, or the sky behind them (alpha marks solid vs sky).
  const MIRROR_PASS = `${COMMON}${LIGHTS}
    out vec4 result;
    uniform sampler2D uColor, uWarm, uCold, uShape, uMask, uSky;
    void main() {
      vec2 p = vec2(gl_FragCoord.x, SIZE.y - gl_FragCoord.y);
      bool aware = p.x > uSplit;
      vec4 now = aware ? uWeather : uOverlay; float wetness = now.y, flash = aware ? now.w : 0.0;
      float storm = uMore.x, moon = 1.0 - 0.93 * storm;
      float fire = (0.80 + 0.20 * uMore.y) * (aware ? 1.0 : 1.0 - 0.72 * wetness);
      ivec2 i = ivec2(p) + ivec2(0, ${H});
      vec3 shape = texelFetch(uShape, i, 0).rgb, mask = texelFetch(uMask, i, 0).rgb; float z = distanceIn(shape.rg);
      if (z > uFar - 1.0) { result = vec4(texelFetch(uSky, ivec2(clamp(p, vec2(0.0), SIZE - 1.0)), 0).rgb, 0.0); return; }
      vec3 a = pow(texelFetch(uColor, i, 0).rgb, vec3(2.2));
      vec3 c = a * lights(texelFetch(uWarm, i, 0).rgb, texelFetch(uCold, i, 0).rgb, fire, moon, flash, p) + a * mask.b * 3.0;
      result = vec4(mix(c, vec3(0.018, 0.040, 0.070), clamp((z - 22.0) * 0.03, 0.0, 0.6)), 1.0);
    }`;

  const SCENE = `${COMMON}${LIGHTS}
    out vec4 result;
    uniform sampler2D uColor, uWarm, uCold, uShape, uMask, uNormal, uSky, uMirror;
    uniform vec4 uBox, uHouse; uniform vec2 uFrames; uniform float uShowRoof, uFloor;
    // One branch of lightning: a line that is pushed sideways by noise.
    float strike(vec2 p, float seed) {
      float y = p.y, x = 318.0 + (noise(vec2(y * 0.05, seed)) - 0.5) * 50.0 + (noise(vec2(y * 0.21, seed + 3.0)) - 0.5) * 20.0;
      float main = step(abs(p.x - x), y < 70.0 ? 1.0 : 0.6) * step(y, 128.0);
      float k = y - 44.0, side = x + k * 0.75 + (noise(vec2(y * 0.24, seed + 8.0)) - 0.5) * 16.0;
      float glow = exp(-abs(p.x - 318.0 - (noise(vec2(y * 0.05, seed)) - 0.5) * 50.0) * 0.075) * smoothstep(128.0, 60.0, y);
      return main * 6.0 + step(0.0, k) * step(k, 34.0) * step(abs(p.x - side), 0.6) * 3.0 + glow * 0.55;
    }
    // Rings where drops land in standing water. xy = how far the reflection is bent, z = the bright rim.
    vec3 rings(vec2 g, float rain) {
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        vec2 q = g * (1.35 + 0.35 * float(i)) + float(i) * 5.3, cell = floor(q), f = fract(q) - 0.5;
        float h = hash(cell + float(i) * 17.0), age = fract(uTime * (0.9 + 0.5 * h) + h * 7.0), born = floor(uTime * (0.9 + 0.5 * h) + h * 7.0);
        if (hash(cell + born * 1.7) > rain * 1.1) continue;
        vec2 d = f - (vec2(hash(cell + born), hash(cell - born)) - 0.5) * 0.35; float r = length(d);
        float rim = smoothstep(0.075, 0.0, abs(r - age * 0.42)) * (1.0 - age);
        sum += vec3(d / max(r, 0.01) * rim, rim);
      }
      return sum;
    }
    vec4 mirrored(vec2 p, bool aware) {
      float x = aware ? max(p.x, uSplit + 0.5) : min(p.x, uSplit - 0.5);
      return texelFetch(uMirror, ivec2(clamp(vec2(x, SIZE.y - p.y), vec2(0.0), SIZE - 1.0)), 0);
    }

    void main() {
      vec2 p = vec2(gl_FragCoord.x, SIZE.y - gl_FragCoord.y);
      bool aware = p.x > uSplit;
      vec4 now = aware ? uWeather : uOverlay; float rain = now.x, wetness = now.y, pools = now.z, flash = aware ? now.w : 0.0;
      float storm = uMore.x, wind = uMore.z, moon = 1.0 - 0.93 * storm;
      float fire = (0.80 + 0.20 * uMore.y) * (aware ? 1.0 : 1.0 - 0.72 * wetness);

      // Leaves, grass and washing are picked up a pixel or two to the side.
      ivec2 i = ivec2(p);
      float sway = texelFetch(uMask, i, 0).g;
      if (sway > 0.05) {
        float phase = uTime * 1.9 + p.x * 0.045 + p.y * 0.02;
        i.x = clamp(i.x + int(round((sin(phase) + 0.5 * sin(phase * 2.3 + p.y * 0.1)) * sway * (0.7 + 1.9 * wind))), 0, ${W - 1});
      }
      vec3 color = texelFetch(uColor, i, 0).rgb, warm = texelFetch(uWarm, i, 0).rgb, cold = texelFetch(uCold, i, 0).rgb, shape = texelFetch(uShape, i, 0).rgb, mask = texelFetch(uMask, i, 0).rgb;
      vec3 n = normalize(texelFetch(uNormal, i, 0).rgb * 2.0 - 1.0);
      vec2 inBox = p - uBox.xy;
      if (all(greaterThanEqual(inBox, vec2(0.0))) && all(lessThan(inBox, uBox.zw))) {
        float f = aware ? uFrames.x : uFrames.y; ivec2 c = ivec2(inBox) + ivec2(int(mod(f, 5.0)) * int(uBox.z), ${2 * H} + int(f / 5.0) * int(uBox.w));
        vec3 rs = texelFetch(uShape, c, 0).rgb;
        color = texelFetch(uColor, c, 0).rgb; warm = texelFetch(uWarm, c, 0).rgb; cold = texelFetch(uCold, c, 0).rgb; mask = texelFetch(uMask, c, 0).rgb; shape = rs;
      }
      float z = distanceIn(shape.rg); bool solid = z < uFar - 1.0;
      vec3 c;
      if (!solid) {
        c = texelFetch(uSky, ivec2(clamp(vec2(p.x, 270.0 - p.y), vec2(0.0), SIZE - 1.0)), 0).rgb;
        if (flash > 0.02) c += vec3(0.85, 0.93, 1.25) * strike(p, floor(uTime / 6.0)) * min(1.0, flash * 1.4);
      } else {
        vec3 world = worldAt(p, z); vec2 g = world.xy;
        vec3 a = pow(color, vec3(2.2));
        vec3 l = lights(warm, cold, fire, moon, flash, p);
        if (shape.b > 0.65) l *= 1.28; else if (shape.b < 0.35) l *= 0.55;

        // Where the rain can reach. On the left nobody asked.
        float covered = aware ? smoothstep(0.12, 0.35, roofAt(g) - world.z) : 0.0;
        float up = smoothstep(0.45, 0.8, n.z), wet = wetness * (1.0 - covered) * mix(0.55, 1.0, up);
        vec2 room = mat2(uHouse.z, -uHouse.w, uHouse.w, uHouse.z) * (g - uHouse.xy);
        bool floorBoards = world.z > uFloor - 0.06 && world.z < uFloor + 0.05 && n.z > 0.8;
        float low = floorBoards ? smoothstep(0.42, 0.72, noise(room * 1.25 + 3.0)) * 0.95 : mask.r;
        float water = up * smoothstep(1.0 - pools * 1.02, 1.06 - pools * 0.92, low + 0.05 * noise(g * 6.0)) * (1.0 - covered) * step(0.01, pools) * step(0.02, low) * (floorBoards ? 1.0 : step(world.z, 0.16));
        a = mix(a, pow(a, vec3(1.18)) * 0.52, wet * (mask.g > 0.2 ? 0.45 : 1.0));
        c = a * l + a * mask.b * vec3(3.4, 2.9, 2.2) * (mask.b > 0.9 ? 1.0 : 0.8);

        float lift = floorBoards ? 33.0 : 0.0;
        vec3 ring = rings(g, rain) * step(0.05, water);
        if (water > 0.01) {
          vec2 q = p + vec2(ring.x * 9.0, ring.y * 6.0 + lift) + vec2(noise(g * vec2(2.0, 5.0) + uTime * 0.6) - 0.5, 0.0) * 2.4;
          vec3 r = mirrored(q, aware).rgb;
          vec3 pool = a * l * 0.22 + r * 0.92 + ring.z * (vec3(0.055, 0.085, 0.130) + 0.14 * l);
          float gleam = exp(-abs(p.x - MOON_AT.x + (noise(vec2(p.y * 0.9, uTime * 0.8)) - 0.5) * 22.0) * 0.13) * moon * (0.5 + 0.5 * sin(p.y * 1.7 + uTime * 1.3 + noise(g * 4.0) * 5.0));
          pool += vec3(0.80, 0.86, 0.90) * gleam * 0.40 * smoothstep(150.0, 230.0, p.y) * (1.0 - covered);
          c = mix(c, pool, water);
        }
        float film = wet * up * (1.0 - water) * (mask.g > 0.1 ? 0.25 : 1.0);
        if (film > 0.02 && world.z < 0.75) {
          vec3 r = vec3(0.0); float grain = 0.35 + 0.9 * noise(vec2(p.x * 0.9, p.y * 0.35));
          vec3 darkSky = vec3(0.014, 0.026, 0.046) + flash * 0.06;
          for (int k = 0; k < 4; k++) {
            vec4 m = mirrored(p + vec2(0.0, lift + float(k) * 4.0 - 5.0 + 3.0 * hash(p + float(k))), aware);
            r += m.a > 0.5 ? m.rgb : mix(darkSky, m.rgb, storm);
          }
          r *= 0.25; c += r * min(1.0, 0.35 / max(dot(r, LUM), 0.01)) * film * 0.42 * grain * (mask.g > 0.1 ? 0.35 : 1.0);
        } else if (film > 0.02) {
          // Roofs and walls shine towards the moon and the lightning.
          vec3 view = normalize(uCam - world), half1 = normalize(view + normalize(vec3(9.0, 14.0, 15.0))), half2 = normalize(view + normalize(vec3(15.0, 1.0, 9.0)));
          float grain = 0.55 + 0.7 * noise(vec2(p.x * 0.16 + p.y * 0.10, p.x * 0.03 - p.y * 0.05 + uTime * 0.35));
          c += film * grain * (vec3(0.018, 0.034, 0.060) + MOON * moon * pow(max(dot(n, half1), 0.0), 14.0) * 0.30 + BOLT * flash * pow(max(dot(n, half2), 0.0), 10.0) * 0.8);
        }
        if (uShowRoof > 0.5 && aware) {
          float hit = step(world.z + 0.22, roofAt(g)); vec2 grid = abs(fract(g * 1.0) - 0.5);
          vec3 tint = mix(vec3(0.10, 0.62, 0.60), vec3(0.35, 0.95, 0.80), clamp(world.z / 6.0, 0.0, 1.0));
          c = hit > 0.5 ? c * 0.72 : mix(c, tint * (0.35 + 0.65 * step(0.44, max(grid.x, grid.y)) + 0.25 * up), 0.55);
        }
        // Mist gathers behind the cabin and thickens with the rain.
        float mist = (1.0 - exp(-max(0.0, z - 22.5) * (0.040 + 0.035 * storm))) * 0.90;
        vec3 air = mix(mix(vec3(0.026, 0.064, 0.112), vec3(0.016, 0.034, 0.058), storm), mix(vec3(0.013, 0.036, 0.065), vec3(0.009, 0.020, 0.034), storm), smoothstep(26.0, 42.0, z)) + flash * vec3(0.10, 0.13, 0.19);
        c = mix(c, air, floor(mist * 24.0 + bayer(p)) / 24.0);
      }
      result = vec4(c, z);
    }`;

  const FX_PASS = `${COMMON}${LIGHTS}
    out vec4 result;
    uniform sampler2D uBase;
    uniform vec3 uFirePx, uLanternPx, uChimneyPx, uMugPx;
    void main() {
      vec2 p = vec2(gl_FragCoord.x, SIZE.y - gl_FragCoord.y);
      bool aware = p.x > uSplit;
      vec4 now = aware ? uWeather : uOverlay; float rain = now.x, wetness = now.y, flash = aware ? now.w : 0.0;
      float storm = uMore.x, wind = uMore.z, moon = 1.0 - 0.93 * storm;
      float fire = (0.80 + 0.20 * uMore.y) * (aware ? 1.0 : 1.0 - 0.72 * wetness);
      vec4 base = texelFetch(uBase, ivec2(gl_FragCoord.xy), 0);
      vec3 c = base.rgb; float z = base.a;

      // Fire: noise that climbs, cut into four colours.
      vec2 f = vec2(p.x - uFirePx.x, uFirePx.y + 3.0 - p.y);
      if (z > uFirePx.z - 0.3 && abs(f.x) < 13.0 && f.y > -2.0 && f.y < 24.0) {
        float tall = aware ? 1.0 : 1.0 - 0.66 * wetness, y = f.y / (17.0 * tall);
        float tongue = noise(vec2(f.x * 0.26 + 3.0, f.y * 0.15 - uTime * 3.6)) * 0.9 + noise(vec2(f.x * 0.5, f.y * 0.3 - uTime * 6.0)) * 0.4;
        float heat = tongue + 0.75 - y * 1.15 - abs(f.x) * 0.085;
        if (heat > 0.30) c = heat > 0.95 ? vec3(3.4, 2.7, 1.3) : heat > 0.70 ? vec3(3.2, 1.7, 0.42) : heat > 0.48 ? vec3(2.3, 0.78, 0.12) : mix(c, vec3(1.2, 0.22, 0.05), 0.8);
      }
      // Sparks above the fire, steam above the mug, smoke above the chimney.
      for (int k = 0; k < 4; k++) {
        float life = fract(uTime * 0.45 + float(k) * 0.27); vec2 s = vec2(uFirePx.x + (hash(vec2(k, floor(uTime * 0.45 + float(k) * 0.27))) - 0.5) * 12.0 + sin(life * 9.0 + float(k)) * 2.0, uFirePx.y - 8.0 - life * 22.0);
        if (aware && z > uFirePx.z - 0.8 && all(lessThan(abs(p - s), vec2(0.55)))) c = vec3(3.0, 1.3, 0.3) * (1.0 - life);
      }
      if (aware) {
        vec2 s = p - uMugPx.xy; float rise = -s.y - 1.0;
        if (rise > 0.0 && rise < 14.0) { float x = sin(rise * 0.55 - uTime * 2.2) * (0.6 + rise * 0.10); c += step(abs(s.x - x), 0.55) * vec3(0.42, 0.36, 0.30) * (1.0 - rise / 14.0); }
      }
      if (z > uChimneyPx.z + 1.2) {
        float up = uChimneyPx.y - p.y, drift = up * (0.25 + 0.45 * wind) + sin(up * 0.09 - uTime * 0.7) * 3.0, wide = 5.0 + up * 0.26;
        if (up > -3.0) { float puff = noise(vec2((p.x - uChimneyPx.x - drift) * 0.10, up * 0.085 - uTime * 1.1)) * 0.75 + noise(vec2((p.x - drift) * 0.22, up * 0.2 - uTime * 1.9)) * 0.35;
          float smoke = smoothstep(0.30, 0.90, puff) * smoothstep(wide, wide * 0.35, abs(p.x - uChimneyPx.x - drift)) * exp(-max(up, 0.0) * 0.022) * (aware ? 1.0 : 1.0 - 0.6 * wetness);
          c = mix(c, vec3(0.15, 0.19, 0.27) + 0.30 * flash + vec3(0.09, 0.11, 0.13) * moon, floor(smoke * 7.0 + bayer(p)) / 7.0 * 0.62); }
      }
      // Lamps glow in damp air.
      float damp = 0.035 + 0.055 * storm + 0.055 * rain;
      vec2 a1 = p - uLanternPx.xy, a2 = p - vec2(uFirePx.x + 12.0, uFirePx.y - 18.0);
      c += LANTERN * damp * (1.1 / (1.0 + dot(a1, a1) * 0.010) + 0.25 / (1.0 + dot(a1, a1) * 0.0011));
      c += (FIRE * 0.35 * fire + LAMP * 0.4) * damp * 0.42 / (1.0 + dot(a2, a2) * 0.00042);
      // Fireflies when the night is calm.
      for (int k = 0; k < 7; k++) {
        float s = float(k); vec2 q = vec2(40.0 + s * 63.0 + sin(uTime * 0.5 + s * 2.1) * 13.0, 232.0 + 22.0 * sin(s * 4.7) + cos(uTime * 0.7 + s) * 7.0);
        float on = smoothstep(0.2, 0.9, sin(uTime * 1.6 + s * 1.9)) * (1.0 - smoothstep(0.0, 0.25, storm));
        vec2 d = abs(floor(p) - floor(q)); c += on * vec3(1.6, 1.9, 0.5) * (max(d.x, d.y) < 0.5 ? 1.0 : 0.16 * exp(-dot(d, d) * 0.12));
      }
      // The layer on top: one gray, one flash, over everything.
      if (!aware) c = mix(c, vec3(0.62, 0.66, 0.72), now.w * 0.42 + rain * 0.02);
      result = vec4(c, 1.0);
    }`;

  const RAIN_VERTEX = `${COMMON}
    in vec2 position; in vec4 seed;
    uniform float uFloorZ, uKnows, uAmount, uDripping, uWind;
    flat out float vZ, vSplash, vKind; flat out vec2 vAt; flat out vec3 vWorld; out vec2 vUv;
    void main() {
      vec2 g = seed.xy; bool drip = uDripping > 0.5;
      // The same map that keeps the floor dry says where this drop ends.
      float ground = uKnows > 0.5 ? roofAt(g) : min(roofAt(g), roofAt(g) > 2.6 && roofAt(g) < 7.0 ? uFloorZ : 0.05);
      float start = drip ? seed.w : 9.5, floorZ = drip ? 0.05 : ground;
      float speed = drip ? 1.25 : 1.15 + 0.5 * fract(seed.w * 7.0);
      float life = uTime * speed + seed.z, turn = floor(life), age = fract(life);
      float fall = drip ? 0.55 : 0.80;
      if (hash(vec2(turn, seed.z * 91.0)) > uAmount) { gl_Position = vec4(2.0); return; }
      vSplash = age > fall ? (age - fall) / (1.0 - fall) : -1.0;
      float k = min(age / fall, 1.0), h = drip ? mix(start, floorZ, k * k) : mix(start, floorZ, k);
      vec3 world = vec3(g + vec2(uWind * 0.9, 0.0) * (h - floorZ) * (drip ? 0.1 : 1.0), h + (vSplash >= 0.0 ? 0.03 : 0.0));
      vec3 v = world - uCam; vec3 e = vec3(dot(v, uRight), dot(v, uUp), dot(v, -uBack));
      vec2 px = floor(vec2(SIZE.x * 0.5 + e.x / e.z / uTan * SIZE.x * 0.5, SIZE.y * 0.5 - e.y / e.z / uTan * SIZE.x * 0.5));
      float len = drip ? 3.0 : uKnows > 0.5 ? clamp(230.0 / e.z - 2.0, 4.0, 20.0) : 9.0;
      vec2 size = vSplash >= 0.0 ? vec2(9.0, 6.0) : vec2(1.0, len), low = vSplash >= 0.0 ? px - vec2(4.0, 5.0) : px - vec2(0.0, len - 1.0);
      vec2 q = low + position * size; vUv = position * size; vZ = e.z; vAt = px; vWorld = world; vKind = seed.z;
      gl_Position = vec4(q.x / SIZE.x * 2.0 - 1.0, 1.0 - q.y / SIZE.y * 2.0, 0.0, 1.0);
    }`;

  const RAIN_FRAGMENT = `${COMMON}
    out vec4 result;
    uniform sampler2D uShape; uniform float uKnows, uStorm, uFlash, uFire; uniform vec3 uFireAt, uLampAt, uLanternAt;
    flat in float vZ, vSplash, vKind; flat in vec2 vAt; flat in vec3 vWorld; in vec2 vUv;
    void main() {
      vec2 p = vec2(gl_FragCoord.x, SIZE.y - gl_FragCoord.y);
      if ((p.x > uSplit) != (uKnows > 0.5)) discard;
      vec2 rg = texelFetch(uShape, ivec2(p), 0).rg; float z = uNear + (uFar - uNear) * (floor(rg.x * 255.0 + 0.5) * 256.0 + floor(rg.y * 255.0 + 0.5)) / 65535.0;
      bool hidden = z < vZ - 0.35;
      if (hidden && (uKnows > 0.5 || vSplash >= 0.0)) discard;
      float a = 1.0;
      if (vSplash >= 0.0) {
        // Four frames: a dot, a small crown, two beads, gone.
        vec2 q = floor(vUv) - vec2(4.0, 5.0); float f = floor(vSplash * 4.0), x = abs(q.x), y = -q.y; bool on = false;
        if (f < 1.0) on = x < 0.5 && y < 0.5; else if (f < 2.0) on = x == 1.0 && y == 1.0 || x < 0.5 && y == 0.0;
        else if (f < 3.0) on = x == 2.0 && y == 1.0; else on = false;
        if (!on) discard; a = 0.8 - f * 0.18;
      }
      if (uKnows < 0.5) { result = vec4(vec3(0.34, 0.38, 0.44), vSplash >= 0.0 ? 0.38 : 0.46); return; }
      // The front wall is cut away for you. Rain that falls between you and the room is kept faint, so the room reads as dry.
      vec3 behind = worldAt(p, z); float open = step(behind.z + 0.3, roofAt(behind.xy)) * step(z, uFar - 1.0);
      // A drop has no colour of its own. It shows the lamps near it.
      vec3 l = vec3(0.050, 0.092, 0.150) + vec3(0.05, 0.09, 0.14) * (1.0 - uStorm) + uFlash * vec3(0.35, 0.42, 0.55);
      vec3 d1 = vWorld - uLanternAt, d2 = vWorld - uFireAt, d3 = vWorld - uLampAt;
      l += vec3(2.6, 1.35, 0.45) / (0.35 + pow(dot(d1, d1), 1.5)) + vec3(9.0, 3.4, 1.0) * uFire / (6.0 + pow(dot(d2, d2), 1.6)) + vec3(5.0, 2.8, 1.1) / (6.0 + pow(dot(d3, d3), 1.6));
      float fade = vSplash >= 0.0 ? 1.0 : mix(0.35, 1.0, clamp(vUv.y / 6.0, 0.0, 1.0));
      result = vec4(l * 1.3, a * fade * clamp(18.0 / vZ - 0.30, 0.14, 0.80) * (1.0 - 0.80 * open));
    }`;

  const BLUR = `
    out vec4 result; uniform sampler2D uImage; uniform vec2 uOut, uDir; uniform float uCut;
    void main() {
      vec2 uv = gl_FragCoord.xy / uOut; vec3 sum = vec3(0.0); float weight = 0.0;
      for (int i = -7; i <= 7; i++) { float k = exp(-float(i * i) / 18.0); sum += min(max(texture(uImage, uv + uDir * float(i)).rgb - uCut, 0.0), 6.0) * k; weight += k; }
      result = vec4(sum / weight, 1.0);
    }`;

  // Up to the screen: square pixels with soft seams, glow on top of them, then the grade.
  const FINISH = `out vec4 result; uniform sampler2D uImage, uSoft, uWide; uniform vec2 uOut;
    vec3 film(vec3 x) { x *= 1.12; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main() { vec2 uv = gl_FragCoord.xy / uOut, size = vec2(textureSize(uImage, 0)), q = uv * size, i = floor(q) + 0.5, scale = max(uOut / size, vec2(1.0));
      vec2 f = q - i; q = i + clamp((abs(f) - 0.5) * scale + 0.5, 0.0, 0.5) * sign(f);
      vec3 c = texture(uImage, q / size).rgb;
      c += texture(uSoft, uv).rgb * 0.34 + texture(uWide, uv).rgb * 0.42;
      c = film(c);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.10);
      c = mix(c, c * vec3(0.86, 0.96, 1.14), (1.0 - smoothstep(0.0, 0.35, l)) * 0.55);
      vec2 v = uv - vec2(0.5, 0.48); c *= 1.0 - 0.62 * smoothstep(0.30, 0.86, length(v * vec2(1.0, 0.92)));
      result = vec4(pow(c, vec3(1.0 / 2.2)), 1.0); }`;

  // ---- the machine that draws it, shared by every copy of the demo on a page ----
  let studio = null;
  function open() {
    if (studio) return studio;
    const gl = document.createElement('canvas').getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    studio = { ready: false, failed: !gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float') };
    if (studio.failed) return studio;
    const texture = (filter, setup) => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x); setup();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return x;
    };
    function compile(vertex, fragment) {
      const id = gl.createProgram(), shaders = [];
      for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const s = gl.createShader(kind);
        gl.shaderSource(s, '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n' + source); gl.compileShader(s);
        gl.attachShader(id, s); shaders.push(s);
      }
      gl.bindAttribLocation(id, 0, 'position'); gl.bindAttribLocation(id, 1, 'seed'); gl.linkProgram(id);
      return { id, shaders };
    }
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const specs = [
      [FULLSCREEN, SKY_PASS], [FULLSCREEN, MIRROR_PASS], [FULLSCREEN, SCENE],
      [FULLSCREEN, FX_PASS], [RAIN_VERTEX, RAIN_FRAGMENT], [FULLSCREEN, BLUR], [FULLSCREEN, FINISH],
    ];
    // Compile shaders while textures download. Without KHR_parallel_shader_compile (e.g. Firefox),
    // stagger one shader at a time with yields so the GPU process keeps handling hover and clicks.
    const compileAll = async () => {
      if (parallel) return specs.map(([v, f]) => compile(v, f));
      const list = [];
      for (const [v, f] of specs) {
        list.push(compile(v, f));
        await window.Demo.art.quiet(gl);
        await new Promise((next) => setTimeout(next, 32));
      }
      return list;
    };
    const x = {};
    const load = async (name) => {
      // The images hold numbers, not colours: no colour management on the way in.
      const file = await fetch(at(`${name}.webp`));
      const bitmap = await createImageBitmap(await file.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      x[name] = texture(name === 'roof' ? gl.LINEAR : gl.NEAREST, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap));
      bitmap.close();
    };
    const loading = Promise.all([fetch(at('info.json')).then((r) => r.json()), compileAll(), ...LAYERS.map(load)])
      .then(async ([info, programs]) => Object.assign(studio, await build(gl, info, x, texture, programs, parallel), { ready: true }))
      .catch((error) => { studio.failed = true; console.error('weather-effects', error); });
    window.Demo.art.wait('weather-effects', loading);
    return studio;
  }

  async function build(gl, info, x, texture, programs, parallel) {
    const target = (width, height) => {
      const image = texture(gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null)), frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
      return { image, frame, width, height };
    };
    // Asking a program anything before the driver has compiled it freezes the page until it has.
    async function compiled(list) {
      await window.Demo.art.quiet(gl);
      if (parallel) await window.Demo.art.until(() => gl.isContextLost() || list.every(({ id }) => gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR)));
    }
    async function program({ id, shaders }, fixed = {}) {
      await window.Demo.art.quiet(gl);
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(id));
      const slots = {}, units = {};
      for (let k = 0; k < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); k++) {
        const { name, type } = gl.getActiveUniform(id, k);
        slots[name] = gl.getUniformLocation(id, name);
        if (type === gl.SAMPLER_2D) units[name] = Object.keys(units).length;
      }
      // A number, a list of 2 to 4 numbers or a texture, by the name it has in the shader.
      const set = (values) => {
        gl.useProgram(id);
        for (const [name, value] of Object.entries(values)) {
          if (!slots[name]) continue;
          if (name in units) { gl.activeTexture(gl.TEXTURE0 + units[name]); gl.bindTexture(gl.TEXTURE_2D, value); gl.uniform1i(slots[name], units[name]); }
          else if (typeof value === 'number') gl.uniform1f(slots[name], value);
          else gl[`uniform${value.length}f`](slots[name], ...value);
        }
      };
      return { use: (values) => set({ ...fixed, ...values }) };
    }

    await compiled(programs);
    const skyImg = target(W, H), mirrorImg = target(W, H), baseImg = target(W, H);
    const [cos, sin, houseX, houseY] = [info.house[0][0], info.house[1][0], info.house[0][3], info.house[1][3]];
    const camera = { uCam: info.cam, uRight: info.right, uUp: info.up, uBack: info.back, uTan: info.tan, uNear: info.near, uFar: info.far, uRoof: x.roof, uShape: x.shape };
    const skyPass = await program(programs[0]);
    const mirrorPass = await program(programs[1], { ...camera, uColor: x.color, uWarm: x.warm, uCold: x.cold, uMask: x.mask, uSky: skyImg.image });
    const scene = await program(programs[2], {
      ...camera, uColor: x.color, uWarm: x.warm, uCold: x.cold, uMask: x.mask, uNormal: x.normal, uSky: skyImg.image, uMirror: mirrorImg.image,
      uBox: info.box, uHouse: [houseX, houseY, cos, sin], uFloor: info.floor,
    });
    const fxPass = await program(programs[3], { uBase: baseImg.image, uFirePx: info.firePx, uLanternPx: info.lanternPx, uChimneyPx: info.chimneyPx, uMugPx: info.mugPx });
    const falling = await program(programs[4], { ...camera, uFloorZ: info.floor, uFireAt: info.fire, uLampAt: info.lamp, uLanternAt: info.lantern });
    const blur = await program(programs[5]), finish = await program(programs[6]);

    const place = (lx, ly) => [houseX + cos * lx - sin * ly, houseY + sin * lx + cos * ly];
    const inside = (gx, gy) => { const dx = gx - houseX, dy = gy - houseY, lx = cos * dx + sin * dy, ly = -sin * dx + cos * dy; return Math.abs(lx) < info.half && ly > 0 && ly < info.depth; };
    const rng = U.rng(180), seeds = new Float32Array(DROPS * 4), indoors = [];
    for (let k = 0; k < DROPS; k++) {
      const gx = lerp(-11.5, 11.5, rng()), gy = lerp(-14, 9, rng());
      seeds.set([gx, gy, rng(), rng()], k * 4);
      if (inside(gx, gy)) indoors.push(k);
    }
    // Water that runs off the roof: two rows of drips under the eaves.
    const eaves = new Float32Array(DRIPS * 4), reach = info.half + 0.56, low = info.ridge - reach * (info.ridge - info.eave) / info.half;
    for (let k = 0; k < DRIPS; k++) eaves.set([...place(k % 2 ? reach : -reach, lerp(-0.5, info.depth + 0.4, Math.round(rng() * 26) / 26)), rng(), low], k * 4);

    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const shape = (data) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      if (data) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); }
      return { vao, count: data ? data.length / 4 : 1 };
    };
    const sheet = shape(), rainfall = shape(seeds), runoff = shape(eaves);
    const picture = target(W, H), soft = [target(W / 2, H / 2), target(W / 2, H / 2)], wide = [target(W / 8, Math.round(H / 8)), target(W / 8, Math.round(H / 8))];
    gl.disable(gl.DEPTH_TEST);

    function paint(p, values, to, width = to?.width, height = to?.height) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.frame : null); gl.viewport(0, 0, width, height);
      p.use(values); gl.bindVertexArray(sheet.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const smear = (from, to, across, cut) => paint(blur, { uImage: from.image, uOut: [to.width, to.height], uDir: across ? [1 / to.width, 0] : [0, 1 / to.height], uCut: cut }, to);
    function pour(what, values) { falling.use(values); gl.bindVertexArray(what.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, what.count); }

    function draw(ctx, { t, clock, split, now, layer, roof }) {
      const flicker = 0.5 + 0.5 * Math.sin(clock * 9.1) * Math.sin(clock * 5.3 + 1) + 0.35 * U.noise1(clock * 7, 3), wind = 0.22 + 0.55 * now.storm + 0.2 * U.noise1(clock * 0.7, 5) * now.storm;
      const every = { uTime: clock, uSplit: split * W };
      // The robot breathes, blinks and looks up at you now and then. In the rain he shivers.
      const looks = (t > 8.3 && t < 9.7) || (t > 16.6 && t < 18.6), calm = looks ? 5 : t % 3.7 < 0.14 ? 4 : Math.floor(t * 1.6) % 4;
      const soaked = 6 + (Math.floor(t / 2.2) % 3 === 2 ? 2 : Math.floor(t * 9) % 2);
      gl.disable(gl.BLEND);
      const state = { ...every, uWeather: [now.rain, now.wet, now.pools, now.flash], uOverlay: [layer.rain, layer.wet, layer.pools, layer.flash], uMore: [now.storm, flicker, wind, 0] };
      paint(skyPass, state, skyImg);
      paint(mirrorPass, state, mirrorImg);
      paint(scene, { ...state, uFrames: [calm, layer.wet < 0.5 ? calm : soaked], uShowRoof: roof ? 1 : 0 }, baseImg);
      paint(fxPass, state, picture);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const lit = { ...every, uKnows: 1, uDripping: 0, uStorm: now.storm, uFlash: now.flash, uFire: 0.8 + 0.2 * flicker, uWind: wind * 0.16 };
      if (now.rain > 0) { pour(rainfall, { ...lit, uAmount: now.rain }); pour(rainfall, { ...lit, uAmount: layer.rain, uKnows: 0, uWind: 0 }); }
      if (now.drip > 0) pour(runoff, { ...lit, uAmount: now.drip, uDripping: 1 });
      gl.disable(gl.BLEND);
      smear(picture, soft[0], true, 0.62); smear(soft[0], soft[1], false, 0); smear(soft[1], wide[0], true, 0); smear(wide[0], wide[1], false, 0);
      const d = ctx.getTransform().a || 1, pw = Math.round(U.W * d), ph = Math.round(VIEW * d);
      if (gl.canvas.width !== pw || gl.canvas.height !== ph) { gl.canvas.width = pw; gl.canvas.height = ph; }
      paint(finish, { uImage: picture.image, uSoft: soft[1].image, uWide: wide[1].image, uOut: [pw, ph] }, null, pw, ph);
      ctx.drawImage(gl.canvas, 0, 0, U.W, VIEW);
    }
    // Drops that are inside the room, below the roof, right now.
    function leaking(t, amount) {
      let n = 0;
      for (const k of indoors) { const s = seeds[k * 4 + 3], age = (t * (1.15 + 0.5 * ((s * 7) % 1)) + seeds[k * 4 + 2]) % 1; if (age > 0.42 && age < 0.8) n++; }
      return Math.round(n * amount);
    }
    return { draw, leaking };
  }

  // ---- what sits on top of the picture ----
  function label(ctx, x, y, text, color, align) {
    ctx.font = U.font(13, 600); const w = ctx.measureText(text).width + 31, left = align === 'right' ? x - w : x;
    ctx.fillStyle = C.bg + 'c8'; ctx.beginPath(); ctx.roundRect(left, y, w, 26, 13); ctx.fill();
    U.circle(ctx, left + 14, y + 13, 4, color);
    ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, left + 24, y + 17.5);
  }
  function handle(ctx, x) {
    ctx.fillStyle = C.bg + '80'; ctx.fillRect(x - 2.5, 0, 5, VIEW); ctx.fillStyle = C.ink; ctx.fillRect(x - 1, 0, 2, VIEW);
    const y = VIEW - 44; U.circle(ctx, x, y, 17, C.bg + 'a0'); U.circle(ctx, x, y, 15, C.ink);
    ctx.strokeStyle = C.bg; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    for (const s of [-1, 1]) { ctx.moveTo(x + s * 4, y - 4.5); ctx.lineTo(x + s * 8.5, y); ctx.lineTo(x + s * 4, y + 4.5); }
    ctx.stroke(); ctx.lineCap = 'butt'; ctx.lineWidth = 1;
  }
  function graph(ctx, t, amount) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, U.W, STRIP);
    const x0 = 118, w = U.W - x0 - 14, base = VIEW + STRIP - 13, tall = 32, X = (s) => x0 + (s / LOOP) * w;
    U.text(ctx, 'Wet ground', 14, VIEW + 26, C.ink, 12); U.text(ctx, 'over one storm', 14, VIEW + 41, C.mute, 11);
    ctx.fillStyle = C.blue + '1c'; ctx.fillRect(X(2.4), VIEW + 6, X(15) - X(2.4), base - VIEW - 6);
    U.text(ctx, 'raining', X(8.7), base - 9, C.blue, 11, 'center');
    ctx.fillStyle = C.line; ctx.fillRect(x0, base, w, 1);
    for (const [read, color] of [[overlay, C.bad], [weather, C.good]]) {
      ctx.beginPath(); ctx.moveTo(x0, base);
      for (let k = 0; k <= 240; k++) { const s = (k / 240) * LOOP; ctx.lineTo(X(s), base - read(s, amount).wet * tall); }
      if (color === C.good) { ctx.lineTo(X(LOOP), base); ctx.fillStyle = color + '1f'; ctx.fill(); } ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.lineWidth = 1;
    }
    ctx.fillStyle = C.ink; ctx.fillRect(X(t) - 0.75, VIEW + 6, 1.5, base - VIEW - 6);
    U.circle(ctx, X(t), base - overlay(t, amount).wet * tall, 3.5, C.bad, C.bg); U.circle(ctx, X(t), base - weather(t, amount).wet * tall, 3.5, C.good, C.bg);
  }

  define('weather-effects', {
    h: VIEW + STRIP, duration: LOOP, fidelity: 'live-gpu',
    modelNote: 'The cabin was rendered once and kept in layers. Your GPU relights it every frame, tests each drop against a height map of the roof and mirrors the scene in the puddles.',
    tip: 'Drag the line',
    params: [
      { k: 'rain', label: 'Rain', min: 0, max: 1, step: 0.05, v: 1 },
      { k: 'roof', label: 'Show where rain can reach', type: 'bool', v: false },
    ],
    hint: 'Left of the line, rain is a layer on top of the picture: it falls through the roof, the ground is wet or dry at once and lightning is a white flash. Right of it, everything reads one weather state and a height map of the roof: the room stays dry, puddles fill and dry slowly, and lightning throws shadows.',
    init() { open(); return { t: OPENING, storms: 0, split: REST, held: false }; },
    update(S, dt, P, I) {
      S.t += dt; if (S.t >= LOOP) { S.t -= LOOP; S.storms += 1; }
      if (I?.mouse.down) { S.held = true; S.goal = clamp(I.mouse.x / U.W, 0.03, 0.97); }
      if (I?.keys.has('ArrowLeft')) { S.held = true; S.goal = clamp((S.goal ?? S.split) - dt * 0.5, 0.03, 0.97); }
      if (I?.keys.has('ArrowRight')) { S.held = true; S.goal = clamp((S.goal ?? S.split) + dt * 0.5, 0.03, 0.97); }
      if (!S.held) S.goal = REST - 0.17 * Math.sin((S.t - OPENING) * Math.PI * 2 / 12) ** 3;
      S.split = lerp(S.split, S.goal, 1 - Math.exp(-dt * 18));
    },
    draw(ctx, S, P) {
      const s = open(), now = weather(S.t, P.rain), layer = overlay(S.t, P.rain);
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, U.W, VIEW + STRIP);
      if (s.failed) U.text(ctx, 'This demo needs WebGL, which is not available in this browser', U.W / 2, VIEW / 2, C.bad, 12, 'center');
      else if (!s.ready) U.text(ctx, 'Loading the storm', U.W / 2, VIEW / 2, C.mute, 12, 'center');
      else s.draw(ctx, { t: S.t, clock: S.t + S.storms * LOOP, split: S.split, now, layer, roof: P.roof });
      graph(ctx, S.t, P.rain);
      if (!s.ready) return;
      const x = S.split * U.W;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x - 8, VIEW); ctx.clip(); label(ctx, 12, 12, 'Rain on top of the picture', C.bad); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(x + 8, 0, U.W, VIEW); ctx.clip(); label(ctx, U.W - 12, 12, 'Rain that knows the roof', C.good, 'right'); ctx.restore();
      handle(ctx, x);
      const wet = s.leaking(S.t + S.storms * LOOP, layer.rain);
      U.captions = [
        { color: C.bad, caption: wet ? `It rains in the living room: ${wet} drops indoors right now.` : 'The moment the rain stops, everything is dry again.' },
        { color: C.good, caption: now.rain > 0.02 ? 'The roof stops the rain. The ground gets wetter and the puddles fill.' : now.wet > 0.03 ? 'The rain is over. The puddles stay and dry slowly.' : 'Dry, until the first drops.' },
      ];
    },
  });

  open(); // this file is only on pages that show the storm, so it loads right away
})();
