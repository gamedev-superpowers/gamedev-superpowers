# Pairing typefaces

Also called: font pairing, superfamily, contrast.

Clearly different or the same; never nearly the same. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/pairing-type/

## Symptoms

- fonts do not go together

## Use it when

When you add a second font, or when two fonts look almost the same. A loud poster may let two faces collide on purpose.

## Not when

Expressive posters may collide faces on purpose.

## Targets and checks

Each family appears only in its role. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use one family, or two with different classification and similar x-height ratio (within 5%). Assign fixed roles. Never pair two faces from the same classification.

- **Unity:** Allow two font assets in the project, one per role, and set them only through styles.
- **Unreal:** Allow two font assets in the project, one per role, and set them only through text styles.
- **Godot:** Allow two fonts in the Theme, one per role, and do not override fonts on single nodes.

## Traps

Two geometric sans faces together. Two loud display faces arguing. Three or more families because each was nice on its own.

## In VR

Each font needs its own atlas, and thin display faces break up in the headset. One sturdy family is often enough.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Fonts Knowledge](https://fonts.google.com/knowledge) (Google Fonts). Guides to pairing and contrast.
- [Control video game](https://fontsinuse.com/uses/48689/control-video-game) (Fonts In Use). Every typeface of the game, and the job each one has.
- [Thinking with Type](https://openlibrary.org/works/OL2969855W) (Ellen Lupton, 2004). Mixing typefaces, with examples to copy.
- [The Elements of Typographic Style](https://openlibrary.org/works/OL854086W) (Robert Bringhurst, 1992). Pairing by inner structure and history.
