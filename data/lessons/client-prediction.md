## Why waiting for the server feels wrong

In a competitive multiplayer game, the server has to decide what is true. Otherwise a player with a changed client could teleport or walk through walls.

The simplest loop works like this:

1. The client sees that `D` (move right) is pressed and sends this input to the server.
2. The server simulates it and sends back the new position.
3. The client draws the character there.

The trip to the server and back, the ==round-trip time== (RTT), often takes 100 ms. With this loop, every press is followed by ==6 frames in which nothing happens==. The character feels heavy and always a little late.

---

## Predict now, correct when the server answers

==Client-side prediction== runs the movement code on the client as soon as a key is pressed. It is exactly the code that the server runs. Every input also gets a number that goes up by one, its `tick`, so that both sides can talk about the same moment:

```text
Client timeline (100 ms RTT, 60 Hz ticks):
  tick 100: press Right -> predict locally -> send Cmd(100)  [stored in ring buffer]
  tick 101: hold Right  -> predict locally -> send Cmd(101)
  ...
  tick 106: Server replies: "After Cmd(100), authoritative state is S_100"
            1. Compare S_100 with our saved prediction P_100.
            2. Match within epsilon? Do nothing.
            3. Mismatch (e.g. another player bumped us)?
               Rewind state to S_100, then replay Cmd(101..106) in one frame.
```

When the server's answer for a tick arrives, the client compares it with what it had predicted. If the two differ, it goes back to the server's state and plays the later inputs again. This step is called ==reconciliation==. Your own character reacts at once, and ==the server still has the last word==.

---

## The code, with two ring buffers

The client keeps its last 1,024 inputs, and the state it predicted after each of them. Both lists are ring buffers, which start again at the front when they are full. `simulateMove` is the same function on both sides. `onServerAck` compares, goes back and replays. A correction would make the picture jump, so that distance goes into `visualErrorOffset`, and the picture catches up over a few frames.

```cpp
struct InputCmd {
    uint32_t tick;
    float    moveX, moveY;
    bool     jump;
};

struct PlayerState {
    float x, y, vx, vy;
    bool  grounded;
};

// The client and the server are both compiled with this function.
PlayerState simulateMove(PlayerState s, const InputCmd& cmd, float dt) {
    s.vx = cmd.moveX * 6.0f;
    if (cmd.jump && s.grounded) { s.vy = 8.5f; s.grounded = false; }
    s.vy -= 22.0f * dt;
    s.x  += s.vx * dt;
    s.y  += s.vy * dt;
    if (s.y <= 0.0f) { s.y = 0.0f; s.vy = 0.0f; s.grounded = true; }
    return s;
}

static constexpr uint32_t BUF_SIZE = 1024; // ~17 seconds at 60 Hz
InputCmd    cmdRing[BUF_SIZE];
PlayerState stateRing[BUF_SIZE];
uint32_t    clientTick = 0;
PlayerState currentState{};
Vec2        visualErrorOffset{0, 0}; // added to the drawn position, and shrunk every frame

void onClientTick(const InputCmd& rawInput, float dt) {
    ++clientTick;
    InputCmd cmd = rawInput;
    cmd.tick = clientTick;

    // 1. Predict immediately and save both input & predicted state
    currentState = simulateMove(currentState, cmd, dt);
    cmdRing[clientTick % BUF_SIZE]   = cmd;
    stateRing[clientTick % BUF_SIZE] = currentState;

    sendToServer(cmd);
}

void onServerAck(uint32_t ackTick, PlayerState authState, float dt) {
    if (ackTick > clientTick || clientTick - ackTick >= BUF_SIZE) return;

    const PlayerState& predicted = stateRing[ackTick % BUF_SIZE];
    float dx = authState.x - predicted.x;
    float dy = authState.y - predicted.y;
    if (dx * dx + dy * dy < 1e-4f) return; // the prediction was right

    // 2. Misprediction: record visual offset before snapping simulation
    PlayerState oldRendered = currentState;

    // 3. Go back to the server's state and replay every input it has not answered yet
    PlayerState replayed = authState;
    stateRing[ackTick % BUF_SIZE] = replayed;
    for (uint32_t t = ackTick + 1; t <= clientTick; ++t) {
        replayed = simulateMove(replayed, cmdRing[t % BUF_SIZE], dt);
        stateRing[t % BUF_SIZE] = replayed;
    }
    currentState = replayed;

    // 4. Hide a small correction by blending it
    float errX = oldRendered.x - currentState.x;
    float errY = oldRendered.y - currentState.y;
    if (errX * errX + errY * errY < 4.0f) { // < 2 meters: smooth out
        visualErrorOffset.x += errX;
        visualErrorOffset.y += errY;
    } else {
        visualErrorOffset = {0, 0}; // too far to blend, so jump
    }
}
```
```plain
Moves your own character at once, without waiting for the server, and corrects it if the server disagrees.

1. The rules of movement are one function. Your computer and the server run the same one.
2. When you press a key, your computer moves the character right away. It notes the key and the result, and sends the key to the server.
3. Some time later, the server answers where you were at that moment. If this matches the note, nothing happens.
4. If it does not, go back to the server's answer, and play all the keys since then again from there.
5. A correction of less than 2 meters is hidden: the picture slides over to the right place. A larger one jumps.
```

---

## Why predictions go wrong

==A correction now and then is normal==. If every update pulls the character back, which players call rubber-banding, look for one of these causes:

1. The movement code or the time step differs. If the client moves with a variable `dt` and the server with fixed steps at 60 Hz, they disagree on every jump. Both sides need the same movement math and the same fixed `dt`.
2. The server knows something that the client did not predict, such as knockback, a moving platform, a speed buff or a stamina limit. Simulate it on the client in the same way, or send it along with the server's answer. `authState` has to hold the velocity, the grounded flag, the coyote timer and the cooldowns as well as `x` and `y`.
3. An input was lost. If `Cmd(102)` never arrives, the server misses a tick and ends up somewhere else. UDP does not send lost packets again, so put the last 3 to 5 inputs into every packet. One `InputCmd` is about 8 to 12 bytes, and sending four of them costs about 40 bytes.

> [!TIP] Predict yourself, interpolate everyone else
> You can predict the local player, because you know which keys are pressed. For the others you do not. They are drawn a little in the past, typically 50 to 100 ms, so that there are always two known positions to move between. This is called snapshot interpolation.

## Common mistakes

- Effects play again during the replay. Replaying 6 ticks runs their code once more, and with it every footstep, jump sound and muzzle flash. Put sounds and visual effects behind `if (!isReplaying)`.
- The camera jumps for a correction of 2 cm. Small corrections are common, for example on slopes, and a jump each time is unpleasant to watch. Add small errors to `visualErrorOffset` and shrink it in every frame with `offset *= exp(-18 * dt)`, which halves it about every 40 ms.
- The server's answer leaves out part of the movement state. If it holds `(x, y)` without `(vx, vy, grounded, dashTimer)`, the replay starts with the client's old velocity and ends farther off than before.
