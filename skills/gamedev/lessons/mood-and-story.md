# Mood and story in one image

Also called: visual storytelling, mood, narrative, tension.

Every picture answers: what just happened, and what happens next?. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/mood-and-story/

## Symptoms

- image has no story
- scene lacks emotion

## Use it when

For key art, loading screens, vistas and rooms that should say who lived there. Product shots and interface pictures need clarity more than a story.

## Not when

Product and UI images need clarity over narrative.

## Targets and checks

Testers answer "what just happened?" consistently. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

State one emotion and one story beat (before or after the peak). Align camera, light, color, shape and scale to it. Add one incongruent detail.

- **Unity:** Save camera, light and Volume as one prefab per shot, so that every decision can be tested against the one feeling.
- **Unreal:** Save camera, light and post process as one Level Sequence or Level Instance per shot, so that every decision can be tested against the one feeling.
- **Godot:** Save camera, light and Environment as one scene per shot, so that every decision can be tested against the one feeling.

## Traps

Everything in the scene explaining itself. Mood from a color filter alone. The peak of the action with no before or after.

## In VR

The player stands inside the picture. Let the story sit in objects they can pick up and turn, not in one framed view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). Story first, page after page.
- [Pyle as a Picture Maker](https://www.illustrationhistory.org/essays/pyle-as-a-picture-maker) (Illustration History, Norman Rockwell Museum). An illustrator who chose moments very carefully.
- [Picture This: How Pictures Work](https://openlibrary.org/works/OL2732683W) (Molly Bang, 1991). How shapes alone create fear.
- [Pixar in a Box](https://www.khanacademy.org/computing/pixar) (Khan Academy and Pixar). Free lessons on visual storytelling.
- [Integrating Narrative and Design: A Portal Post-Mortem](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf) (Kim Swift, Erik Wolpaw, 2008). A character told only by what he left behind.
  - Verified fact: You were once meant to meet another escaped test subject, the Rat Man. With two artists that was out of reach, so players find his rooms and his writing.
