# Line quality

Also called: line weight, ghosting, contour, lineart.

A line has weight, speed and confidence, and all three show. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/line-quality/

## Symptoms

- shaky lines
- drawing looks amateur
- lineart looks flat

## Use it when

For drawn sprites, concept sheets, comics and outlined 3D styles. Technical drawings and icons keep one width.

## Not when

Technical diagrams and icons use constant width.

## Targets and checks

Stroke count per contour is low; width changes are continuous. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Render contours as few long strokes with smooth curvature. Modulate width 1x to 3x: heavier at overlaps, undersides and weight-bearing points; lighter toward the key light.

- **Unity:** For outlined 3D, drive the hull thickness by vertex color, so that artists can thin the line near light and thicken it at overlaps.
- **Unreal:** For outlined 3D, drive the hull or overlay thickness by vertex color, so that artists can thin the line near light and thicken it at overlaps.
- **Godot:** Use Line2D with a width curve in 2D. In 3D, drive the grow amount of the outline pass by vertex color.

## Traps

Petting the line with short strokes. Drawing long curves from the wrist. An outline that is three times thicker everywhere, with no reason. Weight on the side that faces the light.

## In VR

Thin lines flicker in a headset. Keep outlines at least two pixels wide on the device, or let them fade with distance.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Drawabox Lesson 1: Lines, Ellipses and Boxes](https://drawabox.com/lesson/1) (Uncomfortable (Irshad Karim)). The free course that starts with exactly this.
- [Why Do Line Drawings Work? A Realism Hypothesis](https://arxiv.org/abs/2002.06260) (Aaron Hertzmann, 2020). A theory of why line drawings look like things.
- [The Practice and Science of Drawing](https://www.gutenberg.org/ebooks/14264) (Harold Speed, 1913). "Line drawing and mass drawing", a classic chapter.
- [Guilty Gear Toon Line Control Techniques [ENG ver.]](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng) (Junya C. Motomura (Arc System Works), 2025). How artists set the width of a 3D outline point by point.
