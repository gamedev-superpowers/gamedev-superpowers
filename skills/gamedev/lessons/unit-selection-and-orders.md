# Unit selection and orders

Also called: unit selection, box selection, drag select, marquee, control groups, hotkey groups, order queue, shift queue, waypoints, rally point, formation movement, real-time strategy, rts controls.

Let one player command forty units without fighting them. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/unit-selection-and-orders/

## Symptoms

- a drag box selects buildings or workers along with soldiers
- units jostle forever at the destination
- some units never arrive and stand at a bridge or doorway
- shift-queued orders are replaced or forgotten
- dead units stay in control groups
- the game hitches when a large group gets a move order

## Use it when

Strategy, tactics with real-time movement, colony games where you direct several workers, and party games where a squad follows one command. If the player only ever controls one or two characters, a click to select and a click to move is enough.

## Not when

Do not build formations for a game that fights with a handful of units. Do not give every unit a full path on the same frame. Do not cap selection size without meaning to make players manage attention. Do not let automatic behavior override a direct order: a player who says move expects the unit to move even past an enemy.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- selection cap: how much attention an army demands
- priority classes: what a sloppy box picks up
- acknowledgement on click: how responsive orders feel
- slot spacing and shape: whether units arrive or jostle
- group speed: whether fast units outrun slow ones
- path budget per frame: hitch or delayed start

## Shipping bar

What a shipped version does that a first working version leaves out: An order shows a marker and plays a sound before anyone moves, selection has a priority by class, queued orders skip dead targets, and control groups survive losses and saves.

Signs of the first-try version, to look for in a render or a run:
- units pushing at one shared point
- a box that grabs workers into the army

Measured cost: In Age of Empires playtests, about 250 ms from command to execution went unnoticed and 250 to 500 ms was very playable (multiplayer lockstep, 1990s hardware).

From [1500 Archers on a 28.8: Network Programming in Age of Empires and Beyond](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond).

## Targets and checks

Automate drags: up, down, left and right from the start point, a one pixel jitter, a box over mixed classes and over units behind the camera. Queue three orders, kill the second target and assert the third still runs. Send 40 units through a gap one unit wide and count how many arrive and how long it takes. Measure the frame time on the frame of a large order. Kill units in a group and recall it. Save and load mid-order. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Separate selection, orders and movement. Selection is a list of unit ids held by the player: a click picks the top unit under the pointer, a drag past a few pixels picks units whose screen bounds meet the rectangle, filtered by owner and then by a priority class, with modifiers to add and remove and a double click for all of a type on screen. Control groups store ids, drop the dead on read, and are saved. An order is data (kind, target id or point, queued flag); issuing replaces the unit's queue unless the queue modifier is held, and each tick drops orders that have become invalid. For a group move, compute one destination slot per unit on walkable ground, assign slots to limit crossing paths, path once for the group where possible and spread path requests over frames. Acknowledge the click at once with a marker and a sound, before units start moving.

- **Unity:** Camera.WorldToScreenPoint on each unit's bounds (reject z < 0) against the drag rectangle; NavMeshAgent for movement, with your own slot positions, since agents given one destination crowd it.
- **Unreal:** AHUD::GetActorsInSelectionRectangle with a class filter and its option to require full enclosure; AIController move requests to per-unit slots, with Detour Crowd for avoidance.
- **Godot:** Camera3D.unproject_position, skipping points where is_position_behind is true; NavigationAgent2D or 3D with avoidance, and your own slot list.

## Traps

Testing only the center point of a unit against the box. Selecting enemies and buildings together with your army. Keeping dead units in a control group. Giving every unit the same destination, so they shove each other forever. Re-pathing the whole army on the same frame. Making the click wait for the pathfinder before anything acknowledges it.

## In VR

Select with a ray-drawn circle or lasso on a tabletop map in place of a screen rectangle. Put control groups on physical tokens or a wrist menu, since there is no row of number keys.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Making of Warcraft, Part 1](https://www.codeofhonor.com/blog/the-making-of-warcraft-part-1) (Patrick Wyatt, 2012). The programmer of Warcraft's drag box on building it, and why the number of units that could be selected was then capped.
- [Coordinated Unit Movement](https://www.gamedeveloper.com/programming/coordinated-unit-movement) (Dave Pottinger, 1999). Collision between moving units, the base under any group order.
- [Implementing Coordinated Movement](https://www.gamedeveloper.com/programming/implementing-coordinated-movement) (Dave Pottinger, 1999). Groups against formations, group speed, and shrinking or breaking a formation to get through.
- [1500 Archers on a 28.8: Network Programming in Age of Empires and Beyond](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond) (Paul Bettner and Mark Terrano, 2001). Orders as commands, and how much delay between a click and its effect players accepted in playtests.
- [OpenRA ControlGroups.cs](https://raw.githubusercontent.com/OpenRA/OpenRA/bleed/OpenRA.Mods.Common/Traits/World/ControlGroups.cs) (OpenRA developers, 2026). Creating, adding to and recalling groups, removing dead units and saving, in an open RTS engine.
- [OpenRA WorldInteractionControllerWidget.cs](https://raw.githubusercontent.com/OpenRA/OpenRA/bleed/OpenRA.Mods.Common/Widgets/WorldInteractionControllerWidget.cs) (OpenRA developers, 2026). Drag dead zone, click against box, double click for all of a class on screen, and selecting against ordering.
- [AHUD::GetActorsInSelectionRectangle](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/AHUD/GetActorsInSelectionRectangle) (Epic Games, 2026). A built-in rectangle query, and the choice between touching and fully enclosed.
