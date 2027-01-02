# Leading lines and eye flow

Also called: leading lines, gaze direction, eye flow, implied line.

Roads, arms, glances and shadows all point somewhere. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/leading-lines/

## Symptoms

- players get lost
- eye leaves the picture

## Use it when

When players or viewers look away from the goal, in corridors, vistas and key art. For finding the way through a whole level, combine lines with light and landmarks.

## Not when

Too many converging lines look like a comic speed effect; use only if intended.

## Targets and checks

Extend the vectors and count intersections near the focal point. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List dominant edges, limbs and gaze vectors. At least two should converge within 10% of the frame width of the focal point; none should run uninterrupted to a corner.

- **Unity:** Lay roads, cables and fences along a Spline toward the goal, and check from the spots where the player enters the space.
- **Unreal:** Lay roads, cables and fences along Landscape Splines or spline meshes toward the goal, and check from the spots where the player enters.
- **Godot:** Lay roads, cables and fences along a Path3D toward the goal, and check from the spots where the player enters the space.

## Traps

Lines that meet at an empty place. A line that runs out of a corner and takes the eye with it. A character who looks out of the frame with no space in front. Every line aimed at the same spot.

## In VR

Lines on the floor and ceiling work at any head angle. Lines that only meet from one viewpoint fall apart when the player leans.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). Lines of force in story frames, page after page.
- [Pictorial Composition and the Critical Judgment of Pictures](https://www.gutenberg.org/ebooks/26638) (Henry Rankin Poore, 1903). Free chapters on lines, entrances and exits.
- [The Art of The Witness](https://gdcvault.com/play/1020552/The-Art-of-The-Witness) (Luis Antonio, 2014). How a game leads you with shapes and views.
- [Invisible Intuition: Blockmesh and Lighting Tips to Guide Players](http://davidshaver.net/DShaver_Invisible_Intuition_DirectorsCut.pdf) (David Shaver, 2018). The hallway with pipes, cones and a cable, step by step in a gray level.
- [The Last Supper (Leonardo)](https://en.wikipedia.org/wiki/The_Last_Supper_(Leonardo)) (Wikipedia, encyclopedia). Where the lines of the room meet, with sources.
