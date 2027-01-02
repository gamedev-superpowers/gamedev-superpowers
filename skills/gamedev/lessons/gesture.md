# Gesture

Also called: gesture, line of action, twinning, pushing the pose.

Draw what the body is doing before you draw the body. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gesture/

## Symptoms

- pose is stiff
- character looks like a mannequin

## Use it when

At the start of every pose, idle and attack key, before you touch fingers or cloth. Guards at attention and robots can be stiff on purpose.

## Not when

Soldiers at attention or robots may be stiff on purpose.

## Targets and checks

Spine curve is not straight; left and right limb angles differ. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define a single line of action (C or S curve) per pose before joints. Exaggerate its curvature 10-30% over reference. Avoid mirrored limbs (twinning).

- **Unity:** Draw the line of action over the Scene view with Gizmos through head, chest, hip and foot, and check each key pose against it.
- **Unreal:** Pose from the hips and chest in Control Rig first, and check the line of action with debug lines through head, chest, hip and foot.
- **Godot:** Pose from the hips and chest first, and draw the line of action through head, chest, hip and foot with an ImmediateMesh in the editor.

## Traps

Starting with the head and working downward in detail. Straight spines. Both arms doing the same thing. Polishing the armor of a dead pose.

## In VR

An avatar’s pose comes from the player. Save strong lines of action for other characters, and check them from a low and a high eye level.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Line of Action: timed figure drawing](https://line-of-action.com/) (Line of Action). Free timed poses, with a class mode.
- [Quickposes](https://quickposes.com/en) (Quickposes). Another timed pose library.
- [Force: Dynamic Life Drawing](https://openlibrary.org/works/OL8152795W) (Mike Mattesi, 2006). A book about nothing but energy in figures.
- [Figure Drawing: Design and Invention](https://openlibrary.org/works/OL16945002W) (Michael Hampton, 2009). Gesture as the first step of a construction method.
- [Powerful and Effective Animation for 2D/3D Games](https://media.gdcvault.com/gdcchina14/presentations/833784_MarielCartwright_PowerfulAndEffective_EN.pdf) (Mariel Cartwright, GDC China 2014). Silhouette, anticipation and key poses in Skullgirls, in a few slides.
