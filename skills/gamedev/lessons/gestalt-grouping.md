# Gestalt: how the eye groups things

Also called: Gestalt, proximity, similarity, closure, common region.

Your viewer sorts the picture before reading it; help them. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gestalt-grouping/

## Symptoms

- layout is confusing
- do not know what belongs together

## Use it when

When people link the wrong price, label, button or lever to a thing, and before you add another box. Dense tables may need lines as well as space.

## Not when

Dense data grids may need rules in addition to space.

## Targets and checks

For each label, nearest neighbor is its own content. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make distance, look and boxes agree: which one wins depends on how strong each is. As a start, set inner spacing (within group) to at most half of outer spacing (between groups). Remove borders that duplicate grouping already shown by space.

- **Unity:** Nest Layout Groups so that the spacing inside a group is at most half of the spacing between groups, then delete the extra panels.
- **Unreal:** Nest Vertical and Horizontal Boxes so that padding inside a group is at most half of the padding between groups, then delete extra borders.
- **Godot:** Nest BoxContainers so that separation inside a group is at most half of the separation between groups, then delete the extra panels.

## Traps

Equal spacing between everything. Boxes inside boxes, when space would do. Two unrelated things in the same color. A heading exactly halfway between two sections.

## In VR

Depth groups too: controls on one plane belong together. A label floating nearer than its button belongs to nothing.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [A Century of Gestalt Psychology in Visual Perception I](https://pmc.ncbi.nlm.nih.gov/articles/PMC3482144) (Wagemans et al., 2012). The big review of a century of evidence.
- [Proximity Principle in Visual Design](https://www.nngroup.com/articles/gestalt-proximity/) (Nielsen Norman Group). Proximity in interfaces, with good and bad examples.
- [Art and Visual Perception](https://openlibrary.org/works/OL980214W) (Rudolf Arnheim, 1954). Grouping in paintings.
- [The Principle of Common Region: Containers Create Groupings](https://www.nngroup.com/articles/common-region/) (Nielsen Norman Group, article). When a box can overpower closeness, and how too many boxes add clutter.
- [Common region wins the competition between extrinsic grouping cues](https://link.springer.com/article/10.3758/s13423-017-1254-3) (Pedro R. Montoro, Cristina Villalba-García, Dolores Luna, José A. Hinojosa, 2017). Sets two cues to the same strength and then lets them compete.
