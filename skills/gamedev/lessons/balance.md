# Balance and visual weight

Also called: visual weight, symmetry, asymmetrical balance.

Everything in a frame has weight; find the pivot. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/balance/

## Symptoms

- feels lopsided
- composition feels heavy on one side

## Use it when

When a title screen, a capsule or a shot leans to one side, and when you want a place to feel unsteady on purpose. Do not force symmetry on a scene that tells a story.

## Not when

Do not force symmetry on narrative scenes.

## Targets and checks

Centroid offset matches the mood in the brief. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Compute weighted centroid: sum(position * area * contrast). For stable moods keep it within 5% of the frame center; for tension offset it on purpose.

- **Unity:** Frame with Cinemachine’s composition guides, and save the view as a virtual camera so that the balance can be compared between versions.
- **Unreal:** Frame with a CineCameraActor and the viewport composition overlays, and keep the shot in a Level Sequence so that versions can be compared.
- **Godot:** Frame with a Camera3D preview or a Camera2D, and draw guides on a CanvasLayer that only debug builds show.

## Traps

Fixing a lean by filling the empty side. Centering everything to be safe. Trusting a formula for weight over your own eye.

## In VR

There is no frame, so balance the space around the player: a large dark mass on one side feels heavy even behind the edge of view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Art and Visual Perception](https://openlibrary.org/works/OL980214W) (Rudolf Arnheim, 1954). The first chapter is the classic text on balance.
- [Picture This: How Pictures Work](https://openlibrary.org/works/OL2732683W) (Molly Bang, 1991). Learn it with a few paper triangles.
- [Pictorial Composition and the Critical Judgment of Pictures](https://www.gutenberg.org/ebooks/26638) (Henry Rankin Poore, 1903). Free 1903 book that explains balance with a steelyard.
