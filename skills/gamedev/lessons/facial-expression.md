# Facial expression

Also called: FACS, Duchenne smile, expression.

Brows and lids do more than the mouth. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/facial-expression/

## Symptoms

- smile looks creepy
- character has no emotion

## Use it when

When a smile looks creepy, when a character feels empty, and when you choose which blend shapes to make. At icon size, only mouth and brows survive.

## Not when

Icon-size faces rely on mouth and brow shapes alone.

## Targets and checks

Cropped to the eyes only, testers still name the emotion. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Drive brows, lids, cheeks and mouth together. For joy combine cheek raise and lid narrowing with the mouth. Add 10-20% left-right asymmetry.

- **Unity:** Drive brows, lids and cheeks together with the mouth as blend shapes on the Skinned Mesh Renderer, with a small difference between left and right.
- **Unreal:** Drive brows, lids and cheeks together with the mouth through Control Rig or MetaHuman curves, with a small difference between left and right.
- **Godot:** Drive brows, lids and cheeks together with the mouth as blend shapes from an AnimationPlayer, with a small difference between left and right.

## Traps

Changing only the mouth. Perfectly symmetrical expressions. Maximum intensity in every shot.

## In VR

Eye contact is strong in a headset. Let characters look at the player and away again, and blink, before you add more face shapes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Artist's Complete Guide to Facial Expression](https://openlibrary.org/works/OL4480183W) (Gary Faigin, 1990). The best visual book on the subject.
- [Facial Action Coding System](https://en.wikipedia.org/wiki/Facial_Action_Coding_System) (Wikipedia). The scientific catalog of facial movements.
- [Understanding Comics](https://openlibrary.org/works/OL276032W) (Scott McCloud, 1993). Mixing basic emotions like colors.
- [Half-Life 2](https://en.wikipedia.org/wiki/Half-Life_2) (Wikipedia). How the study of real faces went into a shipped game.
  - Verified fact: Animator Ken Birdwell studied the work of Paul Ekman, who had researched how facial muscles express emotion.
