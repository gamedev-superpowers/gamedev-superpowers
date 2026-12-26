# Stutter, jitter or choppy motion

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Does the frame rate drop when it happens? If it does, see `slow.md` or `hitch.md`. If it does not, find what moves at a different rate from the thing it is compared with: physics steps, frames or network updates.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Game feel

- slow motion looks choppy: [Slow motion](../lessons/slow-motion.md)

## Moving a character

- character teleports to the ledge: [Ledge grabs and climbing](../lessons/ledge-grabs-and-climbing.md)
- the character jitters at the surface: [Swimming](../lessons/swimming.md)

## Cameras

- camera jitters with every small movement: [Camera deadzone](../lessons/camera-deadzone.md)

## Aiming and shooting

- the game stutters while I move my high polling rate mouse: [Mouse look](../lessons/mouse-look.md)

## HUDs and menus

- game stutters when the HUD updates: [UI architecture](../lessons/ui-architecture.md)

## 3D modeling

- Stepped animation looks choppy instead of drawn: [A 2D look from 3D: Guilty Gear Xrd](../lessons/xrd-2d-look-3d.md)

## Effects

- the scrolling gets choppy after playing for a while: [Scrolling textures](../lessons/scrolling-textures.md)
- a line shoots across the map after a teleport: [Trails and ribbons](../lessons/trails-and-ribbons.md)
- my explosion animation looks choppy; flipbook stutters in slow motion: [Flipbooks and motion vectors](../lessons/flipbooks-and-motion-vectors.md)
- vertices jitter or swim on slow movements: [Vertex animation textures](../lessons/vertex-animation-textures.md)

## Sound and music

- note movement stutters although the frame rate is steady: [Rhythm game timing](../lessons/rhythm-game-timing.md)

## Game loop and time

- the camera lags one frame behind the player: [What happens in a frame?](../lessons/anatomy-of-a-frame.md)
- objects teleport after a hitch: [Delta time](../lessons/delta-time.md)
- objects jitter relative to the camera: [Fixed timestep](../lessons/fixed-timestep.md)
- my character jitters but only when the camera moves; movement stutters on a 144 Hz monitor although the frame rate is fine; The camera judders at physics frequency even at 144 fps: [Rendering between physics ticks](../lessons/physics-interpolation.md)
- the game stutters even though it says 60 fps: [Frame pacing and present modes](../lessons/frame-pacing.md)
- objects teleport or wrap around when they go far from the origin; jittery rotation from a coarse sine table: [Fixed-point math](../lessons/fixed-point-math.md)

## Math you can see

- enemy jitters back and forth on top of the player: [Vectors](../lessons/vectors.md)
- rotation jitters back and forth around the target angle: [Angles and rotation](../lessons/angles-and-rotation.md)
- camera jitters behind a running character: [Smooth damping](../lessons/smooth-damping.md)
- object jitters around the target at high stiffness: [Damped springs](../lessons/damped-springs.md)
- dropped weapon teleports or flies off; sword lags one frame behind the hand: [Transform hierarchies](../lessons/transform-hierarchies.md)
- animation stutters only after hours of uptime; object never reaches its target and keeps jittering: [Floating-point errors](../lessons/floating-point-errors.md)

## Architecture

- the camera jitters when following the player: [Untangling the update loop](../lessons/untangling-the-update-loop.md)
- camera or held object jitters while moving even at high frame rate; a weapon visibly lags one frame behind the hand; physics objects stutter against a smoothly moving camera: [Update order and tick groups](../lessons/update-order-and-tick-groups.md)

## Collisions

- the character jitters when standing on the floor: [Tile collision](../lessons/tile-collisions.md)
- the player gets teleported up onto a platform after a short jump: [One-way platforms](../lessons/one-way-platforms.md)
- the character jitters on an elevator: [Moving platforms](../lessons/moving-platforms.md)

## Physics

