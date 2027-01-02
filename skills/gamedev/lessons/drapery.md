# Folds and drapery

Also called: drapery, pipe fold, zigzag fold, tension point.

Cloth hangs from points and wrinkles where it is squeezed. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/drapery/

## Symptoms

- clothes look fake
- wrinkles look random

## Use it when

For clothing in sculpts, normal maps, sprites and paintings, when wrinkles look random. Skin-tight and cartoon styles may leave folds out.

## Not when

Skin-tight and cartoon styles may drop folds.

## Targets and checks

At least 80% of major folds trace back to a support or bend. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Place folds from tension points (shoulder, elbow, hip, knee) outward. Choose type by cause: hang, sag, compress, twist. Scale count and sharpness by material thickness.

- **Unity:** Sculpt or bake the large folds from tension points, and use Cloth only for parts that hang free, such as a cape or a skirt.
- **Unreal:** Sculpt or bake the large folds from tension points, and use Chaos Cloth only for parts that hang free, such as a cape or a skirt.
- **Godot:** Sculpt or bake the large folds from tension points, and use SpringBoneSimulator3D or SoftBody3D for parts that hang free.

## Traps

Evenly spaced wrinkles everywhere. Folds that cross the form at random. The same folds for leather and silk.

## In VR

Normal-mapped folds look painted on at arm’s length, since both eyes see no depth. Model the large folds on sleeves and gloves.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Figure Drawing: Design and Invention](https://openlibrary.org/works/OL16945002W) (Michael Hampton, 2009). A clear chapter on fold types.
- [Figure Drawing for All It's Worth](https://openlibrary.org/works/OL181332W) (Andrew Loomis, 1943). The clothed figure.
- [Creative Illustration](https://openlibrary.org/works/OL11359038W) (Andrew Loomis, 1947). Drapery in illustration.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007, Sections 3 and 4.1). Folds used on purpose: they repeat the shapes of the outline.
  - Verified fact: Clothing folds inside a character were designed to echo its silhouette, as in the commercial illustrations that inspired the game.
  - Verified fact: J. C. Leyendecker, Dean Cornwell and Norman Rockwell are named as the models.
