# Big, medium, small

Also called: primary secondary tertiary, shape hierarchy, 70/30, greebles.

One size family sounds flat; three make a chord. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/big-medium-small/

## Symptoms

- boring design
- noisy design
- scale feels wrong

## Use it when

When a boss, a prop, a ship or a building is boring or noisy and you cannot say why. Repeating patterns and grids are exempt.

## Not when

Repeating patterns and grids are exempt.

## Targets and checks

From gameplay distance, one or two shapes still name the thing, and the small parts sit in groups with calm areas between them. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List the parts by area. One or two should be clearly larger than all others, a few medium, the rest small. Percentages such as 70/30 are a rule of thumb of single artists, not a target. Cluster small shapes near joints and focal areas.

- **Unity:** Look at the asset at three distances with the LOD Group preview: each step back should lose the small shapes and keep the big ones.
- **Unreal:** Look at the asset at three distances with forced LODs: each step back should lose the small shapes and keep the big ones.
- **Godot:** Look at the asset at three distances with the lod_bias setting: each step back should lose the small shapes and keep the big ones.

## Traps

Dividing a form in half, then in half again. Strips of detail with even width. Small parts glued across the entire surface. Treating 70/30 as a target to measure.

## In VR

Small shapes give scale. Something the player knows the size of, such as a door handle, makes a large thing feel large.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve). Areas of rest and areas of detail, as a production rule.
- [Imaginative Realism](https://openlibrary.org/works/OL14935263W) (James Gurney, 2009). How to make imagined things look large.
- [The Art of 'Overwatch': Evolving a Legacy](https://gdcvault.com/play/1024268/) (Bill Petras and Arnold Tsang, 2017). Clean large shapes with controlled detail.
- [Environment Design: Modularity, Color & Composition](https://80.lv/articles/environment-design-modularity-color-composition/) (Felix Leyendecker, 80 Level, interview). Where the 70/30 rule in this lesson comes from, in the words of the artist who uses it.
