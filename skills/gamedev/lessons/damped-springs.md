# Damped springs

Also called: damped spring, spring damper, critically damped, damping ratio, underdamped, spring animation, juicy UI, semi-implicit Euler, harmonic oscillator, second order dynamics, overshoot.

Motion that keeps its speed, overshoots on purpose and survives a change of mind. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/damped-springs/

## Symptoms

- menu stops dead when I cancel its animation
- spring explodes after a lag spike
- UI wobbles forever and never settles
- spring feels different at 30 fps and 144 fps
- camera overshoots when the player stops
- I cannot tune stiffness and damping to get the feel I want
- tail looks stiff and glued to the character
- object jitters around the target at high stiffness
- button punch animation resets when I tap twice

## Use it when

Use a spring when something follows a target that can change at any moment, or when you want overshoot: a camera, a menu or button that may be canceled, a punch on a score counter, a tail or antenna, a vehicle or character that rides above the ground. Use ratio 1 for cameras and anything the player reads, and below 1 for things that should feel physical or playful. When a move has a fixed end time, such as a door synced to a sound, use an easing curve. When you only need a soft follow with no speed to keep, smooth damping is simpler. When the thing must collide and push others, give it to the physics engine as a force or a joint.

## Not when

Do not use a spring for motion that must finish on a known frame, for direct input that should track one to one, or in place of the physics engine when the object needs collision.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Frequency: how quickly the value reaches and swings around the target.
- Damping ratio: how far it overshoots and how many swings it makes.
- Velocity kept between updates: without it there is no momentum.
- Integrator: explicit, semi-implicit, implicit or exact decides stability and extra damping.
- Step size: long steps make a stiff spring unstable.
- Initial or added velocity: a kick makes a punch without moving the target.
- Target velocity: feeding it in reduces the trail behind a moving target.
- Limits: clamping position or speed stops a wild swing from clipping.
- Rest threshold: when to snap and stop.
- Update order: springing before the target moves adds a frame of lag.

## Targets and checks

Release from rest at 30, 60 and 144 fps and plot value against time: the curves should nearly coincide and, at 2 to 5 Hz, the peaks should agree to within about 1% of the distance. At ratio 1 assert the value never passes a still target. Feed a single 0.5 s frame and assert the value stays near the target range. Retarget mid-flight and check that position and velocity are continuous. Assert the spring comes to rest and stops updating. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add a damped spring that keeps value and velocity per animated property, exposed as frequency in Hz and damping ratio. Choose the frequency from the time you want: at ratio 1, from rest, about 1% of the way is left after 1.06 / Hz seconds, so 4 Hz takes about 0.26 s and 2 Hz about 0.53 s. Keep ratio 1 for cameras and readouts, and lower it only where bounce is wanted. Retarget by changing only the target. Add kicks by adding to velocity. Integrate with the engine's spring function, an exact closed-form solution, or semi-implicit Euler in substeps of at most 1/120 s. Cap a long frame. Snap both value and velocity on teleports and scene loads, and stop updating once distance and speed are both too small to see. Use the shortest difference for angles.

- **Unity:** Mathf.SmoothDamp is a critically damped follow with no bounce setting; for bounce write the integrator yourself. SpringJoint with spring and damper ties two rigid bodies. The Animation Rigging package has a Damped Transform constraint for lagging bones.
- **Unreal:** Float Spring Interp and Vector Spring Interp take stiffness, a critical damping factor (0 none, 1 critical) and a per-spring state variable. FMath::SpringDamper takes an undamped frequency and a damping ratio; its page says it is accurate while the frame time is below about 1 divided by the frequency.
- **Godot:** Tween.TRANS_SPRING is a transition curve with a set duration, not a simulated spring. To interrupt it you kill the tween and create a new one, so use your own spring where the target can change midway. SpringBoneSimulator3D springs bone chains such as tails, and DampedSpringJoint2D joins 2D bodies. For values, write the integrator yourself.

## Traps

Creating the velocity inside the function, so it resets every frame and the spring never swings. Sharing one velocity between two values. Writing v *= 0.9 for damping, which changes with the frame rate. Stepping a stiff spring with the raw frame time, so one hitch sends it flying. Restarting the spring on every new target: change the target and leave x and v alone. Springing an angle without taking the short way around. Leaving bounce on a gameplay camera. Ending a follow-up event when the spring first touches the target, although it is still moving fast.

## In VR

Do not spring the view that tracks the head, and be careful with bounce on anything that carries the player. Springs on hand-held props and floating panels add weight without moving the view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Giving Personality to Procedural Animations using Math](https://www.youtube.com/watch?v=KPoeNZZ6H4s) (t3ssel8r, 2022, From 3:54 for the three dials, 8:36 for code and why it explodes). Shows what each dial does to a moving character before any math is needed.
- [Spring-It-On: The Game Developer's Spring-Roll-Call](https://theorangeduck.com/page/spring-roll-call) (Daniel Holden, 2021, The Spring Damper to The Critical Spring Damper). Builds the spring from a smoothing line, then gives exact code that survives long frames.
- [Damped Springs](https://www.ryanjuckett.com/damped-springs/) (Ryan Juckett, 2012). The full derivation from a camera programmer, with code that reuses its coefficients for many springs.
- [Soft Constraints: Reinventing the Spring](https://box2d.org/files/ErinCatto_SoftConstraints_GDC2011.pdf) (Erin Catto, 2011, Slides 11 to 22). Why one integrator explodes and another holds, from the author of Box2D.
- [Animate with springs](https://developer.apple.com/videos/play/wwdc2023/10158/) (Apple, 2023). Retargeting and choosing bounce for interface motion.
- [Making A Physics Based Character Controller In Unity (for Very Very Valet)](https://www.youtube.com/watch?v=qdskE8PJy6Q) (Toyful Games, 2021, From 1:39). A shipped game that stands and balances its characters on springs.
- [Game Math: Precise Control over Numeric Springing](https://allenchou.net/2015/04/game-math-precise-control-over-numeric-springing/) (Ming-Lun "Allen" Chou, 2015). A short stable integrator, and how to tune by frequency and how fast the swings die.
