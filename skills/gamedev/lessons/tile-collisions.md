# Tile collision

Also called: tilemap collision, grid collision, AABB against tiles, ghost collisions, catching on edges, seams between tiles, subpixel remainder, corner case, tile-based platformer.

Ask only the tiles in your way, one axis at a time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tile-collisions/

## Symptoms

- my character gets stuck on flat ground
- the player catches on the edge between two tiles
- the player sticks to a wall when moving diagonally
- sometimes I land on a corner and sometimes I hit its side
- the character jitters when standing on the floor
- the player ends up one pixel inside the wall
- moving left covers a different distance than moving right
- a fast fall goes straight through the floor tiles
- I can't get through a gap exactly my size

## Use it when

Use your own tile loop when the level is a grid and the character needs exact, repeatable movement: platformers, top-down adventures, puzzle games. When things must rotate, stack or bounce off each other, use a physics engine and merge the floor tiles into longer shapes.

## Not when

Don't write a tile solver when the level is not a grid, when bodies rotate, stack or bounce, or when the engine's controller already moves the character well: use its sweep with merged colliders. Free-form terrain needs polygon or mesh collision.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Axis order: which tile wins at a corner
- Step size: whether a fast box can skip over a tile
- Whole pixels with a remainder: jitter, gaps at walls and left-right symmetry
- Edge convention: whether touching counts as overlapping
- Box size against tile size: which gaps the character fits through
- Collider merging: whether a physics body can trip on inner edges
- Corner correction: whether a clip of a few pixels kills a jump
- Tile types: separate rules for solid, one-way and slope tiles
- Physics step rate: how far a body moves between two tests

## Shipping bar

What a shipped version does that a first working version leaves out: Celeste moves its player horizontally and then vertically, and when the head clips a corner on the way up it tries to slip past with shifts of up to 4 pixels sideways before it lets the ceiling stop the jump.

Signs of the first-try version, to look for in a render or a run:
- A jump dies on a one-pixel clip of a ceiling corner
- The box trips at tile joints
- Walking left and walking right cover different distances

From [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs).

## Targets and checks

Walk a long flat floor at every speed and assert that no step zeroes the horizontal velocity. Send the box diagonally at all four corners of a lone tile and assert the same result on every run. Hold each direction into a wall for 600 steps: the position must not change and nothing may overlap. Move left and then right for equal times and assert equal distances. Repeat at negative coordinates and at the fastest fall speed. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Collide a box with a tile grid without a physics engine. Keep the position in whole pixels and a float remainder per axis. Each step add velocity times dt to the remainder, take the rounded part, and advance X and then Y, one pixel at a time (or scan the tile rows the box spans and jump to the nearest solid edge). A position is blocked if any tile is solid in columns floor(left / T) to floor((left + w - 1) / T) and the matching rows. On a block, zero that axis's speed and remainder. Keep the axis order fixed. If an engine's physics already moves the character, do not add a second solver: merge the tile colliders instead.

- **Unity:** Add a Composite Collider 2D to the Tilemap Collider 2D and set Composite Operation to Merge; Extrusion Factor brings tile shapes close enough to combine. For your own solver, ask Tilemap.HasTile per cell.
- **Unreal:** Paper 2D sets collision per tile in the Tile Set and needs collision enabled on the Tile Map; check it with the Show Collision console command. A character you move yourself can read a grid of its own instead.
- **Godot:** TileMapLayer merges the collision shapes of similar cells inside each physics quadrant (physics_quadrant_size, 16 cells by default). For your own solver use local_to_map and get_cell_source_id instead of physics bodies.

## Traps

Testing the row at y + h instead of y + h - 1, so a box resting on the floor counts as inside it and cannot walk. Testing only the four corners of a box taller than a tile, which lets a single tile poke into its middle. Moving more than a tile in one jump without checking the tiles between. Moving both axes first and then pushing out of the nearest side, which picks the wrong side at corners. Rounding negative positions toward zero; use floor.

## In VR

Tile collision works the same in VR. If the tiles are blocks around the player, stop the body at a block but never drag the headset camera out of it; fade the view instead.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The guide to implementing 2D platformers](http://higherorderfun.com/blog/2012/05/20/the-guide-to-implementing-2d-platformers/) (Rodrigo Monteiro (Higher-Order Fun), 2012, Type #2: Tile Based (Smooth)). The clearest step-by-step account of which tiles to look at and in what order, with slopes and one-way ground after it.
- [Celeste & TowerFall Physics](https://maddymakesgames.com/articles/celeste_and_towerfall_physics/index.html) (Maddy Thorson, Actor Basics). How two shipped games keep integer positions, move a pixel at a time and keep the leftover fraction.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games), OnCollideV and UpwardCornerCorrection). The shipped movement code, including the corner correction on a head bump.
- [Ghost Collisions](https://box2d.org/posts/2020/06/ghost-collisions/) (Erin Catto, 2020). Why a box trips on flat ground made of several shapes, and what a physics engine has to know to stop it.
- [Collision detection and response](https://jonathanwhiting.com/tutorial/collision/) (Jonathan Whiting). The smallest version: find the few tiles under a rectangle, then move and test x and y separately.
- [A simple and generic 2D engine, part 1](https://deepnight.net/tutorial/a-simple-platformer-engine-part-1-basics/) (Deepnight Games). A different layout used for Dead Cells: a cell number plus a fraction inside the cell.
- [TileMapLayer](https://docs.godotengine.org/en/stable/classes/class_tilemaplayer.html) (Godot, 2026, physics_quadrant_size). How Godot merges tile collision shapes, and what that costs when you ask which cell you hit.
- [Tilemap Collider 2D reference](https://docs.unity3d.com/Manual/tilemaps/work-with-tilemaps/tilemap-collider-2d-reference.html) (Unity). The settings that decide whether Unity's tile shapes are combined.

Shipped games:

- **Lemmings**: Gary Timmons made easy versions of hard levels by giving more skills, added new levels as simple as digging down, and ordered them into a smooth curve. [Classic Game Postmortem: Lemmings](https://www.youtube.com/watch?v=ybs5FR-uUNI)
