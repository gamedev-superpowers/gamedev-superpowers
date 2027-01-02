# Circles in perspective

Also called: ellipse, minor axis, cylinder.

A wheel seen from the side is an ellipse, and it has rules. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ellipses/

## Symptoms

- cup looks wrong
- wheels look wrong

## Use it when

For wheels, cups, rings, towers and shields in 2D art, and for judging drawn or generated pictures. A naive style may flatten the bottom of a cup on purpose.

## Not when

Naive styles may flatten bases deliberately.

## Targets and checks

Angle between ellipse minor axis and projected axis is under 2 degrees. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Project circles exactly; the minor axis of the ellipse must align with the projected surface normal. Openness increases with angular distance from eye level.

- **Unity:** Take the shape from a real cylinder: render one from the game camera and paint over it, instead of scaling a circle by eye.
- **Unreal:** Take the shape from a real cylinder: place one in the level, capture it from the game camera and paint over it.
- **Godot:** Take the shape from a real cylinder: place a CylinderMesh, capture it from the game camera and paint over it.

## Traps

Pointed ends. An ellipse that is drawn well and turned away from its axle. A flat line at the bottom of a cup with a curved rim. The same openness for every ring of a tower.

## In VR

Use real geometry for round things, with enough sides: a wheel of 12 sides shows its corners at arm’s length.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Drawabox Lesson 1: Lines, Ellipses and Boxes](https://drawabox.com/lesson/1) (Uncomfortable (Irshad Karim)). Ellipse drills with common mistakes.
- [How to Draw](https://designstudiopress.com/products/how-to-draw) (Scott Robertson and Thomas Bertling, 2013). Minor axis, degree and all the constructions.
- [Elements of perspective](https://www.handprint.com/HP/WCL/tech10.html) (Bruce MacEvoy, handprint). Circles in perspective, with proof.
- [Paolo Uccello, Scientist of the Day](https://www.lindahall.org/about/news/scientist-of-the-day/paolo-uccello/) (Linda Hall Library, article). The chalice with 32 sides, shown with its folds and creases.