- stacked boxes jitter or slowly sink: [Constraints and solvers](../lessons/constraint-solvers.md)
- falling chunks jitter and kill the player: [Falling sand](../lessons/falling-sand.md)
- stacks jitter after I raised the solver stiffness: [Rigid-body solvers compared](../lessons/solver-comparison.md)

## AI and navigation

- units jitter at junctions between path segments: [Flow fields](../lessons/flow-fields.md)
- crowd agents jitter when passing: [Reciprocal collision avoidance (RVO/ORCA)](../lessons/rvo-crowd-avoidance.md)

## Character animation

- feet jitter or twitch while standing on rough ground: [Procedural animation and foot placement](../lessons/procedural-animation.md)
- ponytail whips around after a teleport or camera cut: [Secondary motion: spring bones, cloth and hair](../lessons/secondary-motion.md)
- ragdoll jitters or stretches at the joints: [Ragdolls and physical animation](../lessons/ragdolls.md)
- ik chain jitters or flips when the target moves: [Reaching with FABRIK and CCD](../lessons/chain-ik.md)

## Textures

- blurry textures for a moment after a camera cut or teleport: [Texture streaming](../lessons/texture-streaming.md)
- virtual texture cache thrashes after a teleport: [Virtual texturing](../lessons/virtual-texturing.md)

## A faster frame

- performance tests pass but long sessions stutter: [Phone heat and battery](../lessons/mobile-heat-and-battery.md)
- a few frames of the old scene show after a camera cut or teleport: [Temporal reprojection and motion vectors](../lessons/temporal-reprojection.md)

## Big scenes

- objects jitter or shake far from the start of the map; my spaceship teleports when flying far: [Floating origin](../lessons/floating-origin.md)

## Multiplayer

- cheaters teleport or grant items: [Authority models](../lessons/authority-models.md)
- other players jitter or teleport; characters slide past corners and snap back; movement is choppy at 20 Hz send rate: [Interpolation and extrapolation (netcode)](../lessons/network-interpolation.md)
- you snap back or rubber-band when the server corrects you: [Client-side prediction and reconciliation](../lessons/client-prediction.md)
- resting props never snap back to where the server has them: [State sync with a priority accumulator](../lessons/state-sync-priority.md)
- only one player sees constant teleporting: [Using a rollback library: GGPO](../lessons/using-ggpo.md)
- objects jitter by a millimeter: [Snapshot compression and delta encoding](../lessons/snapshot-delta-compression.md)
- the whole game stutters when one player's connection hiccups: [Deterministic lockstep and input replays](../lessons/deterministic-lockstep.md)
- one slow player makes everyone stutter: [A simulation built for the network](../lessons/lockstep-architecture.md)
- opponent teleports during online matches: [Rollback netcode](../lessons/rollback-netcode.md)

## VR

- hand jitters or explodes when pressed into geometry: [Physics hands](../lessons/physics-hands.md)
- the world judders when I turn my head; moving objects stutter in the headset but the PC fps counter looks fine: [Reprojection and missed frames](../lessons/reprojection.md)
- judder in VR: [VR frame budgets](../lessons/vr-frame-budget.md)
- GPU time in VR spikes for a few frames and the picture judders; VR game runs well on one graphics card and stutters on another: [Hidden-area mesh and adaptive quality](../lessons/vr-stereo-tricks.md)

## The first games and machines

- Scrolling stutters in steps of one tile: [Smooth scrolling on EGA PCs](../lessons/ega-smooth-scrolling.md)
- My Atari 2600 kernel jitters or rolls the screen: [Racing the Atari 2600 beam](../lessons/racing-the-beam.md)

## Where engines come from

- the open world stutters when driving fast: [RAGE: the engine Rockstar built](../lessons/rage-engine-history.md)

## Engines that changed games

- Vertices jitter when the camera moves: [Why PlayStation textures wobble](../lessons/playstation-polygons.md)
