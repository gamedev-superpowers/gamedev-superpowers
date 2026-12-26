import type { createLessonPlayer } from './lesson-demo';
import type { words } from './words';

type Player = Awaited<ReturnType<typeof createLessonPlayer>>;
type Frame = [x: number, y: number, width: number, height: number];

/**
 * A demo on the arcade PC of the home page. Its words are in data/translations/: `trick` is the technique that the lamp on the PC
 * switches off, `action` is what the red button does and `steer` what the stick moves.
 */
export interface Cartridge {
  slug: keyof typeof words.arcade;
  /** The game reads the arrow keys and Space itself. */
  plays?: boolean;
  /** The part of the picture that fills the glass. */
  frame(state: any): Frame;
  apply?(player: Player, on: boolean): void;
  /** Runs before every update. `burst` falls from 1 to 0 after a press of the red button, `stick` is -1, 0 or 1. */
  step?(player: Player, controls: { dt: number; on: boolean; burst: number; stick: number }): void;
  fire?(player: Player): void;
}

const clamp = (x: number, min: number, max: number) => Math.min(Math.max(x, min), max);

export const cartridges: Cartridge[] = [
  {
    slug: 'juice-and-feedback-layers',
    plays: true,
    frame: ({ px }) => [clamp(px - 60, 0, 248), 50, 392, 288],
    apply: ({ params }, on) => { params.n = on ? 8 : 0; },
    step({ state, input }) {
      // While it plays itself, the robot keeps close enough to the enemies for both to be in the picture.
      const game = state as { px: number };
      if (input.auto) game.px = Math.max(game.px, 215);
    },
  },
  {
    slug: 'what-is-game-feel',
    plays: true,
    frame: ({ b }) => [clamp(b.x - 193, 0, 254), 34, 386, 283],
    apply: ({ params }, on) => { Object.assign(params, { rt: on, polish: on }); },
  },
  {
    slug: 'mode-7',
    frame: () => [132, 29, 376, 275],
    apply: ({ params }, on) => { params.rows = Number(on); },
    step({ params, input }, { burst, stick }) {
      params.height = 22 + 24 * Math.sin(Math.min(1, burst * 1.4) * Math.PI / 2);
      input.mouse.inside ||= stick !== 0;
      if (stick) input.mouse.x = 320 + stick * 130;
    },
  },
  {
    slug: 'weather-effects',
    frame: () => [70, 34, 499, 366],
    step({ state }, { on, stick }) {
      const storm = state as { held: boolean; goal: number };
      storm.held = true;
      if (!stick) storm.goal = on ? 0.03 : 0.97;
    },
    fire: ({ state }) => { (state as { t: number }).t = 8.05; },
  },
  {
    slug: 'toon-shading',
    frame: ({ side = 1 }) => [320 * side, 34, 320, 235],
    step({ state }, { dt, on, burst, stick }) {
      const scene = state as { la: number; side?: number };
      scene.la += dt * (burst * 9 - stick * 3);
      const { side = Number(on) } = scene;
      scene.side = side + clamp(Number(on) - side, -dt * 5, dt * 5);
    },
  },
  {
    slug: 'cloth-simulation',
    frame: () => [118, 30, 404, 296],
    apply: ({ params }, on) => { params.brace = Number(on); },
    step({ params }, { dt, burst, stick }) {
      params.wind = 350 + 900 * burst;
      params.angle = clamp(params.angle + stick * dt * 60, -75, 75);
    },
  },
];
