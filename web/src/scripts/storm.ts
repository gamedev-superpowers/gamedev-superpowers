// Lightning in square pixels that hits the raised fist of the robot: a bolt now and then, and a storm when asked.

/** CSS pixels in one pixel of the lightning. */
const PIXEL = 3;
/** Where the fist is in the picture, as a share of its size. */
const FIST = [0.952, 0.2] as const;
const LAYERS = [
  { grow: 2, ink: '#ff5c4066' },
  { grow: 0, ink: '#fff6d2' },
];

type Point = [x: number, y: number];
interface Bolt {
  points: Point[];
  size: number;
  born: number;
  life: number;
}

const between = (low: number, high: number) => low + Math.random() * (high - low);

/** Halves the way again and again, each time a little off the line. */
function jag([fromX, fromY]: Point, [toX, toY]: Point, rough: number): Point[] {
  const length = Math.hypot(toX - fromX, toY - fromY);
  if (length < 7) return [[toX, toY]];
  const off = length * rough;
  const middle: Point = [(fromX + toX) / 2 + between(-off, off) / 2, (fromY + toY) / 2 + between(-off, off) * 0.3];
  return [...jag([fromX, fromY], middle, rough), ...jag(middle, [toX, toY], rough)];
}

/** Returns the function that calls the storm. */
export function mountStorm(canvas: HTMLCanvasElement, robot: HTMLElement) {
  const context = canvas.getContext('2d')!;
  let bolts: Bolt[] = [];
  let next = performance.now() + 900;
  let visible = false;
  let drawn = false;

  const on = (x: number, y: number): Point => {
    const sky = canvas.getBoundingClientRect();
    const body = robot.getBoundingClientRect();
    return [(body.left - sky.left + body.width * x) / PIXEL, (body.top - sky.top + body.height * y) / PIXEL];
  };
  const add = (from: Point, to: Point, { rough, size = 1, life, late = 0 }: { rough: number; size?: number; life: number; late?: number }) => {
    const points = [from, ...jag(from, to, rough)];
    bolts.push({ points, size, life, born: performance.now() + late });
    return points;
  };

  function strike(branches = 1, size = 2, late = 0) {
    const fist = on(...FIST);
    const points = add([fist[0] + between(-0.1, 0.2) * canvas.width, -4], fist, { rough: 0.5, size, life: between(190, 310), late });
    for (let i = 0; i < branches; i++) {
      const [x, y] = points[Math.floor(points.length * between(0.2, 0.7))];
      add([x, y], [x + between(-40, 40), y + between(18, 50)], { rough: 0.6, life: 130, late: late + 30 });
    }
  }

  function storm() {
    strike(3);
    strike(3, 1, 85);
    strike(3, 1, 170);
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * 2 * Math.PI;
      const from = on(0.55 + Math.cos(angle) * 0.36, 0.5 + Math.sin(angle) * 0.44);
      add(from, [from[0] + Math.cos(angle) * 34, from[1] + Math.sin(angle) * 34], { rough: 0.42, life: between(150, 310), late: between(100, 360) });
    }
    delete robot.dataset.hit;
    void robot.offsetWidth;
    robot.dataset.hit = '';
  }

  function paint(now: number) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const { grow, ink } of LAYERS) {
      context.fillStyle = ink;
      for (const { points, size, born } of bolts) {
        if (now < born) continue;
        const side = size + grow;
        for (let i = 1; i < points.length; i++) {
          const [fromX, fromY] = points[i - 1];
          const [toX, toY] = points[i];
          const steps = Math.ceil(Math.hypot(toX - fromX, toY - fromY)) || 1;
          for (let step = 0; step <= steps; step++) {
            context.fillRect(Math.round(fromX + ((toX - fromX) * step) / steps) - (side >> 1), Math.round(fromY + ((toY - fromY) * step) / steps) - (side >> 1), side, side);
          }
        }
      }
    }
  }

  const tick = (now: number) => {
    if (!visible) return;
    if (now > next) {
      strike();
      if (Math.random() < 0.5) strike(1, 2, 120);
      next = now + between(2600, 5800);
    }
    bolts = bolts.filter(({ born, life }) => now - born < life);
    if (bolts.length > 0 || drawn) paint(now);
    drawn = bolts.length > 0;
    requestAnimationFrame(tick);
  };

  robot.addEventListener('animationend', () => delete robot.dataset.hit);
  new ResizeObserver(() => {
    canvas.width = Math.ceil(canvas.offsetWidth / PIXEL);
    canvas.height = Math.ceil(canvas.offsetHeight / PIXEL);
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) requestAnimationFrame(tick);
  }).observe(canvas);
  return storm;
}
