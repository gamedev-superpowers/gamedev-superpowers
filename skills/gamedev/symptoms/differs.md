# Results differ between runs, machines or players

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Change only the frame rate. If the result changes, the cause is time handling. If it does not, look for a random seed, the load order or floating point differences between platforms.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Progression and balance

- progress differs between a fast and a slow device: [Idle and offline progress](../lessons/idle-and-offline-progress.md)
- move speed slowly drifts after many buffs are applied and removed: [Stat systems and modifiers](../lessons/stat-modifiers.md)

## Genres

- nobody uses the drift; drifting feels like steering on ice: [Arcade racers](../lessons/arcade-racers.md)

## Game feel

- shake is not frame-rate independent: [Screen shake](../lessons/screen-shake.md)

## Moving a character

- I keep drifting past what I want: [Swimming](../lessons/swimming.md)

## Aiming and shooting

- the camera drifts when I am not touching the controller; works on my controller but drifts on another: [Stick dead zones](../lessons/stick-dead-zones.md)

## Sprites and pixel art

- animation speed changes with frame rate: [Sprite sheet animation](../lessons/sprite-sheet-animation.md)

## 3D modeling

- checker squares differ in size: [Texel density](../lessons/texel-density.md)

## Sound and music

- footsteps out of sync with feet: [Sound variation and footstep systems](../lessons/sound-variation.md)
- layers drift out of sync with each other: [Adaptive music](../lessons/adaptive-music.md)
- notes drift away from the music as the song goes on; the chart is out of sync after pausing or alt-tabbing: [Rhythm game timing](../lessons/rhythm-game-timing.md)

## Game loop and time

- game runs faster on faster machines; smoothing/follow speed changes with frame rate: [Delta time](../lessons/delta-time.md)
- physics behaves differently at different frame rates; jumps reach different heights: [Fixed timestep](../lessons/fixed-timestep.md)
- my replay goes out of sync after a while; players drift apart in lockstep multiplayer; A replay diverges only when jobs complete in reverse order: [Deterministic simulation](../lessons/simulation-determinism.md)
- replays diverge only between platforms or compiler settings: [Fixed-point math](../lessons/fixed-point-math.md)

## Math you can see

- accumulated rotations drift and skew: [Quaternions](../lessons/quaternions.md)
- timer drifts after the game runs for a long time; results differ between debug and release builds: [Floating-point errors](../lessons/floating-point-errors.md)

## Gameplay systems

- multiplayer abilities desync or feel laggy because prediction was added per ability: [Ability systems: tags, costs, cooldowns](../lessons/gameplay-ability-system.md)
- multiplayer desyncs after building belts: [Conveyor belts](../lessons/conveyor-belts.md)

## Architecture

- a sound or achievement fires twice, or not at all, depending on load order: [Event bus and observer](../lessons/event-bus.md)
- replays slowly diverge from what happened; network desyncs that cannot be reproduced locally: [Command pattern](../lessons/command-pattern.md)
- pause state gets out of sync: [Game state stack](../lessons/game-state-stack.md)
- behavior differs between editor and build, or between runs: [Update order and tick groups](../lessons/update-order-and-tick-groups.md)
- NullReferenceException on Instance because a scene loaded in a different order: [Service locator and dependency injection](../lessons/service-locator-and-dependency-injection.md)

## Procedural generation

- the same seed gives a different world; generation differs between platforms: [Seeded noise](../lessons/seeded-noise.md)

## Tools and pipeline

- replay diverges after a few seconds: [Replay systems](../lessons/replay-systems.md)

## Collisions

- it only happens at low frame rates: [Tunneling](../lessons/tunneling.md)

## Physics

- joints drift apart or separate under load: [Constraints and solvers](../lessons/constraint-solvers.md)
- sand spreads further to one side and water drifts the same way every time: [Falling sand](../lessons/falling-sand.md)

## Cars and driving

- drifting feels fake: [Tire grip and slides](../lessons/tire-grip.md)

## Character animation

- animation and collider drift apart; root motion character desyncs or rubber-bands in multiplayer: [Root motion and motion warping](../lessons/root-motion.md)
- learned controller looks right for a moment and then slides or drifts; feet drift on turns the training data did not have: [Learned motion matching](../lessons/learned-motion-matching.md)

## How 3D is drawn

- attached effects drift on turns: [Coordinate spaces](../lessons/coordinate-spaces.md)

## A faster frame

- numbers differ wildly between runs because vsync or editor overhead is still on: [Profiling and instrumentation](../lessons/profiling-instrumentation.md)
- artifacts around fast-moving objects at low frame rates: [Frame generation](../lessons/frame-generation.md)

## Multiplayer

- game state differs per player: [Authority models](../lessons/authority-models.md)
- far away objects drift out of sync on clients: [State sync with a priority accumulator](../lessons/state-sync-priority.md)
- desync a few seconds into an online match: [Using a rollback library: GGPO](../lessons/using-ggpo.md)
- replays desync on the server: [Leaderboards](../lessons/leaderboards.md)
- players see different outcomes of the same battle; desyncs only between PC builds from different compilers or CPUs: [Deterministic lockstep and input replays](../lessons/deterministic-lockstep.md)
- desync that shows up minutes after its cause; the replay diverges from the match: [A simulation built for the network](../lessons/lockstep-architecture.md)
- desync after rollback: [Rollback netcode](../lessons/rollback-netcode.md)

## The first games and machines

- turn order bugs that cannot be reproduced: [From tabletop to code](../lessons/tabletop-roots-of-video-games.md)
