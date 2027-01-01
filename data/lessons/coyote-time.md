## Why an exact ground check feels wrong

The simplest jump check asks two things: was the button just pressed, and is the character on the ground?

```cpp
if (justPressedJump && isGrounded) {
    vy = JUMP_VELOCITY;
}
```

Let somebody play with this for a minute, and you will hear: "The jump button didn't work."

The button did work, but ==the press came too late==. The reason is how people react:

- Healthy adults need about 213 ms to react to something they see ([Woods et al., 2015](https://doi.org/10.3389/fnhum.2015.00131)). So nobody can wait until the edge is there and then press in time. Players aim the press ahead.
- At 60 fps, one frame lasts only 16.67 ms.
- A player who runs toward a cliff wants to jump at the very edge. When the press comes 2 to 5 frames late (33 to 83 ms), the feet have already left the ground.
- The check above ignores that press, and the character falls into the pit.

With ==coyote time==, the game still accepts the jump for a short time after the character has walked off a ledge, typically 80 to 120 ms. The name comes from Wile E. Coyote, who runs on over thin air for a moment before he falls.

---

## Coyote time and input buffering in one controller

Coyote time helps when a press comes a little late, after the character has left the ledge. ==Input buffering== helps when it comes a little early, just before the feet touch the ground.

Both fit into the same small controller. It has two timers that count down, and ==they count seconds, never frames==:

```cpp
struct JumpController {
    static constexpr float COYOTE_TIME  = 0.11f; // 110 ms grace after walking off ledge
    static constexpr float BUFFER_TIME  = 0.10f; // 100 ms memory before landing
    static constexpr float JUMP_SPEED   = 11.5f;
    static constexpr float CUT_MULT     = 0.50f; // release jump early for short hop

    float coyoteTimer = 0.0f;
    float bufferTimer = 0.0f;
    bool  wasJumping  = false;
    bool  cutReady    = false; // this jump may still be cut short

    void step(float dt, bool grounded, bool jumpPressed, bool jumpHeld, float& vy) {
        // 1. Refresh coyote timer only while grounded and not on the takeoff frame.
        if (grounded && !wasJumping) {
            coyoteTimer = COYOTE_TIME;
        } else {
            coyoteTimer = std::max(0.0f, coyoteTimer - dt);
        }

        // 2. Refresh jump buffer on a fresh button edge.
        if (jumpPressed) {
            bufferTimer = BUFFER_TIME;
        } else {
            bufferTimer = std::max(0.0f, bufferTimer - dt);
        }

        // 3. Jump if both windows are open, then close both.
        if (bufferTimer > 0.0f && coyoteTimer > 0.0f) {
            vy = JUMP_SPEED;
            coyoteTimer = 0.0f; // no second jump during the coyote window
            bufferTimer = 0.0f; // no second jump from the same press
            wasJumping  = true;
            cutReady    = true;
        }

        // 4. Clear takeoff lock once upward velocity separates from floor
        if (!grounded || vy <= 0.0f) {
            wasJumping = false;
        }

        // 5. Variable jump height: letting go while rising trims upward speed, once per jump
        if (cutReady && !jumpHeld && vy > 0.0f) {
            vy *= CUT_MULT;
            cutReady = false;
        }
    }
};
```
```plain
A jump that forgives small timing errors, with two countdowns.

1. The first is full while you stand on the ground. After you walk off a ledge, it runs for 110 ms.
2. The second starts when you press jump, and runs for 100 ms.
3. If neither has run out, you jump. Both are set to zero, so that one press gives one jump.
4. If you let go of the button on the way up, the speed is halved, and the jump gets shorter. This happens only once per jump.
```

---

## Typical values

| Setting | Typical range | When it is too short | When it is too long |
| --- | --- | --- | --- |
| Coyote window | 80 to 120 ms (5 to 7 frames at 60 Hz) | Jumps fail, and players blame the controller | The character visibly jumps from the air |
| Jump buffer | 80 to 120 ms (5 to 7 frames at 60 Hz) | Some jumps in quick succession fail | The character hops after the player has changed their mind |

Celeste uses about 100 ms for its coyote window (6 frames at 60 Hz). It also pushes the character around corners that the head just touches (corner correction), and it ==halves gravity at the top of a jump== while the button is held.

> [!WARNING] Do not hide a ground check that flickers
> If jumps get lost while players stand on a slope or on a seam between two tiles, the ground check probably switches between `true` and `false` from step to step. Repair that first, for example with a short cast downward and a limit for how steep the ground may be. Coyote time would only hide the bug until somebody walks off a steep ramp.

---

## Common mistakes

- Leaving the timer running after a jump. If `coyoteTimer` is not set to 0 when the character jumps, a second tap while the window is open gives ==a second jump in the air==.
- Trusting the ground check in the first frame of a jump. It often runs before the character has moved up, so `grounded` is still `true` and fills `coyoteTimer` again. Use a flag such as `wasJumping`, or check that `vy <= 0`.
- Counting frames. `coyoteFrames = 6` means 100 ms at 60 Hz, 42 ms at 144 Hz and 200 ms at 30 Hz. Subtract `dt` instead.
- Switching to the falling pose in the first frame in the air. A jump that the game allows then looks like a mistake. Keep the running pose for 2 to 3 frames, or until the character falls faster than a small limit.
