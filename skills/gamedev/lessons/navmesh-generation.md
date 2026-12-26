# Navigation mesh generation

Also called: navmesh, navigation mesh, Recast, Detour, funnel algorithm, string pulling, NavMeshSurface, RecastNavMesh, off-mesh link, agent radius.

Turn level geometry into convex walkable polygons, then path and string-pull through them. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/navmesh-generation/

## Symptoms

- agents walk in zigzags
- large enemies get stuck in doorways
- ai walks into walls or clips corners
- navmesh does not go through a door
- pathfinding is slow on a big map
- rebuilding the navmesh causes a hitch

## Use it when

Use a navmesh for any 3D game with walking agents and for 2D games with irregular, non-tile spaces. Use a grid when the world already is a grid (tactics, RTS on tiles) or changes every frame everywhere. Use a flow field when hundreds of agents share one goal. Add off-mesh links for jumps, ladders and doors, and a separate mesh per agent size class (human, large creature, vehicle).

## Not when

Do not build a navmesh for a tile-based game where the grid is the world; A* on the grid is simpler. Do not use per-agent pathfinding for hundreds of agents to one goal; use a flow field.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Agent radius and one mesh per size class: who fits through a door.
- Cell size: narrow doors close and thin walls leak when it is too coarse. Test a door at a third of the radius first.
- Step height and slope: why a mesh stops at a stair, a curb or a door sill.
- Source geometry: a prop, an invisible collider or a door panel baked into the mesh blocks a doorway more often than a bad setting does. Look at the mesh drawn over the level.
- String pulling and corner following: zigzags and clipped corners.
- Local avoidance and animation: an agent with a good path still cuts corners if it turns too slowly or is pushed by others.

## Targets and checks

Show the navmesh and check every doorway the player can pass has a polygon for each agent size. Log path query times (target: well under 1 ms) and count path corners. Write automated tests that path between pairs of points that must be connected. Measure tile rebuild time when a door opens. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use the engine's navmesh (Recast-based) rather than writing one. Configure: cell size = agent radius / 2 to / 3, cell height = cell size / 2, agent radius, height, max climb, max slope. Build per-tile (tile size 32-128 cells) so dynamic changes rebuild only affected tiles. Query: A* over polygons then funnel/string-pull through portals; path following steers toward the next corner and replans when off-mesh. Separate navmeshes or agent types per radius class. Debug view: polygons, the polygon corridor, portals and the string-pulled path with corner count.

- **Unity:** AI Navigation package: NavMeshSurface (bake per surface, agent type with radius, height, step height and max slope; the voxel size defaults to a third of the agent radius), NavMeshObstacle with carving for dynamic changes, NavMeshLink for jumps. NavMesh.CalculatePath returns the string-pulled corners.
- **Unreal:** RecastNavMesh actor settings (Agent Radius, Agent Max Slope, and Nav Mesh Resolution Params, which holds Cell Size, Cell Height and Agent Max Step Height for low, default and high resolution) with Runtime Generation set to Dynamic for tile rebuilds, or Dynamic Modifiers Only when only doors and areas change; NavLinkProxy for jumps; supported agent types in Project Settings > Navigation System. Press P in the editor to see the mesh.
- **Godot:** NavigationRegion3D bakes a NavigationMesh (cell_size, agent_radius, agent_max_slope); NavigationAgent3D follows paths; NavigationLink3D for jumps; NavigationServer3D can bake at runtime on a thread.

## Traps

Building with a cell size larger than the agent radius, so doorways close or the mesh leaks through thin walls. One navmesh for all agent sizes, so big creatures plan through gaps they cannot fit. Walking polygon centers instead of string pulling, so agents zigzag. Rebuilding the whole mesh when one door opens; use tiles and obstacles (carving). Forgetting off-mesh links, so agents cannot use ladders or jumps that the player uses all the time.

## In VR

In VR, AI companions that walk next to the player need smooth, natural paths; use string pulling plus path smoothing and keep the agent radius slightly larger so they do not brush past the player's body.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Recast & Detour](https://github.com/recastnavigation/recastnavigation) (Mikko Mononen and contributors, 2009). The open-source navmesh builder and path query library used directly or as the base in Unity, Unreal and Godot. The build steps in the README map to every engine's settings.
- [Simple Stupid Funnel Algorithm](http://digestingduck.blogspot.com/2010/03/simple-stupid-funnel-algorithm.html) (Mikko Mononen, 2010). The short string-pulling algorithm used by Detour, with pictures of the funnel tightening and code.
- [Fixing Pathfinding Once and For All](http://www.ai-blog.net/archives/000152.html) (Paul Tozour, 2008). Why waypoint graphs give bad paths and a navmesh does not, worked through on towns from World of Warcraft.
- [A Comparative Study of Navigation Meshes](https://webspace.science.uu.nl/~gerae101/pdf/comparative_study_of_navigation_meshes.pdf) (Wouter van Toll, Roy Triesscheijn, Marcelo Kallmann, Ramon Oliva, Nuria Pelechano, Julien Pettré, Roland Geraerts, 2016). Measures Recast against other navmesh builders on coverage, connectivity, size and build time. Voxel methods, Recast among them, sometimes missed areas or connected what should stay apart: what to check on a generated mesh.

Shipped games:

- **Death Stranding**: Keep rough ground walkable but costly, with a separate one-time cost to enter it, repath only when a check says the path has broken, string-pull it every frame and fall back to a hand-placed road graph for long detours. ['Death Stranding': An AI Postmortem](https://www.youtube.com/watch?v=yqZE5O8VPAU)
