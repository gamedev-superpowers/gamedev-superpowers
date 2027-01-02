# Foreshortening and overlap

Also called: foreshortening, overlap, T-junction.

An arm pointing at you is a stack of circles. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/foreshortening/

## Symptoms

- arm looks too short
- pose looks flat

## Use it when

For key art, super moves, first-person arms and dramatic poses. Side-view games avoid it in play, because an arm that points at the camera cannot be read.

## Not when

Orthographic and side-view games avoid it for readability.

## Targets and checks

Each segment boundary shows an occluding contour; near/far radius ratio exceeds 1.3. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For segments within 30 degrees of the view axis, scale near end by perspective, layer near over far, and end hidden contours at T-junctions.

- **Unity:** Give first-person arms their own camera with a lower field of view, and bring the near hand forward until it covers the forearm.
- **Unreal:** Give first-person arms their own field of view with the First Person rendering settings, and let the near hand cover the forearm.
- **Godot:** Give first-person arms their own field of view in the shader or in a SubViewport, and let the near hand cover the forearm.

## Traps

Making the arm longer because it "should" be. The same size from near to far. No overlaps, only a short arm. Using it on an attack that players must read from the side.

## In VR

Real depth does the work. Do not change the size of hands or weapons to fake it, because the player knows how long their arms are.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Figure Drawing for All It's Worth](https://openlibrary.org/works/OL181332W) (Andrew Loomis, 1943). Foreshortened figures in perspective.
- [Figure Drawing: Design and Invention](https://openlibrary.org/works/OL16945002W) (Michael Hampton, 2009). Overlap as a depth tool.
- [Why Do Line Drawings Work? A Realism Hypothesis](https://arxiv.org/abs/2002.06260) (Aaron Hertzmann, 2020). How line junctions tell us about depth.
- [Lamentation of Christ (Mantegna)](https://en.wikipedia.org/wiki/Lamentation_of_Christ_(Mantegna)) (Wikipedia, encyclopedia). How the painting differs from a photo of the same pose, and why people think so.
