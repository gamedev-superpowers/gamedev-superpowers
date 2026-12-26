# Modular environment kits

Also called: modular level kit, snap grid, kitbashing, grid snapping, pivot placement, modular walls, modular assets, seams between meshes, gaps between walls, wall pieces, modular architecture kit, ProBuilder.

Build a reusable wall kit that snaps together without seams. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/modular-kits/

## Symptoms

- Seams between wall pieces
- Modular tiles overlap

## Use it when

Use repeatable walls, floor pieces and trims to build many rooms from a small kit.

## Not when

Don't build a modular kit for a one-off scene, a small game with a few unique rooms, or organic, irregular spaces: unique meshes are faster there. Kits suit walls, floors, corridors and trims, not hero props. If the pieces don't share a pivot corner and scale yet, fix that before making more of them. Start with five to ten pieces and a test room, then grow the kit.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Width of the piece against the grid: a real gap or overlap, the same at every joint.
- Pivot and export scale: one bad piece, or every piece off by the same factor.
- Lightmaps: seams in the light although the meshes touch; look at the lightmap resolution, padding and UV overlap.
- Normals at the joint: edges that do not match give a line in the shading.
- Texture density and phase: bricks that jump at the joint; use world-aligned or tiling textures.
- Walls without thickness: light and shadow leak through although nothing is open.

## Shipping bar

What a shipped version does that a first working version leaves out: Each kit starts as untextured proof pieces that fix the footprint, pivots and names, moves to graybox of the most used pieces before any final art, and is stress-tested in the editor the whole way by looping halls back on themselves and stacking pieces; sub-kits use footprints that are multiples of each other, and variants and lightweight unique props delay the eye noticing reuse.

Signs of the first-try version, to look for in a render or a run:
- A hallway looped back to its start misses by a gap or overlaps
- Walls of adjacent pieces are coplanar and flicker
- Stacked floors intersect
- The same piece and clutter arrangement recurs in one view

From [Skyrim's Modular Approach to Level Design](http://blog.joelburgess.com/2013/04/skyrims-modular-level-design-gdc-2013.html).

## Targets and checks

Write a script that loads every kit mesh and prints its bounds in world units, flagging any size that is not a whole multiple of the grid unit (tolerance 0.001) or any pivot that is not at the agreed corner. Build a test room with a straight run of 20 pieces and every corner type, and assert the gap between neighbouring bounds is 0 ± 0.001. Put a bright unlit colour behind the walls and take a screenshot to expose gaps and light leaks. Import a 1 m reference piece and confirm it measures 1 m after export scale. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose a footprint, the box that each piece fills on the grid, before modeling, and make every other footprint a multiple or a clean half of it (512 with 256 works, 512 with 384 leaves gaps). Fix one pivot corner for the whole kit. Structural faces end exactly on the footprint where pieces join and stay inside it everywhere else. Let designers snap at half the footprint. Test in the engine: a straight run, every corner, and a loop that returns to its start; errors only show when the loop closes.

- **Unity:** Use grid snapping and inspect imported mesh bounds in world units.
- **Unreal:** Use translation snapping and check the imported pivot against the kit grid.
- **Godot:** Enable 3D transform snapping and align MeshInstance3D origins to a shared corner.

## Traps

Snapping the origins while ignoring export scale or decorative trim that extends beyond the joint.

## In VR

Walk up to joints and inspect gaps at eye level.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Skyrim's Modular Approach to Level Design](http://blog.joelburgess.com/2013/04/skyrims-modular-level-design-gdc-2013.html) (Joel Burgess, 2013, Grid footprints, pivots & kit discipline). Bethesda's classic GDC breakdown of building hundreds of dungeons from disciplined modular kits.
- [Architectural Modeling Guidelines](https://dev.epicgames.com/documentation/fortnite/architectural-modeling-guidelines-in-unreal-editor-for-fortnite) (Epic Games, Grid dimensions and pivots). See how a production kit defines consistent building dimensions.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Section 15.4 The Game World Editor). Explains how engine world builders snap, instance and stream modular environment pieces.

Shipped games:

- **Skyrim**: Two artists made seven kits whose pieces fit a shared grid footprint, and eight level designers snapped them into well over 400 interiors. Each kit is proved with crude pieces first, while a designer tries to break it. Free pillars, boulders and archways then hide the right angles. [Skyrim's Modular Approach to Level Design](http://blog.joelburgess.com/2013/04/skyrims-modular-level-design-gdc-2013.html)
- **Darkest Dungeon II**: Cut the world into small tiles that rotate and mirror, ban turns the camera cannot follow, and give artists a tool that shows how often each tile will appear. [Evolving Worlds from Chaos: The Art-Led Approach of 'Darkest Dungeon 2's' Procedural Generation](https://www.youtube.com/watch?v=9j3I3owY8a8)
- **XCOM 2**: Build handmade plots with slots, fill them with handmade buildings and small cover pieces on one shared size base, and let rules on facing, driveways and zones decide what may go where. [Plot and Parcel: Procedural Level Design in XCOM 2](https://www.youtube.com/watch?v=5jrq5rDI4dk)
