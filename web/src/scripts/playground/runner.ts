import { fill, words } from '../words';
import { GRAVITY, JUMP_SPEED, SPEED, platformAt, wrap } from './level';

export interface Techniques {
  coyote: boolean;
  buffer: boolean;
  squash: boolean;
  particles: boolean;
  parallax: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export interface Verdict {
  text: string;
  ok: boolean;
}

const COYOTE_WINDOW = 0.12;
const BUFFER_WINDOW = 0.1;
const NOTICE_WINDOW = 0.18;
const FALL_LIMIT = 60;
const RESPAWN_HEIGHT = -58;
const RESPAWN_DELAY = 0.6;
const LANDING_MARGIN = 45;
const LEDGE_TOLERANCE = 3;

const milliseconds = (seconds: number) => Math.round(seconds * 1000);

export class Runner {
  x = 0;
  y = 0;
  velocity = 0;
  grounded = true;
  fallen = false;
  falls = 0;
  stretch = 0;
  particles: Particle[] = [];
  verdict: Verdict | null = null;

  private jumped = false;
  private airTime = 0;
  private sincePress = Infinity;
  private sinceFall = 0;
  private dustTimer = 0;

  constructor(readonly techniques: Techniques) {}

  step(dt: number, x: number, pressed: boolean) {
    this.sincePress += dt;
    this.stretch *= Math.exp(-9 * dt);
    this.updateParticles(dt);
    if (this.fallen) return this.recover(dt, x);

    this.x = x;
    const ground = platformAt(x);
    if (pressed) this.press();

    if (this.grounded) {
      if (ground) this.runDust(dt);
      else this.grounded = false;
    }
    if (this.grounded) return;

    const previousY = this.y;
    this.airTime += dt;
    this.velocity += GRAVITY * dt;
    this.y += this.velocity * dt;

    if (ground && this.velocity >= 0 && this.y >= ground.top) {
      if (previousY <= ground.top + LEDGE_TOLERANCE) this.land(ground.top);
      else this.fall();
    } else if (this.y > FALL_LIMIT) {
      this.fall();
    }
  }

  private press() {
    const missedLedge = !this.grounded && !this.jumped;
    this.sincePress = 0;
    if (this.grounded) return this.jump();
    if (!missedLedge || this.airTime > NOTICE_WINDOW) return;

    const ms = milliseconds(this.airTime);
    if (this.techniques.coyote && this.airTime < COYOTE_WINDOW) {
      this.verdict = { text: fill(words.playground.lateOk, { ms }), ok: true };
      this.jump();
    } else {
      this.verdict = { text: fill(words.playground.late, { ms }), ok: false };
    }
  }

  private jump() {
    this.velocity = -JUMP_SPEED;
    this.grounded = false;
    this.jumped = true;
    this.airTime = 0;
    this.sincePress = Infinity;
    this.stretch = 1;
    this.burst(5);
  }

  private land(top: number) {
    this.y = top;
    this.velocity = 0;
    this.grounded = true;
    this.jumped = false;
    this.airTime = 0;
    this.stretch = -1;
    this.burst(8);

    if (this.sincePress > NOTICE_WINDOW) return;
    const ms = milliseconds(this.sincePress);
    if (this.techniques.buffer && this.sincePress < BUFFER_WINDOW) {
      this.verdict = { text: fill(words.playground.earlyOk, { ms }), ok: true };
      this.jump();
    } else {
      this.verdict = { text: fill(words.playground.early, { ms }), ok: false };
      this.sincePress = Infinity;
    }
  }

  private fall() {
    this.fallen = true;
    this.falls += 1;
    this.sinceFall = 0;
  }

  private recover(dt: number, x: number) {
    this.sinceFall += dt;
    this.velocity += GRAVITY * dt;
    this.y += this.velocity * dt;
    const ground = platformAt(x);
    if (this.sinceFall < RESPAWN_DELAY || !ground || ground.end - wrap(x) < LANDING_MARGIN) return;
    this.x = x;
    this.y = RESPAWN_HEIGHT;
    this.velocity = 0;
    this.airTime = 0;
    this.fallen = false;
    this.grounded = false;
    this.jumped = true;
    this.sincePress = Infinity;
  }

  private runDust(dt: number) {
    this.dustTimer += dt;
    if (this.dustTimer < 0.13) return;
    this.dustTimer = 0;
    this.burst(1);
  }

  private burst(count: number) {
    if (!this.techniques.particles) return;
    for (let index = 0; index < count; index += 1) {
      this.particles.push({
        x: this.x - 2 + Math.random() * 4,
        y: this.y - 1,
        vx: (Math.random() - 0.5) * SPEED * 0.6,
        vy: -10 - Math.random() * 26,
        life: 0.25 + Math.random() * 0.25,
      });
    }
  }

  private updateParticles(dt: number) {
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 70 * dt;
      particle.life -= dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
  }
}
