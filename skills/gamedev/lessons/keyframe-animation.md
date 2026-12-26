# From keyframes to poses

Also called: keyframes, keyframe animation, pose blending, animation curves, interpolation, tweening, dope sheet, crossfade, pose to pose, animation events, AnimationPlayer, Animation window, Animation Sequence.

A few saved poses, and the game fills in the rest. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/keyframe-animation/

## Symptoms

- arm or prop jumps from one pose to the next
- hand or weapon cuts through an object in the middle of an animation
- looped animation hitches every time it restarts
- joint spins the long way round between two poses
- animation event is skipped at low frame rate

## Use it when

Use keyframes for motion that someone should design: a wave, a door, an attack, a menu that slides in. Let code or physics make motion that has to answer the world, such as feet on uneven ground, a head that follows the player or a body thrown by a blast. Start with the few poses that tell the story, get the timing right, and add keys only where the path or the speed is wrong. Motion capture stores a pose on nearly every frame. It looks lifelike, but it is hard to edit by hand.

## Not when

Do not key what the world decides, such as foot height on stairs or an aim direction. Put IK, a look-at or physics on top of the clip instead. Do not add keys to fix the speed of a motion: change the easing between the keys that exist. For a switch such as a light or a visible prop use a stepped key, and for sounds and damage use an event.

## Targets and checks

Sample at every key time and compare with the key: under 0.1 degrees of difference. With keys of 0 degrees at 0 s and 80 degrees at 0.4 s and linear easing, t = 0.2 s must give 40, and an equal mix with a clip that reads 20 there must give 30. Before the first key and after the last one, the end pose must hold. Sample the same clip at 30 and 144 fps and check that the pose at each shared time is the same. For a loop, compare the first and last pose: under 0.1 degrees. Count events over 100 loops at 15 and 144 fps: the totals must match. If a hand must clear a prop, step through every frame and assert the distance stays above zero. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store one track per joint: keys sorted by time in seconds, each with a local rotation as a quaternion. Give only the root a position track. To sample at time t, clamp to the clip (or wrap for a loop), find the two keys around t, compute u = (t - t0) / (t1 - t0), ease u if the key asks for it, and nlerp the rotations after flipping the sign when their dot product is below 0. To mix two clips, sample both at the same normalized time, mix the local rotations with one weight and ease that weight from 0 to 1 over about 0.2 s. For a loop, make the last key equal to the first. Fire events when their time falls inside (previous t, t], never by equality. Give a prop that the hand must clear its own key. Debug view: a time scrubber, ghosts of the keyed poses and the path of the hand.

- **Unity:** Key poses in the Animation window (dopesheet and curves). A rotation curve can interpolate as Quaternion, which takes the shortest path and cannot turn more than 180 degrees between two keys, or as Euler Angles. In code, AnimationCurve.Evaluate(time) reads a curve. Mix clips with an Animator Blend Tree, or fade with Animator.CrossFadeInFixedTime, whose duration is in seconds.
- **Unreal:** In an Animation Sequence, Interpolation is Linear or Step (Step holds each key). Add corrections to an imported clip as an additive layer track in the Animation Sequence Editor. Mix clips in the AnimGraph with a Blend Space or a state machine transition. Key doors and other props with a Timeline in Blueprint, or in Sequencer.
- **Godot:** Key any property in an AnimationPlayer. Each track has an interpolation type (Nearest, Linear, Cubic, or their Angle versions, which take the shortest way round), and a value track also has an update mode (Continuous, Discrete or Capture). Leave imported 3D clips on Linear, as the class page advises. Fade between clips with the custom_blend argument of AnimationPlayer.play(), or mix them in an AnimationTree.

## Traps

A held key is useful for a switch but makes an arm jump. A smooth curve can overshoot, so check the entire path between keys. Blending three Euler angles one by one can swing a joint through a pose nobody drew, so interpolate the rotation as a whole. Mixing two walks whose feet land at different moments crosses the legs, so line the clips up by footfall first. A loop whose last pose differs from its first jumps every time it restarts.

## In VR

Never play an authored clip on the player's tracked head or hands. Key the finger poses and leave the wrist to the controller.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Introduction to the animation features](https://docs.godotengine.org/en/stable/tutorials/animation/introduction.html) (Godot Engine). A short hands-on start: make an animation, set two keys, and see how the track fills the gap. It also explains what a keyframe is.
- [Use Animation Curves (Unity manual)](https://docs.unity.com/en-us/engine/6000.0/manual/animation-section/animation-mecanim/animation-clips/animation-editor-guide/animeditor-animation-curves) (Unity Technologies, 2026). How keys and curves look in an editor, and why Quaternion and Euler interpolation give different motion between the same two keys.
- [Principles of traditional animation applied to 3D computer animation](https://doi.org/10.1145/37402.37407) (John Lasseter, 1987). How the principles of drawn animation carry over to keyed 3D animation. Read it to decide which poses deserve a key.

Shipped games:

- **Overgrowth**: Rosen illustrates a one-second roll with five keys and 60 display frames. Interpolating local rotations from the pelvis outward makes the wrist follow the arc of the arm. [Angular and linear keyframe blending](https://www.wolfire.com/blog/2010/04/Angular-and-linear-keyframe-blending/)
- **Mark of the Ninja**: Draw the poses by hand, then cut them into separate pieces that are reused and tweened, so new animation costs little memory and little cleanup. [2D Animation at Klei Entertainment](https://www.youtube.com/watch?v=8_KBjd0iaCU)
