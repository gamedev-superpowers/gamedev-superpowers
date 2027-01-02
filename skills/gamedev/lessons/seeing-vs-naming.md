# Seeing against naming

Also called: symbol drawing, observational drawing, negative space.

Your brain hands you a symbol; drawing asks for the shape that is really there. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/seeing-vs-naming/

## Symptoms

- my drawings look childish

## Use it when

When you paint, model or animate from a reference and the result looks childish or generic. Skip it for icons, map signs and very simple styles: there the symbol is what you want, because the player has to name the thing at once.

## Not when

Not relevant to deliberately iconic or symbolic work such as icons.

## Targets and checks

Overlay reference and result; large landmarks agree within a few percent of image height.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When generating or checking a drawing from reference, compare proportions, angles and negative shapes as measurements before labeling parts.

- **Unity:** Put the reference on a Quad or UI image behind the model, match the camera to the photo with a Physical Camera, and compare angles in the Scene view.
- **Unreal:** Use a reference plane or Media Plate behind the mesh and set the CineCamera to the focal length of the photo before you compare proportions.
- **Godot:** Show the reference as a Sprite3D or TextureRect behind the model, and set the fov of the Camera3D to match the photo.

## Traps

Drawing the outline from memory while the reference sits in front of you. Correcting details when the big proportions are off. Giving every plank, brick and scale the same size and the same wear, because "walls are made of bricks".

## In VR

Trace proportions at real scale: stand a photo of known height next to the model and compare them by eye from where the player will stand.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Drawing on the Right Side of the Brain](https://openlibrary.org/works/OL12164892W) (Betty Edwards, 1979). The classic course on drawing perceived shapes; the upside-down exercise comes from here.
- [Visual Revolution of The Vanishing of Ethan Carter](https://web.archive.org/web/20170115193115/http://www.theastronauts.com/2014/03/visual-revolution-vanishing-ethan-carter/) (Andrzej Poznanski, The Astronauts, 2014). An art director on why game artists look at a photo of a wall and still paint the wall in their head.
- [Art and Illusion](https://openlibrary.org/works/OL686192W) (E. H. Gombrich, 1960). Why artists start from schemas and correct them against the world.
- [Drawabox Lesson 1: Lines, Ellipses and Boxes](https://drawabox.com/lesson/1) (Uncomfortable (Irshad Karim)). Structured first exercises for the hand.
