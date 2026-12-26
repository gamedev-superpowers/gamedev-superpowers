# Rendering between physics ticks

Also called: render interpolation, accumulator alpha, teleport reset.

Smooth a moving body without moving its collider. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/physics-interpolation/

## Symptoms

- my character jitters but only when the camera moves
- movement stutters on a 144 Hz monitor although the frame rate is fine
- A portal leaves a one-frame streak across the level
- The camera judders at physics frequency even at 144 fps

## Not when

Do not add it to a transform the engine already interpolates. It shows the world one physics step late, so in a fighting or rhythm game raise the tick rate instead, or run physics at the display rate.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Blend between the last two steps: smooth, one step late
- Tick rate: a higher one shortens the delay and costs CPU
- What the camera follows: the raw body makes a smooth object look jittery
- Where the body is moved: a transform written every frame fights the interpolation
- Uneven frame times: if everything stutters, not only physics bodies, look at frame pacing

## Targets and checks

At 25% remainder assert the displayed point is 45 for samples 40 and 60, while the simulation stays at 60. Render constant speed at 144 fps over 60 Hz and assert that the drawn position moves by the same amount in every frame. Teleport the body and assert that no drawn frame lies between the two places. Runnable recipes: [feel](../../game-verify/feel.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For every body that moves in the physics step, keep the pose from before the last step and the pose after it. When you draw, blend the two by accumulator / step: a straight blend for the position, the short way round for the rotation. Apply the result to the picture only, never to the collider. Everything that follows the body, such as a camera or a weapon, reads the blended pose in the same frame. On spawn and on teleport, set both poses to the destination.

- **Unity:** Set Rigidbody.interpolation to Interpolate on the moving body (it is None by default) and follow its transform in LateUpdate. Physics then owns that transform, so do not write to it every frame, and call Physics.SyncTransforms after a teleport.
- **Unreal:** Characters move once per frame, so they rarely need this. For a pawn that you step at a fixed rate yourself, keep the root at the simulated pose and move only the mesh to the blend, in a tick after the movement.
- **Godot:** Turn on physics/common/physics_interpolation (off by default; 2D from 4.3, 3D from 4.4) and move bodies only in _physics_process. A follow camera reads get_global_transform_interpolated() in _process. Call reset_physics_interpolation after a teleport.

## Traps

A camera following the raw collider still jerks even if the platform looks smooth. Follow its rendered pose.

## In VR

Keep tracked head poses out of delayed physics interpolation.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Using physics interpolation](https://docs.godotengine.org/en/stable/tutorials/physics/interpolation/using_physics_interpolation.html) (Godot Engine). Check the order of transform writes and how to reset history after teleporting.
- [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/) (Glenn Fiedler, 2004). The canonical article: accumulator loop, spiral of death, and interpolation between the last two states for smooth rendering.
  - Verified fact: Clamp incoming frameTime (e.g. min(frameTime, 0.25)) before adding to accumulator to prevent spiral of death after hitches.
  - Verified fact: Step simulation strictly by fixed dt while accumulator >= dt, then render interpolated state: prev * (1 - alpha) + curr * alpha where alpha = accumulator / dt.
- [Apply interpolation to a Rigidbody](https://docs.unity3d.com/Manual/rigidbody-interpolation.html) (Unity). Compare the one-step visual delay with the overshoot of extrapolation.
- [The Great Divide: Unique Visuals and Deterministic Gameplay in Deserts of Kharak](https://www.youtube.com/watch?v=wwLW6CjswxM) (Yossarian King (Blackbird Interactive), 2017, Around minute 30). A strategy game that keeps the simulation apart from what is drawn: the drawing side holds the state of one tick and the next, interpolates between them, and queues events by the tick they happen on.

Shipped games:

- **Halo Infinite**: Physics and networked simulation stay on a fixed 60 Hz step with interpolation between ticks, systems that can take the real frame time do, and a job graph with declared dependencies replaces the hand-made schedule. [One Frame in 'Halo Infinite'](https://www.youtube.com/watch?v=IUiNUky-ibM)
