## Hit stop and the 100 ms budget

A sword swing in an action game is fast: the blade crosses the enemy in two or three frames. At 60 fps that is 33 to 50 ms, and the frame in which the two touch lasts 17 ms. ==Hit stop== (also called hit-lag or hit pause) holds the attacker and the target still at the moment of contact, so that the player can see it. Masahiro Sakurai opened his game design video series with it. Jonasson and Purho use the same trick in their talk "Juice It or Lose It" to make the ball of a breakout game feel heavy.

While the freeze runs, the player's character does not respond. So each freeze is paid from a ==latency budget==, the time that can pass before the player notices a wait.

### Where the 100 ms comes from

Jakob Nielsen puts the limit at about 0.1 s. Up to there, a response feels immediate. After that, people notice that they are waiting. Fast games already spend part of this time before any hit stop:

| Stage | Rough cost at 60 fps (measure your own) |
| --- | --- |
| Input polling and game update | 8 to 17 ms |
| Render and display queue | 17 to 33 ms |
| Monitor scan-out and pixel response | 5 to 15 ms |
| All of this, before the game reacts | 30 to 65 ms |

The freeze adds to the time before the attacker can act again. With 50 ms for the stages above and a freeze of 120 ms, the next attack starts at least 170 ms after the hit, even if the button was pressed on time. That is why freezes are short, and why ==light hits get shorter ones than heavy hits==:

| Hit | Freeze | Frames at 60 fps |
| --- | --- | --- |
| Light jab, rapid hits | 0 to 50 ms | 0 to 3 |
| Normal attack | 60 to 80 ms | 4 to 5 |
| Heavy or finishing hit | 100 to 120 ms | 6 to 7 |
| Parry or knockout moment | up to 200 ms, once | 12 |

The long ones are for moments when the player is not expected to act anyway, such as the end of a fight.

### Rule 1: freeze only the fighters

The first idea is often to set the global time scale to zero. Then everything that uses scaled time stops: the timer that should end the freeze, the input buffer, the camera shake, the particles and the interface. Give each fighter a ==local pause== instead, and let everything that is only for show run on real time:

- Frozen: the animation, movement and attack timers of the attacker and the target.
- Running: input, particles, sound, camera shake, the interface and, if you like, other characters.
- Running on the target only: a tremble of one or two pixels, so that nobody takes the freeze for a stall.

### Rule 2: the longest freeze counts, up to a limit

A shotgun that lands eight pellets in one frame should not freeze eight times. Combine freezes with `max(current, new)`, ==never by adding them==, and set an upper limit. An attack that hits many times or in a wide area then feels as heavy as its heaviest hit, and the game does not stall.

### Rule 3: a stored press must not age during the freeze

A player who lands a hit and presses the next attack during the freeze expects it to come out. If the input buffer ages in real time, a freeze of 120 ms eats most of a 150 ms buffer, and the press is gone by the time the first attack ends. Let the buffer ==age on the fighter's own clock==, which stops during the freeze. Or make the buffer longer by the length of the freeze.

### A script with all three rules

This Node.js script runs all three rules, and shows what goes wrong when the buffer ages in real time:

```js
// Hit stop as a per-fighter local pause. Run: node hitstop.js
const STEP = 1 / 60;
const MAX_PAUSE = 0.12;          // budget cap for any single freeze, in seconds
const BUFFER = 0.15;             // how long a press is remembered
const ATTACK = 0.20;             // attack length on the fighter's own clock

function fighter(bufferClock) {
  return { bufferClock, pause: 0, t: 0, attackT: -1, buffered: null, bufferAge: 0, shake: 0, log: [] };
}

// strength 0..1 -> 50..120 ms; overlapping hits keep the longest pause, never the sum
function applyHitStop(f, strength) {
  f.pause = Math.min(MAX_PAUSE, Math.max(f.pause, 0.05 + 0.07 * strength));
  f.shake = Math.max(f.shake, 2 + 4 * strength);   // pixels of tremble, drawn on real time
}

function update(f, realDt, pressed) {
  if (pressed) { f.buffered = pressed; f.bufferAge = 0; }   // input is read every frame
  f.shake = Math.max(0, f.shake - realDt * 40);           // cosmetic effects never pause
  const frozen = f.pause > 0;
  if (f.buffered && (f.bufferClock === 'real' || !frozen) && (f.bufferAge += realDt) > BUFFER) f.buffered = null;
  if (frozen) { f.pause = Math.max(0, f.pause - realDt); return; }
  f.t += realDt;                                          // the fighter's local clock
  if (f.attackT >= 0 && (f.attackT += realDt) > ATTACK) f.attackT = -1;
  if (f.attackT < 0 && f.buffered) { f.log.push(`${f.buffered} at ${Math.round(f.t * 1000)} ms`); f.attackT = 0; f.buffered = null; }
}

// a heavy hit lands on frame 8; the player presses the next attack two frames into the freeze
for (const clock of ['real', 'local']) {
  const hero = fighter(clock);
  update(hero, STEP, 'slash1');
  for (let i = 0; i < 40; i++) {
    if (i === 8) applyHitStop(hero, 1);
    update(hero, STEP, i === 10 ? 'slash2' : null);
  }
  console.log(`buffer on ${clock} time: ${hero.log.join(', ')}`);
}

// a shotgun lands 8 pellets in one frame
const target = fighter('local');
for (let k = 0; k < 8; k++) applyHitStop(target, 0.3);
console.log(`8 pellets: pause ${Math.round(target.pause * 1000)} ms (summing would give ${Math.round(8 * (0.05 + 0.07 * 0.3) * 1000)} ms)`);
```
```plain
Freezes a fighter for a moment when a blow lands. That makes the blow feel heavy. Everything else goes on.

1. A hit sets a pause of 50 to 120 ms, depending on its strength. If several hits land together, the longest one counts. They are never added up.
2. During the pause, the clock of this fighter stands still. The shaking goes on.
3. Button presses are still read during the pause, and remembered for 150 ms.
4. The test plays the same two presses twice. If the memory runs out during the pause, the second attack is lost. If the memory pauses along with the fighter, the attack comes.
```

