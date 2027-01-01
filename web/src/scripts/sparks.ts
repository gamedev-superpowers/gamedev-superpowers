// Lightning in square pixels along the edge of a button: now and then by itself, all the time under the pointer.

/** CSS pixels in one pixel of the lightning. */
const PIXEL = 2;
/** How far outside the button it can reach, as in --spark-reach. */
const REACH = 22;
const LAYERS = [
  { width: 2, ink: '#ff9a5a80' },
  { width: 1, ink: '#fff6d2' },
];

type Point = [x: number, y: number];
interface Arc {
  points: Point[];
  born: number;
  life: number;
}

const between = (low: number, high: number) => low + Math.random() * (high - low);

export function mountSparks(button: HTMLElement) {
  const canvas = button.appendChild(document.createElement('canvas'));
  const context = canvas.getContext('2d')!;
  let width = 0;
  let height = 0;
  let radius = 0;
  let arcs: Arc[] = [];
  let next = performance.now() + between(900, 2400);
  let hot = false;
  let visible = false;
  let drawn = false;

  /** A point on the outline, and the direction that leads away from the button there. */
  const outline = (distance: number): [x: number, y: number, outX: number, outY: number] => {
    const across = width - 2 * radius;
    const down = height - 2 * radius;
    const corner = (Math.PI * radius) / 2;
    const turn = (x: number, y: number, start: number, at: number): [number, number, number, number] => {
      const angle = start + at / radius;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, Math.cos(angle), Math.sin(angle)];
    };
    const parts: [length: number, at: (d: number) => [number, number, number, number]][] = [
      [across, (d) => [radius + d, 0, 0, -1]],
      [corner, (d) => turn(width - radius, radius, -Math.PI / 2, d)],
      [down, (d) => [width, radius + d, 1, 0]],
      [corner, (d) => turn(width - radius, height - radius, 0, d)],
      [across, (d) => [width - radius - d, height, 0, 1]],
      [corner, (d) => turn(radius, height - radius, Math.PI / 2, d)],
      [down, (d) => [0, height - radius - d, -1, 0]],
      [corner, (d) => turn(radius, radius, Math.PI, d)],
    ];
    let rest = distance % (2 * (across + down) + 4 * corner);
    for (const [length, at] of parts) {
      if (rest <= length) return at(rest);
      rest -= length;
    }
    return [radius, 0, 0, -1];
  };

  const strike = () => {
    const length = between(34, 104);
    const start = Math.random() * 2 * (width + height);
    const points: Point[] = [];
    for (let at = 0; at <= length; at += 7) {
      const [x, y, outX, outY] = outline(start + at);
      const reach = Math.sin((at / length) * Math.PI) * between(3, 14);
      points.push([x + outX * reach + between(-4.5, 4.5), y + outY * reach + between(-4.5, 4.5)]);
    }
    arcs.push({ points, born: performance.now(), life: between(70, 160) });
  };

  const dot = (x: number, y: number, size: number) =>
    context.fillRect(Math.round((x + REACH) / PIXEL) - (size >> 1), Math.round((y + REACH) / PIXEL) - (size >> 1), size, size);

  const paint = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const { width: size, ink } of LAYERS) {
      context.fillStyle = ink;
      for (const { points } of arcs) {
        for (let i = 1; i < points.length; i++) {
          const [fromX, fromY] = points[i - 1];
          const [toX, toY] = points[i];
          const steps = Math.ceil(Math.hypot(toX - fromX, toY - fromY) / PIXEL);
          for (let step = 0; step <= steps; step++) dot(fromX + ((toX - fromX) * step) / steps, fromY + ((toY - fromY) * step) / steps, size);
        }
      }
    }
  };

  const tick = (now: number) => {
    if (!visible) return;
    if (now > next) {
      strike();
      if (hot) strike();
      else setTimeout(strike, 90);
      next = now + (hot ? between(45, 105) : between(1700, 4300));
    }
    arcs = arcs.filter(({ born, life }) => now - born < life);
    if (arcs.length > 0 || drawn) paint();
    drawn = arcs.length > 0;
    requestAnimationFrame(tick);
  };

  button.addEventListener('pointerenter', () => {
    hot = true;
    next = 0;
  });
  button.addEventListener('pointerleave', () => {
    hot = false;
    next = performance.now() + 1500;
  });
  new ResizeObserver(() => {
    width = button.offsetWidth;
    height = button.offsetHeight;
    radius = Math.min(height / 2, parseFloat(getComputedStyle(button).borderRadius) || 0);
    canvas.width = Math.ceil((width + REACH * 2) / PIXEL);
    canvas.height = Math.ceil((height + REACH * 2) / PIXEL);
  }).observe(button);
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) requestAnimationFrame(tick);
  }).observe(button);
}
