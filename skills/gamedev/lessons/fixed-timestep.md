# Fixed timestep

Also called: fixed update, FixedUpdate, physics step, physics tick, timestep, accumulator, fix your timestep, physics interpolation, jittery movement, Time.fixedDeltaTime, physics ticks per second, game loop.

Physics that ticks at a steady rate. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/fixed-timestep/

## Symptoms

- pushing a physics body makes it vibrate or overlap a wall
- physics behaves differently at different frame rates
- jumps reach different heights
- objects jitter relative to the camera
- some button presses are ignored, more often at high frame rates
- one press triggers an action twice on a slow frame

## Use it when

Use it for physics, character controllers, fighting games, replays and network simulation. Read buttons every frame and hand them to the next step. A menu, a particle effect or a simple puzzle game does not need it.

## Not when

Do not add your own accumulator loop in an engine that already has one (FixedUpdate in Unity, _physics_process in Godot, physics substepping in Unreal); use it and add interpolation for rendering. Skip it for menus, simple puzzle games, particle effects and anything with no physics, replays or netcode. The signal that you need it: jump height or collision behaviour changes with frame rate, or things tunnel through walls on slow frames. A fixed step alone does not guarantee two machines agree, because floating-point and update order can differ.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Step rate: accuracy and cost, and how often the simulation can react to input.
- Steps allowed per frame, and whether the excess slows the game down or is dropped: behaviour after a slow frame.
- Render interpolation between the last two states: smooth motion on any display rate, showing a state up to one step old.
- Where input is latched: whether presses are lost or doubled.
- Order of systems inside the step: one-step lags and whether two runs agree.

## Shipping bar

