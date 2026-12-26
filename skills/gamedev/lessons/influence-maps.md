# Influence maps

Also called: influence map, threat map, tactical map, danger map, proximity map, spatial reasoning, tactical analysis.

Spread danger over a grid, then ask it where to stand. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/influence-maps/

## Symptoms

- enemies run across the map to reach a safe spot
- enemies stand in the open when cover is a few steps away
- enemies stack on the same spot
- enemies flee from danger on the other side of a wall
- agents flip between two positions every refresh

## Use it when

Use an influence map when many agents keep asking the same spatial question: where to take cover, where the front line is, where to spread out, where it is crowded. Build the map once per refresh and every query becomes a lookup, where checking every pair of agents grows with the square of the crowd. Skip it for a single yes-or-no question about one enemy, where a distance check is cheaper; for exact line of sight or cover quality, which need ray casts; and for danger that never changes, which you can bake into the level. The map only supplies information. Pair it with utility scores, a behavior tree or a planner to make the decision.

## Not when

Do not build a map to answer one question about one enemy: a distance check is cheaper and easier to debug. It does not replace line-of-sight or cover queries, which need ray casts, and it is not worth it for danger that never changes, which you can bake into the level. Do not let it make decisions: it only supplies information to a utility, behavior-tree or planner layer. In a level with walls, straight-line distance gives wrong answers, so budget for path distance or choose another technique.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- cell size: positioning precision against stamping time
- refresh interval: how stale the picture is
- template curve and radius: how far a unit's presence reaches
- map weights: which danger or goal wins
- interest falloff: how far a character will travel for a better cell
- path distance or straight line: whether walls block influence
- query rate and re-pick margin: how often a character changes its mind

## Shipping bar

What a shipped version does that a first working version leaves out: Base maps are zeroed and stamped again about once a second, not faster than every 0.5 s and not slower than every 2 s. The cell size is the finest distance at which a character should choose where to stand, such as 1 m. Stamps come from precomputed templates picked by each agent's speed or threat range, with different curves for where a unit can get to and what it can hit. Each decision combines maps in a temporary working map around the asking agent, reused between queries, and weighs the result by distance so a near good cell beats a far better one.

Signs of the first-try version, to look for in a render or a run:
- Characters act on positions that are several seconds old.
- The maps are rebuilt every frame and stamping shows in the profile.
- A character crosses the level to reach a slightly better cell.
- A melee unit and a ranged unit project the same threat shape.

From [Modular Tactical Influence Maps](http://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter30_Modular_Tactical_Influence_Maps.pdf).

## Targets and checks

Stamp one unit of strength 2 with range 6 and n = 4 on an empty grid: assert each cell equals 2 x (1 - (d / 6)^4), with d measured to the cell centre, that cells at distance 6 or more are exactly 0, and that two overlapping stamps equal the sum of the separate stamps. For the safe-spot recipe, assert the returned cell matches an independent brute-force search over every cell within reach; with one enemy beside the agent and open ground behind it, assert the returned cell has threat below 0.05; then move the enemy and assert the choice changes. In crowded layouts a near cell with some threat can win over a clear one further away: that is the recipe working, so do not assert zero threat there. Assert the query returns no cell, rather than the agent's own, when every reachable cell is at full threat. With walls, compare straight-line and path-distance maps and assert threat does not reach the far side of a solid wall. Time stamping at the largest unit count and radius and keep it under the refresh interval, and log how often the chosen cell changes between refreshes: it should be rare. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep one float grid per faction and per kind of map: a threat map, and a proximity map if units need to know where others can get to soon. Precompute a stamp for each radius from influence = 1 - (distance / range)^n, using n = 1 for where a unit can reach and n = 4 for threat, which stays high across most of the range and drops near its edge. Each refresh, clear the maps and add each unit's stamp, scaled by its strength, into the cells within its range; visit only the square of cells that can be in range. Answer a query in a small working map around the asking agent, as large as the biggest template it uses: add, multiply or subtract maps with weights, invert with 1 - value after clamping or normalising to the 0 to 1 range, then multiply by an interest template, 1 - distance / reach, so the nearest good cell wins. Return the highest cell as a world position, or no result when every score is 0. Use path distance rather than straight-line distance wherever walls matter, refresh at an interval matched to unit speed (for example once per second) and not every frame, and add a debug overlay that draws each map.

- **Unity:** Unity ships no influence-map component, so keep the grid in a float array you own and update it on a timer or in a job, not every frame. Turn the winning cell into a reachable destination with NavMesh.SamplePosition before calling NavMeshAgent.SetDestination, so a cell on blocked ground does not give the agent an unreachable target.
- **Unreal:** The Environment Query System generates candidate points or actors and scores them with tests when a Behavior Tree asks, and does not keep a grid between queries. Use it for a single question about cover, distance or line of sight. For a map that many agents share, keep the grid in your own subsystem and read it from a custom EQS test, so the winning item is still an ordinary query result.
- **Godot:** Godot has no influence-map node. Keep the grid in a PackedFloat32Array or a texture. AStarGrid2D returns one path at a time through get_id_path and supports per-cell weight scales, so build a path-distance field with your own search when you need it for every cell.

## Traps

Leaving the stacked sum unclamped: three enemies can push a cell to 3, so one minus the threat goes negative, and a later multiplication of two negatives turns the deadliest cells into high scorers. Clamp or normalize to the 0 to 1 range before inverting. Taking the highest cell of the safe map without the interest template, which sends the agent to whichever empty cell the scan finds first, often across the level. Rebuilding every frame instead of on a refresh interval tied to how far units can move between refreshes. Using straight-line distance in a level with walls, so the agent flees from a room it is already safe from. Giving a strong unit a bigger radius instead of bigger values: a strong enemy should be more dangerous, not just wider. Letting the agent flip between two nearly equal cells on every refresh; keep a small bonus for its current target in the decision, not in the map.

## In VR

Influence maps steer non-player characters, not the player: never move the player from a map result. A short-range proximity map around the head pose can keep enemies and allies from standing inside the player's body.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Modular Tactical Influence Maps](http://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter30_Modular_Tactical_Influence_Maps.pdf) (Dave Mark, 2015). The technique with its formulas: linear and polynomial falloff, precomputed templates, combining maps by adding, multiplying and inverting, and the interest template that picks the nearest good cell.
- [Environment Query System in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/environment-query-system-in-unreal-engine) (Epic Games, UE 5). What Unreal gives you instead of a persistent map: generators produce candidate points, tests score them, and a Behavior Tree asks the question.
- [AStarGrid2D](https://docs.godotengine.org/en/stable/classes/class_astargrid2d.html) (Godot Engine contributors, Godot 4). Grid pathfinding with per-cell weight scales, useful for path distance in place of straight-line distance when walls matter.

Shipped games:

- **Dishonored 2**: Keep a grid of cells over the navmesh, spread search influence from each sighting at about the player's speed, let guards wipe the cells they can see, and give the group its own behavior tree that hands out roles. [Taking Back What's Ours: The AI of Dishonored 2](https://www.youtube.com/watch?v=VoXSJBVqdek)
