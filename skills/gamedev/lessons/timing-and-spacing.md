# Timing and spacing

Also called: timing, spacing, slow in slow out, ease in ease out, twelve principles of animation, onion skin, easing.

How many drawings, and where they sit along the path. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/timing-and-spacing/

## Symptoms

- animation looks robotic
- movement feels floaty
- attacks feel sluggish
- UI tween looks cheap
- animation feels robotic
- movement has no weight

## Use it when

Whenever motion looks floaty, robotic or weightless: jumps, attacks, UI transitions, camera moves, doors. It applies to code-driven tweens as much as to hand-keyed animation.

## Not when

Do not ease motion that should read as mechanical or constant (conveyor belts, projectiles). For a camera that follows a moving player use damping, not a tween that starts again every frame. Do not lengthen anticipation on player-triggered actions to make them look heavier; lengthen recovery instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Spacing: where the frames sit along the path; even gaps look mechanical.
- Timing: how many frames the action takes; more frames alone do not add weight.
- Gravity and jump arc: a floaty jump is usually physics, not animation (see jump-arcs-from-height-and-time).
- Acceleration of the character: slow starts and stops feel floaty even with good animation.
- Startup, active and recovery frames: long startup makes attacks sluggish.
- Contact: hit stop, sound and squash give weight at the moment of impact.

## Targets and checks

Export the per-frame positions of the animated object and plot the gaps between frames; an eased move shows small gaps at both ends and large ones in the middle. For player attacks, measure frames from input to the first active frame and keep it under the design target (for example 6 frames at 60 fps). Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Author key poses first, then set spacing with curves: ease in and out on organic motion, linear only for machines. For player actions keep startup frames short (an attack should reach its active frames within about 100 ms unless the delay is a deliberate cost), and spend the easing on recovery. When animating in code, drive position with an easing function of normalized time, not a constant velocity. Check spacing with a ghosted onion-skin view of every frame.

- **Unity:** Set key tangents to Auto or Clamped Auto in the Animation window Curves view; for code tweens use `Mathf.SmoothStep` or an AnimationCurve evaluated on normalized time.
- **Unreal:** Edit tangents in the Sequencer or the Animation editor curve view; for code use `FMath::InterpEaseInOut` or a Timeline curve.
- **Godot:** Pick the transition and ease type on a Tween (`set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)`) or edit Bezier curves in the AnimationPlayer.

## Traps

Adding frames to fix floaty motion when the spacing is the problem. Easing a player attack's startup so heavily that the hit lands late and the input feels delayed. Using the engine's default linear interpolation between keys. Holding the same spacing for light and heavy objects, so everything weighs the same. The same 300 ms for everything. Slowing down an animation because it isn't clear, when the pose is the problem.

## In VR

Never ease the camera or the player's view; spacing tricks belong to objects and hands, while view motion must stay at constant speed for comfort.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Principles of traditional animation applied to 3D computer animation](https://doi.org/10.1145/37402.37407) (John Lasseter, 1987). The twelve principles, including timing and slow in and slow out, restated for computer animation.
- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981, The twelve principles of animation). The original account of timing, spacing and slow in and slow out.
- [The Animator's Survival Kit](https://en.wikipedia.org/wiki/The_Animator%27s_Survival_Kit) (Richard Williams, 2001, Timing and spacing chapters). Charts showing how spacing, not frame count, sets the feel of a move.
- [Juice It or Lose It](https://www.youtube.com/watch?v=Fy0aCDmgnxg) (Martin Jonasson, Petri Purho, 2012). Easing and tweening applied to a simple game, before and after.
- [Tween](https://docs.godotengine.org/en/stable/classes/class_tween.html) (Godot Engine, stable). Easing and transition curves for code-driven animation.
- [The Illusion of Life](https://the12principles.tumblr.com/) (Cento Lodigiani, 2014). All twelve principles in under three minutes, with a cube.
- [Twelve basic principles of animation](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation) (Wikipedia). The list with short explanations.
