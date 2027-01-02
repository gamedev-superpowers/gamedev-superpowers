# Describe before you judge

Also called: Feldman method, formal analysis, critique.

Four steps that turn "I don't like it" into something you can fix. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/describe-before-you-judge/

## Symptoms

- give me feedback on this image
- it looks off

## Use it when

When feedback starts with "it looks off", in art reviews and playtest notes, and when you review pictures that a generator made. A missing texture needs a bug report and not four steps. And when players all laugh at the same spot, believe the laugh first and describe afterwards.

## Not when

Do not open with a verdict.

## Targets and checks

Each criticism cites a location and a visual property.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Structure visual feedback as: observation (pointable), arrangement, effect on the viewer, verdict against the stated goal, one proposed change.

- **Unity:** Attach a screenshot with the camera position to each note. Unity’s Scene view camera can be copied to a Camera with GameObject > Align With View.
- **Unreal:** Save the view with a camera bookmark (Ctrl and a number key) so that everyone in the review looks at the same frame.
- **Godot:** Save the review view as a Camera3D in the scene, and use Preview on it, so that everyone looks at the same frame.

## Traps

Starting with a verdict and then hunting for reasons. Describing your feelings in the first step. Skipping the goal: a monster that makes you uneasy is doing its job. Telling the artist what to draw, when your job was to say what you see.

## In VR

Describe where the head was and what the player looked at. A flat screenshot leaves out both.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Understanding Formal Analysis](https://www.getty.edu/education/teachers/building_lessons/formal_analysis.html) (J. Paul Getty Museum). The museum's own guide to analyzing line, shape, color and space.
- [Connecting Visuals to Gameplay at Valve](https://cdn.fastly.steamstatic.com/apps/valve/2008/MIGS08_ConnectingVisualsToGameplay.pdf) (Jason Mitchell, 2008, Page 58). An early screenshot of Left 4 Dead with a remark that names what to change.
- [Art Terms](https://www.tate.org.uk/art/art-terms) (Tate). A dictionary for when you need the word.
- [Aesthetic Judgment](https://plato.stanford.edu/entries/aesthetic-judgment/) (Stanford Encyclopedia of Philosophy). The long argument about whether taste can be right or wrong.
