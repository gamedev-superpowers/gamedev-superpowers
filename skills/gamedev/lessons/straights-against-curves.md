# Straights against curves

Also called: straights against curves, asymmetry, contour rhythm.

Bone on one side, muscle on the other. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/straights-against-curves/

## Symptoms

- limbs look like sausages
- shapes look limp

## Use it when

When limbs look like sausages and shapes look limp, in characters, creatures and props. Machine parts are often symmetrical by nature, and rubber characters are curved all over.

## Not when

Mechanical parts are often symmetrical by nature.

## Targets and checks

Peaks of left and right contour curvature do not coincide. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each limb or form, make one contour nearly straight (low curvature) and the opposite curved, with curvature maxima offset along the axis by 10-25% of the length.

- **Unity:** Check the model as a black silhouette with an Unlit material from the game camera, and move the high points of both sides apart.
- **Unreal:** Check the model as a black silhouette with an Unlit material from the game camera, and move the high points of both sides apart.
- **Godot:** Check the model as a black silhouette with an unshaded material from the game camera, and move the high points of both sides apart.

## Traps

Snowman arms: bulges that mirror each other. All curves on a body that should have bones. All straights, which looks like wood, unless that is your style.

## In VR

The player sees both sides, so design the curve around the form and not only for the front view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Figure Drawing: Design and Invention](https://openlibrary.org/works/OL16945002W) (Michael Hampton, 2009). Rhythm and asymmetry in the figure.
- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981). "Solid drawing" and avoiding twins.
- [Figure Drawing for All It's Worth](https://openlibrary.org/works/OL181332W) (Andrew Loomis, 1943). Figure construction from the master of the clean contour.
