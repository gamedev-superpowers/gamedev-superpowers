# Linear perspective

Also called: vanishing point, horizon line, one-point, two-point, three-point.

Parallel lines meet at eye level, and that explains the rest. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/linear-perspective/

## Symptoms

- perspective looks wrong
- character does not stand in the scene

## Use it when

For painted backgrounds, concept art, fake 3D and any picture that has to sit inside another one. Isometric and naive styles use parallel lines on purpose.

## Not when

Isometric and naive styles use parallel projection by choice.

## Targets and checks

Extended edges of parallel sets intersect within a small tolerance; horizon is consistent. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Fix one camera (position, pitch, focal length) and project everything through it. All level parallels share vanishing points on one horizon.

- **Unity:** Match a painted background to the scene by giving the Camera the same height, pitch and field of view, and check the horizon line against a plane.
- **Unreal:** Match a painted background with a CineCamera at the same height, pitch and focal length, and check the horizon against a large plane.
- **Godot:** Match a painted background by giving the Camera3D the same height, pitch and fov, and check the horizon against a large plane.

## Traps

A different horizon for each object. Vanishing points very close together in a normal view, which makes boxes look stretched. Figures who float because nobody checked their heads.

## In VR

A painted perspective is right from one point only. Use real geometry for anything nearer than the far background.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Elements of perspective](https://www.handprint.com/HP/WCL/tech10.html) (Bruce MacEvoy, handprint). A full free textbook on perspective.
- [How to Draw](https://designstudiopress.com/products/how-to-draw) (Scott Robertson and Thomas Bertling, 2013). From basics to complex curved surfaces.
- [Drawabox: 250 Box Challenge](https://drawabox.com/lesson/250boxes) (Uncomfortable (Irshad Karim)). The training that makes it automatic.
