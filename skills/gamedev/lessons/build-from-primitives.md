# Build from simple solids

Also called: construction, blockout, primitives, form.

Everything is a box, a ball, a cylinder or a cone, until you add details. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/build-from-primitives/

## Symptoms

- cannot draw from imagination
- drawing looks flat

## Use it when

At the start of every model, drawing and blockout, before details. A flat graphic style may skip volume.

## Not when

Flat graphic styles may skip volume entirely.

## Targets and checks

Primitive blockout is recognisable and matches final proportions within 5%. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Block out with at most 5 primitives; validate proportion and pose before adding secondary forms. Details must follow the parent surface curvature.

- **Unity:** Block out with ProBuilder or primitive meshes at real size, agree on the proportions in the game camera, then replace them.
- **Unreal:** Block out with the Modeling Mode primitives or the CubeGrid tool at real size, agree on the proportions in the game camera, then replace them.
- **Godot:** Block out with CSG nodes or primitive meshes at real size, agree on the proportions in the game camera, then replace them.

## Traps

Starting with the outline and hoping it turns into a volume. Adding details before the big forms sit right. Drawing the solids and then ignoring them two minutes later.

## In VR

Stand next to the blockout in the headset. Wrong proportions that hide on a monitor are plain at real scale.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Drawabox Lesson 1: Lines, Ellipses and Boxes](https://drawabox.com/lesson/1) (Uncomfortable (Irshad Karim)). The course is built around construction.
- [How to Draw](https://designstudiopress.com/products/how-to-draw) (Scott Robertson and Thomas Bertling, 2013). The most rigorous book on constructing objects.
- [Drawing the Head and Hands](https://openlibrary.org/works/OL11359032W) (Andrew Loomis, 1956). The ball-and-plane head, the best-known construction of all.
- [Letter from Paul Cézanne to Emile Bernard, 15 April 1904](https://gallerycollections.courtauld.ac.uk/object-ms-1932-sc-1-1) (The Courtauld, 1904). The letter itself, with the line about the cylinder, the sphere and the cone in French.
