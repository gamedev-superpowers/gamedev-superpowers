# Simplify, then exaggerate

Also called: stylization, abstraction, caricature, exaggeration.

Stylizing is deciding what to keep. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/simplification/

## Symptoms

- style is inconsistent
- stylized character is not recognisable

## Use it when

When a small sprite is a blur, when you stylize from photos, and when a cartoon version has lost what made it recognizable. Scientific pictures need accuracy.

## Not when

Scientific and medical illustration needs accuracy.

## Targets and checks

Testers name the subject from the simplified version; detail density is even across assets. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List 2-3 identifying features. Remove shapes until recognition drops, then restore the last. Scale identifying proportions by 1.2-1.6x. Keep one detail level across the scene.

- **Unity:** Set a triangle and texture budget per asset class and one texel density, so that the level of simplification stays the same across a scene.
- **Unreal:** Set a triangle and texture budget per asset class and one texel density. Nanite removes the limit on triangles, not the need for one level of detail.
- **Godot:** Set a triangle and texture budget per asset class and one texel density, so that the level of simplification stays the same across a scene.

## Traps

Simple shapes with realistic eyes stuck on. Removing the one feature that identifies the thing. Judging it only at full size. A different level of simplicity for every asset.

## In VR

Simple forms with clean normals hold up well up close and render fast, which makes a simplified style a good fit for standalone headsets.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Understanding Comics](https://openlibrary.org/works/OL276032W) (Scott McCloud, 1993). The famous chapter on icons and faces.
- [The Art of The Witness](https://gdcvault.com/play/1020552/The-Art-of-The-Witness) (Luis Antonio, 2014). Why the team removed detail from nature.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). Choosing which details to drop, and why.
- [Interview with the Creative Director of ABZÛ](https://80.lv/articles/interview-with-the-creative-director-of-abzu/) (Matt Nava, 80 Level, 2016). How the team chose the iconic elements of each fish, and kept noise under control.

Shipped games:

- **ABZÛ**: Draw fish as instanced static meshes and animate them with vertex math and a few blend shapes, then keep the picture readable with iconic shapes, tuned fog and cards that brighten the way. [Creating the Art of ABZU](https://www.youtube.com/watch?v=l9NX06mvp2E)
