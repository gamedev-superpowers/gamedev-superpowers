# Square and hex grids

Also called: hex grid, hexagonal grid, square grid, tile-based movement, cube coordinates, axial coordinates, offset coordinates, movement range, grid distance, diagonal movement, snap to grid, grid pathfinding.

Count steps the way the board connects, then draw the walk. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/grid-and-hex-movement/

## Symptoms

- the highlighted movement range goes through walls
- clicking near a tile edge selects the neighboring hex
- diagonal movement is faster than straight movement
- a unit slips between two walls that touch at the corner
- two units end up on the same tile when ordered quickly
- hex neighbors are wrong on every other row

## Use it when

Tactics, strategy, roguelikes, puzzles and builders where the player counts spaces. Choose squares for cities, rooms, pushing in straight lines and four-way controls. Choose hexes when movement and ranged threat should spread evenly in every direction. If the player steers freely with a stick, use ordinary movement and keep the grid for building or pathfinding only.

## Not when

Do not force a grid onto free movement because pathfinding is easier: players feel the snapping. Do not build three coordinate systems, rings and wraparound for a game that only needs a 9x9 array and four neighbors. Do not use physics or colliders to decide which cell a unit occupies. Keep the engine's tile node for drawing if its coordinates are offset, and convert at the boundary only.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- 4, 6 or 8 neighbors: the shape of every range
- diagonal cost and corner cutting: whether walls hold
- pass-through and stopping rules: how often units block each other
- seconds per cell and skip: how slow a turn feels
- cell size on screen: whether players can count and click
- zones of control and terrain cost: whether position matters

## Targets and checks

For every cell in a test board, assert to_cell(to_world(c)) == c, and repeat with points near each edge. Assert that neighbors are symmetric (b in neighbors(a) exactly when a in neighbors(b)) on odd and even rows. On an empty hex board, the range at radius n holds 1 + 3n(n + 1) cells. Place a wall and assert the range does not pass it. Issue two move orders into one cell on the same frame and assert only one succeeds. Capture a frame of the highlight and count cells by eye against the rule text. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Represent cells as integer coordinates and keep world positions out of the rules. Write one module with to_world, to_cell, neighbors, distance and line, and route every system through it. Square grids: decide 4 or 8 neighbors, the diagonal cost, and whether a diagonal may pass between two blocked cells, then use the matching distance (Manhattan, Chebyshev or octile). Hex grids: store axial (q, r) and derive s = -q - r; distance = max(|dq|, |dr|, |ds|); round a fractional position with cube rounding (round all three, then recompute the one that moved most from the other two). Compute movement range and paths with a cost flood (Dijkstra or A*) over the same neighbor function, with separate can_pass and can_stop tests. On a move order, update the occupancy map first, then animate the sprite along the returned path at a set time per cell; the animation never decides where the unit is, and it can be skipped or sped up.

- **Unity:** Grid and Tilemap with a hexagonal (point top or flat top) cell layout; Grid.WorldToCell and Tilemap.GetCellCenterWorld convert. Hex cell coordinates are offset (every other row or column is shifted), so convert to axial before doing math. Unity has no grid pathfinder for tile cells: write the flood yourself.
- **Unreal:** Paper2D tile maps have a HexagonalStaggered projection for drawing. For a gameplay grid keep your own TMap or TArray keyed by cell, draw tiles with instanced static meshes, and use the generic FGraphAStar (GraphAStar.h, AIModule) with your own neighbor and cost functions.
- **Godot:** TileMapLayer with a square, isometric or hexagonal TileSet: local_to_map, map_to_local, get_surrounding_cells and get_neighbor_cell. AStarGrid2D covers square and isometric cells with diagonal_mode and a heuristic, but has no hexagonal cell shape: for hexes add each cell to AStar2D and connect its neighbors.

## Traps

Using distance to show movement range, so the highlight goes through walls. Rounding fractional hex coordinates one by one, which can pick the wrong tile. Mixing up which rows are shifted between the art and the math. Letting a unit cut a corner between two diagonal walls by accident. Treating the tile a unit walks through and the tile it may stop on as the same test.

## In VR

Highlight the cell under the pointer on the board surface and keep it until the ray clearly enters another cell, so hand tremor does not flicker between neighbors. A tabletop-sized board at a comfortable height needs cells large enough to hit with a ray.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Hexagonal Grids](https://www.redblobgames.com/grids/hexagons/) (Amit Patel (Red Blob Games), 2013). Offset, axial and cube coordinates side by side, with distance, rounding, ranges, rings and pixel conversion in interactive diagrams.
- [Old World Designer Notes #3: One Unit per Tile](https://www.designer-notes.com/?p=1696) (Soren Johnson, 2021). A designer of two Civilization games on hexes against squares, and on what goes wrong when units block each other: traffic jams, and the need to walk through a friend without stopping there.
- [Into the Breach Design Postmortem](https://www.youtube.com/watch?v=s_I07Iq_2XM) (Matthew Davis (Subset Games), 2019, Audience question near minute 55). A shipped tactics game on a square board, and why the team never moved to hexes.
- [AStarGrid2D](https://docs.godotengine.org/en/stable/classes/class_astargrid2d.html) (Godot Engine contributors, Godot 4). The diagonal modes and heuristics, which are the square-grid rules written as settings.
- [TileMapLayer](https://docs.godotengine.org/en/stable/classes/class_tilemaplayer.html) (Godot, 2026). Converting between positions and cells, and asking for neighbors in any tile shape.
- [Hexagonal tilemaps](https://docs.unity3d.com/6000.0/Documentation/Manual/Tilemap-Hexagonal.html) (Unity, 2026). Point-top and flat-top layouts, and which rows or columns are offset.
