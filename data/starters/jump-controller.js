// Gravity and launch speed follow from the height of the jump and the time to its top.
const HEIGHT = 96, TIME_TO_TOP = 0.36; // pixels, seconds
const GRAVITY = (2 * HEIGHT) / TIME_TO_TOP ** 2;
const LAUNCH = -(2 * HEIGHT) / TIME_TO_TOP; // y points down, so up is negative
const COYOTE = 0.11, BUFFER = 0.10; // seconds
const FLOOR = 260;

const player = { y: FLOOR, vy: 0, grounded: true, coyote: 0, buffer: 0, canCut: false };

// input.jumpPressed is true only in the step in which the button goes down.
function stepPlayer(dt, input) {
  const p = player;
  p.coyote = p.grounded ? COYOTE : Math.max(0, p.coyote - dt);
  p.buffer = input.jumpPressed ? BUFFER : Math.max(0, p.buffer - dt);
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = LAUNCH;
    p.coyote = p.buffer = 0; // one press, one jump
    p.canCut = true;
  }
  if (p.canCut && !input.jumpHeld && p.vy < 0) {
    p.vy *= 0.5;
    p.canCut = false; // cutting it again in every step would kill the jump
  }
  p.y += p.vy * dt + 0.5 * GRAVITY * dt * dt; // exact at any frame rate
  p.vy += GRAVITY * dt;

  // Replace this floor with your tiles. Walking off a ledge has to set grounded to false.
  p.grounded = p.y >= FLOOR;
  if (p.grounded) { p.y = FLOOR; p.vy = 0; }
}
