# Acceleration and friction

Also called: movement smoothing, ground friction, MoveTowards, braking deceleration, momentum, ice sliding, snappy movement, floaty movement, air control, MaxAcceleration, move_toward, slippery controls.

Speed that builds up and fades out. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/acceleration-and-friction/

## Symptoms

- movement feels icy
- movement feels robotic or too twitchy
- turning around is sluggish

## Use it when

Use it for any character or vehicle the player steers. Use nearly instant response where exact positions matter, as in a grid game or a bullet hell. Use long times for ships, sleds and ice. Change the times first and the top speed second, because the times do most of the work.

## Not when

Don't add acceleration where the player expects exact, instant positions: grid movement, bullet hells, or menu cursors. Don't use it for VR walking or turning, where visible acceleration causes sickness. If the character feels different at different frame rates, fix the delta time handling first instead of changing the numbers.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Time to full speed and time to stop: how heavy the character feels and how far it slides past the point you aimed for.
- Rate when the input opposes the velocity: how quickly a change of mind takes effect.
- Rate in the air: how much a jump can be corrected.
- Turn rate of the facing direction: a slow turn feels sluggish even when the speed responds at once.
- Animation: a start clip that owns the movement delays it by the length of its wind-up (see root motion).
- Input: stick dead zone, response curve and buffering all happen before the acceleration and can hide the change.
- Camera follow: a camera that lags or leads changes how fast the same speed looks.

## Shipping bar

What a shipped version does that a first working version leaves out: Just Cause 3 plays a full start animation but does not let it set the speed. Designers author an acceleration curve for each start, live-tunable and based on the clip's own curve, so the character moves sooner than the clip does and reaches the game's run speed instead of the clip's. If the player moves the stick during the start, code turns the character toward the new direction at an authored turning rate, and that rate can be lower after an event such as a landing.

Signs of the first-try version, to look for in a render or a run:
- The character waits for the start animation to push off before it moves
- Changing direction during a start does nothing until the clip ends
- The feet slide because the speed changed and the animation's playback rate did not
- One acceleration value serves the ground, the air and the landing

From [Realizing Responsive High Fidelity Character Movement in Just Cause 3](https://www.youtube.com/watch?v=4Go_hzVhh90).

## Targets and checks

Record velocity over time for a full press and release. Time to reach top speed should match the design (for example 0.15 s) and time to stop should match too (0.1 s), within one frame, at 30, 60 and 144 fps. Assert that, from full speed with the opposite direction held, the time to reach zero is half the start time (0.075 s) and shorter than the stop time, and that diagonal movement never exceeds the top speed by more than 0.1%. Plot speed against time and keep the plot with the change. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define movement by top speed, time to reach it and time to stop, then compute the rates from those. Clamp the input vector to length 1, so diagonals are not faster. Each frame, step the velocity toward the requested velocity by rate times dt. Start with 0.15 s to full speed and 0.1 s to stop, double the rate when the input opposes the velocity, and use about half of it in the air.

- **Unity:** Vector3.MoveTowards(velocity, input * maxSpeed, accel * dt) with separate accel/decel/turn rates.
- **Unreal:** CharacterMovementComponent: MaxAcceleration, BrakingDecelerationWalking, GroundFriction, bUseSeparateBrakingFriction, BrakingFriction, AirControl.
- **Godot:** velocity.x = move_toward(velocity.x, dir * max_speed, accel * delta).

## Traps

Multiplying the velocity by 0.9 each frame as friction, which stops the character sooner at a higher frame rate. Adding a push and a separate speed limit that fight each other, so a boost pad gets canceled on the next frame. Using the same low rate to turn around as to start, which makes the character feel stuck. Tuning with a gamepad and never trying a keyboard.

## In VR

In VR artificial locomotion the advice flips: visible acceleration causes vection sickness. Comfort guidance favors constant-speed movement with near-instant start and stop, plus snap turning. Keep acceleration for objects, not for the player's viewpoint.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Game Feel: A Game Designer's Guide to Virtual Sensation](https://www.routledge.com/Game-Feel-A-Game-Designers-Guide-to-Virtual-Sensation/Swink/p/book/9780123743282) (Steve Swink, 2008, Case study: Super Mario Brothers (measured acceleration, friction, air control)). A frame-measured breakdown of how a classic controller's acceleration and deceleration create its feel.
- [Sonic Physics Guide](https://info.sonicretro.org/Sonic_Physics_Guide) (Sonic Retro community, 2024). Exact acceleration, deceleration, friction and air values of the Genesis games, including the 'braking is stronger than friction' rule.
- [Math for Game Programmers: Building a Better Jump](https://gdcvault.com/play/1023148/Math-for-Game-Programmers-Building) (Kyle Pittman (Minor Key Games), 2016). Expressing motion parameters in designer-friendly units (time to peak, distance) instead of raw accelerations.
- [Platformer Toolkit](https://gmtk.itch.io/platformer-toolkit) (Mark Brown (Game Maker's Toolkit), 2022). Sliders for acceleration, deceleration and turn speed to feel each one.
- [Realizing Responsive High Fidelity Character Movement in Just Cause 3](https://www.youtube.com/watch?v=4Go_hzVhh90) (Jeet Shroff, Alex Crowhurst (Avalanche Studios), 2015, Minutes 11 to 25). How a shipped open-world game kept realistic start animations while its own curves decided speed and turning.

Shipped games:

- **Celeste / TowerFall**: Splitting the world into Solids and Actors that move pixel by pixel keeps platformer collision tight and stops objects passing through walls. [Celeste & TowerFall Physics](https://maddymakesgames.com/articles/celeste_and_towerfall_physics)
- **Sonic the Hedgehog**: Make the jump the attack: the character rolls into a ball in the air, so one button does both. The animal was then picked to fit that move. [Classic Game Postmortem: Sonic the Hedgehog](https://www.youtube.com/watch?v=DYO1ZmRuZ_U)