Output:

```text
buffer on real time: slash1 at 17 ms
buffer on local time: slash1 at 17 ms, slash2 at 233 ms
8 pellets: pause 71 ms (summing would give 568 ms)
```

With a buffer on real time, the second slash is lost. The player pressed on time and the game ignored it, which feels as if the controls were broken. With a buffer on the fighter's clock, it comes out in the first frame after the first attack ends. The shotgun freezes for 71 ms, where adding up would make it more than half a second.

### When hit stop hurts, and what else shows an impact

Hit stop is one of several ways to show an impact, and it does not suit every game with melee combat:

- Fights driven by momentum and physics, such as directional swings, mounted combat or blades that push against each other. Players follow the weapon through the whole swing. A pause in the middle makes ==distances hard to judge== and feels like lag.
- Fast fights against crowds, where a wide swing touches somebody every few frames. The freezes chop up the rhythm of the movement.
- Competitive online games, when the connection makes the freeze change the timing of a parry or a dodge for one player more than for the other.
- VR. A game cannot freeze the player's real hand, so the weapon would come loose from it.

Four other things make a hit feel heavy without taking control away. Look at them first:

1. The movement of the attacker. A clear wind-up, a fast swing and a recovery that cannot be skipped show weight before anything touches (`attack-phases-and-cancel-windows`, `timing-and-spacing`).
2. The reaction of the target. A flinch, a stagger or a push in the direction of the blow shows that the force arrives in the body (`physical-hit-reactions`).
3. The sound. Use a sharp crack with a low thump under it, change the pitch a little from hit to hit, and lower the background noise for a moment (`sound-variation`, `audio-ducking`).
4. Effects that show the direction, such as sparks, a trail behind the weapon, a short flash on the target or a small kick of the camera (`juice-and-feedback-layers`).

### Online games

In a networked game the attacker and the target may be simulated on different machines. If only one side pauses its simulation, ==the two drift apart by the length of the freeze== on every hit. There are two ways out. The freeze can be part of a simulation that both sides run in exactly the same way, which is common in fighting games with rollback. Or only the visuals freeze, which means the animation and the tremble. The simulation keeps moving, and the animation catches up afterwards.

### Common problems

| Symptom | Cause | Fix |
| --- | --- | --- |
| The game locks up after a hit | The freeze timer counts scaled time, which is zero | Count the freeze in real time, per fighter |
| The camera shake stops halfway | The shake uses scaled time | Run effects on unscaled time |
| Combo presses vanish | The input buffer ages during the freeze | Let the buffer age on the fighter's own clock |
| Attacks with many hits stall the game | The freezes are added up | `max(current, new)` with an upper limit |
| The freeze restarts in every frame of overlap | It is triggered by the overlap and not by a new contact | Trigger it once per hit ID |
| Light and heavy hits feel the same | Every freeze has the same length | Scale it from 50 to 120 ms by weight |
| The two machines disagree online | Only one of them paused the simulation | The same freeze on both sides, or a freeze of the visuals only |

### Sources

- Masahiro Sakurai, [Stop for Big Moments!](https://www.youtube.com/watch?v=OdVkEOzdCPw) and [Eight Hit Stop Techniques](https://www.youtube.com/watch?v=tycbMSjDDLg)
- Martin Jonasson and Petri Purho, "Juice It or Lose It", GDC Europe 2012: https://www.gdcvault.com/play/1016487/Juice-It-or-Lose
- Jakob Nielsen, "Response Time Limits", 1993: https://www.nngroup.com/articles/response-times-3-important-limits/
- Mark Brown, "Secrets of Game Feel and Juice", 2015: https://www.youtube.com/watch?v=216_5nu4aVQ
