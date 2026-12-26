# Level flow

Also called: level flow, loops, dead ends, backtracking, critical path, desire lines, circulation, hub and spoke, one-way drop, shortcut, cyclic dungeon generation, lanes.

The layout decides how people move. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/level-flow/

## Symptoms

- players get lost
- too much backtracking
- the layout is just one long corridor
- nobody goes into half of the map
- walking back after the key is boring
- my generated dungeons are all branches and dead ends

## Use it when

Planning any level the player moves through, and when testers get lost, hang back, or complain about walking. Decide on paper where the loops and dead ends go, then confirm the feel in a blockout.

## Not when

Don't apply smooth-flow rules to horror, stealth or exploration that wants blind corners and dead ends. Don't add loops to a short linear set piece that depends on controlled pacing. Don't move walls to fix wandering that a clearer view or objective would fix.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Connections between rooms: loops, branches and dead ends
- One-way drops and closing doors: stop backtracking and commit the player
- Task order against space: the same space plays differently with keys moved
- Visibility of the next exit: lost players often have a sight problem, not a layout one
- What waits at a dead end: makes it a reward or a waste
- Distances and move speed: decide whether a return trip is a chore
- Verticality: adds routes and views, and can confuse when added for its own sake

## Shipping bar

What a shipped version does that a first working version leaves out: Halo 3 testers' positions were sampled every five seconds and drawn on the map; where the dots scattered, Bungie changed the terrain with one-way ledge drops to stop backtracking, and tested again until the dots clustered along the route.

Signs of the first-try version, to look for in a render or a run:
- Position dots spread evenly over a level meant to be crossed
- Testers reverse direction and re-enter rooms with nothing left in them
- The layout has only been judged on a floor plan

From [Halo 3: How Microsoft Labs Invented a New Science of Play](https://www.wired.com/2007/08/ff-halo-2/).

## Targets and checks

Position samples from testers who have not seen the level: they bunch along the intended route, no large area is empty and revisits are the ones you planned. Time the longest forced return and compare it with what you would accept doing twice.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write the level as a graph: rooms and connections, with one-way, locked and optional edges marked, and keep the order of tasks (keys, switches, goals) separate from the space. Give every dead end a purpose or remove it, add a short way back after a task that sends the player deep, and keep the next exit visible without a turn back. Then log positions in a blockout playtest and change the geometry where players wander, revisit or never go.

- **Unity:** NavMesh.CalculatePath to measure route lengths between tasks; Debug.DrawLine to draw logged positions.
- **Unreal:** Get Path Length to measure routes on the navmesh; Draw Debug Line to draw logged positions.
- **Godot:** NavigationServer3D.map_get_path to measure routes; ImmediateMesh to draw logged positions.

## Traps

Judging flow from the floor plan without walking it. Dead ends that cost a long walk and give nothing. A route you can only see by turning round. Loops so many that every corner looks the same. Gating backtracking with a drop before the player has had what is behind it.

## Variants

Layouts repeat a few shapes. Each sets how much the player chooses and how much you can predict.

- **Corridor** (story beats and controlled pacing): One way through a sequence of spaces. Cost: little choice. Good: strong control of pacing and what the player sees. Watch out: can feel like being led along.
- **Loop back** (linear levels that should feel like places): A linear route that ends near where it began, often through a shortcut that opens late. Cost: both ends have to be built to meet. Good: feels like a place, not a tube. Watch out: a too convenient shortcut looks contrived.
- **Hub and spoke** (several areas with one theme): A central area with branches that each return to it. Cost: the hub has to change as the game goes on. Good: gives the branches one identity and a place to rest. Watch out: plain backtracking if the hub stays the same.
- **Ring around cover** (small combat spaces): A small space circling something solid. Cost: very little space. Good: keeps a fight moving. Watch out: can become running in circles.
- **Arena** (set fights and points of interest): An open area with several routes across it and cover in the middle. Cost: often needs gates to hold the player in or out. Good: room for many tactics. Watch out: players hang back at the entrance.
- **Lanes** (multiplayer maps): A few main routes, mostly one to three, that link now and then. Cost: has to be balanced as a whole. Good: players can predict where others are and go around them. Watch out: too many lanes read as a maze.

## In VR

Artificial turning and long walks cost comfort: favor routes with few forced reversals, shorter return trips, and landmarks that keep the player oriented after a teleport.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Level Design Book: Flow](https://book.leveldesignbook.com/process/layout/flow) (The Level Design Book). What flow is made of, desire lines against forced paths, and why awkward can be right.
- [The Level Design Book: Circulation](https://book.leveldesignbook.com/process/layout/flow/circulation) (The Level Design Book). How areas link: lanes, rotation and a hub that sends players back on purpose.
- [The Level Design Book: Typology](https://book.leveldesignbook.com/process/layout/typology) (The Level Design Book). Named layout shapes and what each does to movement.
- [Halo 3: How Microsoft Labs Invented a New Science of Play](https://www.wired.com/2007/08/ff-halo-2/) (Clive Thompson, 2007). How position dots and heatmaps from playtests led Bungie to change terrain.
- [Deathmatch Map Design: The Architecture of Flow](https://www.gamedeveloper.com/design/deathmatch-map-design-the-architecture-of-flow) (James Holloway, 2013). Designers from 343, Certain Affinity and Respawn on routes that read at a run.
- [Adventures in Level Design: Generating Missions and Spaces for Action Adventure Games](https://www.pcgworkshop.com/archive/dormans2010adventures.pdf) (Joris Dormans, 2010). Separates the order of tasks from the shape of the space, with a Zelda dungeon studied both ways.
- [Unexplored's Secret: 'Cyclic Dungeon Generation'](https://www.gamedeveloper.com/design/unexplored-s-secret-cyclic-dungeon-generation-) (Tommy Thompson, 2021). A shipped generator that builds levels from loops instead of branches.

Shipped games:

- **Untitled Goose Game**: Start each level from a real place that fits its gameplay needs, check the level against it while building, and change or swap the place when play demands it. [Google Maps, Not Greyboxes: Digital Location Scouting for 'Untitled Goose Game'](https://www.youtube.com/watch?v=tA-64QuWgLk)
- **Manifold Garden**: Give each outdoor space a layout recognizable at a glance, so its repeated copies act as a map, shape architecture so it shows how it is used, and put windows where hallways turn. [Manifold Garden: Level Design in Impossible Geometry](https://www.youtube.com/watch?v=ed2zmmcEryw)