What a shipped version does that a first working version leaves out: The render state is a blend of the previous and current simulation states, weighted by the time left in the accumulator divided by the step. The frame time added to the accumulator is clamped (0.25 s in the article's loop), so one long frame cannot ask for an unbounded number of steps.

Signs of the first-try version, to look for in a render or a run:
- Motion stutters when the display rate is not a multiple of the step rate (the article's case is a 60 fps display over 50 Hz physics)
- After one slow frame the simulation falls further and further behind instead of recovering

From [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/).

## Targets and checks

Feed identical tick commands at 30, 60 and 144 display frames per second. Compare the jump peak and final simulation state at equal tick counts. At 60 Hz with a five-step cap and local slowdown, start empty and inject 110 ms. Expect five steps, one discarded whole step and 0.6 steps left. Check smooth rendering during constant motion. Press on a zero-step frame and check the next tick consumes the press exactly once. Runnable recipes: [feel](../../game-verify/feel.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Accumulate elapsed time and advance simulation in fixed steps. Latch input where it arrives, in the render frame or the input event: record each press and release as an edge (a flag or a counter) and let the next fixed step consume it exactly once. Do not poll a 'just pressed' query inside the step unless the engine defines it per physics tick, because a frame with no step loses the press and a frame with two steps sees it twice. Sample held buttons and axes per step. Save previous and current poses, then interpolate only for rendering with the remaining fraction. Bound catch-up work. If local slowdown is acceptable, discard excess whole steps and retain the fraction. Preserve every numbered command in network or replay simulations.

- **Unity:** Read button-down events in Update (or an Input System callback) and set a flag that FixedUpdate consumes and clears: the down state is reset every frame, so FixedUpdate can miss it or see it twice. Moving a dynamic Rigidbody through its Transform bypasses normal contact motion. Use forces or a velocity controller (linearVelocity in Unity 6), preserving vertical motion. Use MovePosition for a kinematic body. Set Rigidbody interpolation on that moved body for smooth rendering; leave unrelated scripts and other bodies untouched unless they also move through Transform.
- **Unreal:** Project Settings > Physics: Substepping (Max Substep Delta Time, Max Substeps), or Tick Async Physics for a true fixed step.
- **Godot:** _physics_process at physics/common/physics_ticks_per_second; enable physics_interpolation (2D from 4.3, 3D from 4.4). Input.is_action_just_pressed is defined per frame or per physics tick, so it is safe to call inside _physics_process.
- **Web:** requestAnimationFrame is the render clock, never the step. Keep the accumulator in its callback and clamp the elapsed time, since most browsers stop the callback in a hidden tab. With Rapier, set world.timestep once to the length of your step in seconds and call world.step() once per step. Passing it the frame time makes the simulation unstable. Docs: [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame), [World.timestep](https://rapier.rs/javascript3d/classes/World.html).

## Traps

Having no limit on the steps. A slow frame asks for more steps, which make the next frame slower still, until the game locks up. Drawing only the last state, so motion stutters on a 144 Hz screen. Reading a button press inside the step, where a frame with no steps loses it. Assuming a fixed step makes two machines agree. Floating-point results and update order can still differ.

## In VR

Hand-held objects driven at a 50 Hz physics rate on a 90/120 Hz display look jittery. Either run physics at the display rate (e.g. fixedDeltaTime = 1/90 or 1/120) or interpolate, and test with fast swings.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/) (Glenn Fiedler, 2004). The canonical article: accumulator loop, spiral of death, and interpolation between the last two states for smooth rendering.
  - Verified fact: Clamp incoming frameTime (e.g. min(frameTime, 0.25)) before adding to accumulator to prevent spiral of death after hitches.
  - Verified fact: Step simulation strictly by fixed dt while accumulator >= dt, then render interpolated state: prev * (1 - alpha) + curr * alpha where alpha = accumulator / dt.
- [Game Programming Patterns](https://gameprogrammingpatterns.com/game-loop.html) (Robert Nystrom, 2014, Game Loop chapter). Compares the loop variants (variable, fixed, fixed update + variable render) with their trade-offs.
- [Integration Basics](https://gafferongames.com/post/integration_basics/) (Glenn Fiedler, 2004). Why the integrator (Euler vs semi-implicit vs RK4) matters, and why a fixed step makes it predictable.
- [Physics interpolation (introduction)](https://docs.godotengine.org/en/stable/tutorials/physics/interpolation/physics_interpolation_introduction.html) (Godot docs, 2024). Clear engine-side explanation of tick vs frame with diagrams.
- [DOOM source: g_game.c](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/g_game.c) (id Software, 1997, Demo record and playback). Demos store only each tic's player input (ticcmd); playback feeds those inputs back into the same deterministic game loop.
- [DOOM source: d_net.c — lockstep netplay](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/d_net.c) (id Software, 1997). Peers swap only ticcmds; no game tic runs until every player's input for it has arrived.
- [Game Engine Black Book: Wolfenstein 3D, 2nd ed.](https://fabiensanglard.net/gebbwolf3d/) (Fabien Sanglard, 2018, Software chapter, §Action Phase: 3D Renderer (Life of a Frame)). Variable tics made demo playback machine-dependent; the book compares this with DOOM's locked 35 Hz tic.
- [Game Engine Black Book: DOOM](https://fabiensanglard.net/gebbdoom/) (Fabien Sanglard, 2018, Software chapter, §Fixed Time Steps). DOOM's 35 Hz game tic: why it made demos and netplay deterministic and what it cost.
- [Determinism](https://box2d.org/posts/2024/08/determinism/) (Erin Catto). See why parallel creation order and floating-point contraction affect repeatability.
- [Input.GetButtonDown](https://docs.unity3d.com/ScriptReference/Input.GetButtonDown.html) (Unity Technologies). Why a button-down query belongs in Update and not in the fixed step.
  - Verified fact: The reference says to call it from Update, since the state gets reset each frame.
- [Input](https://docs.godotengine.org/en/stable/classes/class_input.html) (Godot Engine). How Godot defines a just-pressed query for both the frame and the physics tick.
  - Verified fact: is_action_just_pressed returns true when the action started being pressed in the current frame or physics tick, and only on that frame or tick.
- [It IS Rocket Science! The Physics of Rocket League Detailed](https://www.youtube.com/watch?v=ueEmiDM94IE) (Jared Cone (Psyonix), 2018, Minutes 5 to 8, and the client cost at minute 42). A tick rate chosen in a shipped game: 120 Hz physics for consistent ball hits, what it made more expensive, and why a lagging client has to rerun many ticks at once. The speaker says they wish they had found another fix.

Shipped games:

- **Overwatch**: An entity component system on a fixed tick made prediction and resimulation manageable: components hold state and no behavior, systems hold behavior and no state, and systems run in a set order. One-off state moved into singleton components. Large side effects such as impact effects are queued and created in one place later in the frame. ['Overwatch' Gameplay Architecture and Netcode](https://gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and)
- **Rocket League**: A fixed 120 Hz physics tick with client prediction and server corrections keeps a physics-driven car game playable online. [It IS Rocket Science! The Physics of 'Rocket League' Detailed](https://gdcvault.com/play/1024972/It-IS-Rocket-Science-The)
- **DOOM (1993)**: Every gameplay step runs at a fixed 35 tics per second and depends only on player input and a fixed random table. That makes demos tiny (input only) and lets netplay send just inputs in lockstep. The cost: one out-of-sync machine desyncs the whole game. [Game Engine Black Book: DOOM](https://fabiensanglard.net/gebbdoom/)
- **Halo Infinite**: Physics and networked simulation stay on a fixed 60 Hz step with interpolation between ticks, systems that can take the real frame time do, and a job graph with declared dependencies replaces the hand-made schedule. [One Frame in 'Halo Infinite'](https://www.youtube.com/watch?v=IUiNUky-ibM)
