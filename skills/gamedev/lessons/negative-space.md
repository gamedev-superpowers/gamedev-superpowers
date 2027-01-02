# Negative space

Also called: white space, figure-ground, breathing room.

The empty part is a shape too, and you are designing it whether you know it or not. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/negative-space/

## Symptoms

- cramped
- cheap looking layout
- cluttered

## Use it when

When a title screen feels cramped or cheap, when a pose is hard to read, and when a moment should feel lonely or important. Dense tools need information more than calm.

## Not when

Dense tools and dashboards prioritize information per screen.

## Targets and checks

Largest empty rectangle is contiguous and placed on the side the subject faces. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Reserve an intentional empty region of 30-60% for calm or premium tone. Make margins unequal by role: outer larger than inner. Check that the negative shape is simple.

- **Unity:** Set padding and spacing on Layout Groups or in USS from one list of sizes, and leave the area in front of the subject free of props.
- **Unreal:** Set padding in UMG slots from one list of sizes, and exclude foliage and props around the subject with a blocking volume.
- **Godot:** Use MarginContainer and separation values from the Theme, and keep props out of the area in front of the subject.

## Traps

Even gaps all around, so the space has no shape. Filling the corners. Small trapped pockets of space between things. Shrinking everything to make room.

## In VR

Empty space around the player is comfort. Keep a free zone at arm’s length, and let quiet walls sit behind important things.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Drawing on the Right Side of the Brain](https://openlibrary.org/works/OL12164892W) (Betty Edwards, 1979). Drawing the space in place of the object.
- [Grid Systems in Graphic Design](https://openlibrary.org/works/OL3106695W) (Josef Müller-Brockmann, 1981). White space as a planned element in a grid.
- [Picture This: How Pictures Work](https://openlibrary.org/works/OL2732683W) (Molly Bang, 1991). What empty space makes you feel.
- ['God of War Ragnarök': Building the UI for a AAA Sequel](https://www.youtube.com/watch?v=C5gfkeFXDq8) (Zach Bohn (Santa Monica Studio), 2023). How the team gave Kratos room and arranged the menus around him.
