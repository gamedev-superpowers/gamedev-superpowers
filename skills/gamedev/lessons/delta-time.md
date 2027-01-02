# Delta time

Also called: dt, deltaTime, frame-rate independent, framerate independence, movement speed differs on fast monitors, time step, Time.deltaTime, frame independent movement, lerp smoothing, exponential smoothing, unscaledDeltaTime, FInterpTo.

Move by seconds, not by frames. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/delta-time/

## Symptoms

- the game feels different on another computer or refresh rate
- game runs faster on faster machines
- smoothing/follow speed changes with frame rate
- objects teleport after a hitch

## Use it when

Use it for everything that happens over time on screen: movement, timers, fades, camera follow. Use a fixed timestep for physics and for anything that must give the same result every run, because dt keeps the speed right but still changes the exact path.

## Not when

Do not multiply by dt for one-time changes (a jump impulse, a shot, a spawn), for mouse or touch movement (it already reports distance), or in a turn-based or tick-based game. Do not rely on a variable dt for physics, replays or anything that must give the same result every run: use a fixed timestep there. Smoothing written as lerp(a, b, 0.1) or lerp(a, b, k * dt) is still frame-rate dependent; use 1 - exp(-rate * dt). A game that is locked to one fixed update rate and has no frame-rate variation can skip it, but the habit costs nothing.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Whether speeds are multiplied by the frame's duration exactly once.
- Order of integration: updating velocity before or after position changes jump height with the frame rate.
- Fixed step: physics and rules at their own rate make the result independent of the frame rate.
- Interpolation between fixed steps: without it, a fixed step looks jerky on a fast display.
- Cap on a long frame: stops objects from passing through walls after a hitch, and slows the game for that frame.
- Smoothing formula: a constant lerp factor for each frame converges faster at a higher frame rate.
- Frame pacing: uneven presentation looks like a movement bug even when every step is right.
- Time scale: pause and slow motion must reach timers, animation and sound too.

## Shipping bar

What a shipped version does that a first working version leaves out: Rocket League runs its physics at a fixed 120 steps a second, about 8 ms each, whatever the rendering does. At 60 steps, the same shot from a start a few units away sent the ball on a clearly different path, because the car was already deep inside the ball when the contact was found. At 120 the results were much more consistent. The fixed step also makes the simulation repeatable, which the networking depends on.

Signs of the first-try version, to look for in a render or a run:
- Jump height or top speed changes with the frame rate
- A hitch sends a fast object through a wall
- The same shot gives a different result on a faster machine
- Camera smoothing is tighter at 144 fps than at 60

From [It IS Rocket Science! The Physics of Rocket League Detailed](https://www.youtube.com/watch?v=ueEmiDM94IE).

## Targets and checks

Write a test that runs movement at a steady speed for 2 s of game time with fake dt values of 1/30, 1/60, 1/144 and 1/240 and assert the final positions agree within 1%. Do the same for smoothing. Run a fade and a timer too, and assert they end within one frame of each other. Leave jumps out: their height changes with a variable step, which is what a fixed timestep is for. Inject one 0.5 s frame and assert dt is capped near 0.1 and nothing tunnels through a wall. Cap the real game at 30 fps for a minute and check that speeds look unchanged. Runnable recipes: [feel](../../game-verify/feel.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write speeds in units per second and multiply by the frame's duration once, when adding them to a position. An acceleration is also multiplied by it once, when you add it to the velocity. Apply one-time changes such as a jump as they are, without dt. For smoothing, use the blend factor 1 - exp(-rate * dt). Cap a very long frame at about 0.1 s, and accept that the game slows down for that moment.

- **Unity:** Time.deltaTime in Update (and it returns fixedDeltaTime inside FixedUpdate). Time.maximumDeltaTime clamps big frames. Time.unscaledDeltaTime ignores timeScale.
- **Unreal:** DeltaSeconds in Tick. FMath::FInterpTo/VInterpTo take dt but are not exactly frame-rate independent at low frame rates; for exact smoothing use the exp form.
- **Godot:** `delta` in _process / _physics_process. Use `lerp(a, b, 1.0 - exp(-k * delta))`.
- **Web:** requestAnimationFrame passes a timestamp in milliseconds. Subtract the last one and divide by 1000, because the callback follows the refresh rate of the screen. Most browsers stop calling it in a hidden tab, so clamp the first step after the return. In Three.js, Timer with timer.connect(document) leaves the hidden time out. Docs: [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame), [Timer](https://threejs.org/docs/#api/en/core/Timer).

## Traps

Multiplying twice, once when computing the velocity and again when moving, so the character gets slower as the frame rate goes up. Multiplying mouse movement by dt; the mouse already reports how far it moved. Using the game's dt for a pause menu that runs while game time is stopped. Testing on a single monitor. Cap the game at 30 fps for a minute and these mistakes show up.

## In VR

Headsets refresh at 72 to 144 Hz depending on the device and mode (Quest 72/90/120, Valve Index up to 144, PSVR2 90/120), and runtimes can drop to half rate with reprojection when frames are missed. Code that assumed 60 fps breaks in a VR port: tie every per-frame constant to delta time and test at the lowest and highest rate you ship.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Lerp smoothing is broken](https://www.youtube.com/watch?v=LSNQuFEDOyQ) (Freya Holmér, 2024). Shows why `lerp(a, b, k)` per frame depends on frame rate and derives the exact fix: `lerp(a, b, 1 - exp(-decay * dt))`.
  - Verified fact: Frame-rate-independent exponential smoothing: next = target + (current - target) * exp(-decay * dt), equivalently lerp(current, target, 1 - exp(-decay * dt)).
  - Verified fact: Naive lerp(a, b, k * dt) diverges across frame rates and overshoots when k * dt > 1.
- [Improved Lerp Smoothing](https://www.gamedeveloper.com/programming/improved-lerp-smoothing-) (Scott Lembcke (Howling Moon Software), 2018). Written version of the same derivation, with the 'fraction remaining after one second' parameterisation designers like.
- [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/) (Glenn Fiedler, 2004). Explains why variable dt is fine for rendering and simple motion but not for physics, and leads into the fixed timestep.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 8 The Game Loop and Real-Time Simulation (measuring and clamping time)). How engines measure frame time, why dt is clamped after breakpoints and hitches, and time scaling.
- [Idle and Physics Processing](https://docs.godotengine.org/en/stable/tutorials/scripting/idle_and_physics_processing.html) (Godot Engine). Compare per-frame callbacks with the separate physics clock.
- [It IS Rocket Science! The Physics of Rocket League Detailed](https://www.youtube.com/watch?v=ueEmiDM94IE) (Jared Cone (Psyonix), 2018, Minutes 5 to 8). Why a shipped physics game chose a fixed step and doubled its rate, with the same shot at both rates.

Shipped games:

- **Shadow of the Colossus (2018)**: Bluepoint kept the original gameplay code running and built its own engine under it for rendering, memory, files and audio, checking against the old game at every step. [Beyond the Remake of 'Shadow of the Colossus': A Technical Perspective](https://www.youtube.com/watch?v=fcBZEZWGYek)
