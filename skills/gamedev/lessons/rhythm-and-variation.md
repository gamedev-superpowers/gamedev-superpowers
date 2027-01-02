# Rhythm and variation

Also called: rhythm, repetition, clustering, variation.

Repeat, repeat, then change. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/rhythm-and-variation/

## Symptoms

- procedural placement looks fake
- repetitive
- boring pattern

## Use it when

When scattered rocks, trees, houses or windows look like a spreadsheet, and when a street or a cast is dull. Lists and grids in an interface need equal steps.

## Not when

UI lists and grids need equal intervals.

## Targets and checks

Ratio of variance to mean of neighbor distance is well above a uniform grid; sizes span at least 3x. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For scatter use clustered distributions: parent points plus children, heavy-tailed size distribution, density mask with clearings. Keep one shared property constant.

- **Unity:** Scatter with clusters: choose parent points first, then children around them. Give scale a wide range with few large ones in the terrain brush.
- **Unreal:** In PCG, sample points, prune with a density noise, and give scale a wide range with few large ones. The foliage tool’s even spread is a start only.
- **Godot:** Place parent points and then children for a MultiMeshInstance3D, and give scale a wide range with few large ones.

## Traps

Scattering things evenly and calling it natural. Changing everything at once, so no family is left. Breaking the pattern in three places. Repeating the same bottle and bucket in every room.

## In VR

Repetition shows at once when the player can lean and compare two copies. Turn and scale the ones within reach.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Visual Story](https://www.routledge.com/The-Visual-Story-Creating-the-Visual-Structure-of-Film-TV-and-Digital/Block/p/book/9781138014152) (Bruce Block, 2020). Rhythm as one of the basic visual components.
- [Understanding Comics](https://openlibrary.org/works/OL276032W) (Scott McCloud, 1993). Rhythm and time across panels.
- [Composition](https://www.gutenberg.org/ebooks/45410) (Arthur Wesley Dow, 1899). Exercises in repetition and spacing.
- [Skyrim's Modular Approach to Level Design](http://blog.joelburgess.com/2013/04/skyrims-modular-level-design-gdc-2013.html) (Joel Burgess, 2013). What players noticed first when rooms and clutter repeated, and how the team answered.
