# Easing

Also called: tweening, tween, easing functions, ease in ease out, easeOutCubic, Penner easing, DOTween, LitMotion, smoothstep, ease-in-out, UI animation curves, inbetweening.

Movement that speeds up and slows down. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/easing/

## Symptoms

- UI motion feels mechanical
- tweens start or stop abruptly
- overshoot looks wrong

## Use it when

Use it when you know where the move starts, where it ends and how long it takes: menus, doors, pickups, camera cuts, score counters. When the target keeps moving, use a spring or a damped follow instead, because a curve needs a fixed end point.

## Not when

Don't ease a move whose target keeps changing, such as a following camera or a health bar chasing a value; use a damped follow or spring. Don't use curves that overshoot on bounded values like opacity or fill amount. Never ease or tween the player's camera in VR, and don't make frequent menus wait over 0.3 s for a pretty curve.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Duration: the first thing to change. A good curve over too long a time still feels slow.
- Curve: ease-out answers at once, ease-in builds up, and overshoot adds bounce.
- Which property moves: position, scale, rotation and opacity read differently at the same curve.
- Delay between items: a small offset for each one makes a group read as separate things.
- Interruption: starting a new move from the current value, and keeping its velocity, removes the kink.
- Input during the move: a menu that ignores presses until the tween ends feels slow with any curve.
- Clock: a tween on game time freezes when the game pauses.
- Moving target: a target that keeps changing needs a spring or damped follow, not a tween.

## Targets and checks

Write a unit test: curve(0) = 0 and curve(1) = 1 within 1e-6, monotonic for non-overshooting curves, and clamped for t outside 0-1. Print the position at 10 equal time slices to see the shape. Measure real duration from start to the last frame at 30 and 144 fps and check it equals the setting within one frame. Reverse the move halfway and assert the new move starts exactly where the panel was last drawn. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Compute progress as elapsed time over duration, clamped to 0 to 1. Pass it through a curve, then blend from the stored start to the stored end. Use ease-out for things that appear, because they react at once, and ease-in for things that leave. Keep interface moves between 0.15 and 0.3 s.

- **Unity:** AnimationCurve.Evaluate(t) for designer-authored curves; DOTween/LitMotion for tween libraries; Mathf.SmoothStep for a quick ease-in-out.
- **Unreal:** FMath::InterpEaseInOut / InterpExpoOut; Curve assets in Timelines; UMG animations have curve editors.
- **Godot:** Tween with set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT); ease() for a one-liner.

## Traps

Blending from the current position and also advancing the progress, which applies the curve twice. Using a curve that overshoots on a health bar or an opacity, where values past the end make no sense. Making frequent menus wait half a second for a pretty curve. Restarting from the old start point when the player reverses halfway, so the panel jumps.

## In VR

Ease UI panels and objects freely, but never ease or tween the player's camera position. Fade to black instead of moving the view for transitions.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Motion, Tweening, and Easing (Ch. 7 of Programming Macromedia Flash MX)](http://robertpenner.com/easing/penner_chapter7_tweening.pdf) (Robert Penner, 2002). The original definitions of the easing equations every tween library still copies.
- [Easing Functions Cheat Sheet](https://easings.net/) (Andrey Sitnik, Ivan Solovev, 2024). Visual reference of each curve with formulas; useful to agree on a curve name with designers.
- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981, Principle 6: Slow In and Slow Out). Why eased motion reads as natural: the animation principle easing implements.
- [The Beauty of Bézier Curves](https://www.youtube.com/watch?v=aVwxzDHniEw) (Freya Holmér, 2021). How custom curves (like CSS cubic-bezier or AnimationCurve) are built, for when the stock easings aren't enough.
- [Animating in C++: Curves and Easing Functions](https://tomlooman.com/unreal-engine-animation-cpp-curves-and-easing-functions/) (Tom Looman, 2025). Builds a small animation subsystem driven by curve assets or by math easing functions (FMath::InterpEaseInOut, EEasingFunc), and covers FRuntimeFloatCurve for curves edited inline.

Shipped games:

- **Crawl**: Draw screens only about 150 pixels high and spend the time saved on movement. Few of the in-between frames sit halfway between two poses. Most stay close to the pose before or after, with a smear where the blade travels, so each strike snaps. Sprites are also scaled, rotated and placed off the pixel grid on purpose. [Game Design Deep Dive: Creating the striking pixel art of Crawl](https://www.gamedeveloper.com/design/game-design-deep-dive-creating-the-striking-pixel-art-of-i-crawl-i-)
