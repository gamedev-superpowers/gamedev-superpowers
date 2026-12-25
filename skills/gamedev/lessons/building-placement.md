# Building placement

Also called: building placement, placement ghost, build preview, footprint, grid snapping, socket snapping, valid placement, base building, city builder, rotate building, demolish, blueprint.

Show what will happen before the click, and take it back after. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/building-placement/

## Symptoms

- the placement preview turns red and the player cannot tell why
- buildings overlap after placing quickly
- the ghost blocks its own placement
- a building is placed when the player closes the menu
- the rotated footprint does not match the model
- loading a save puts buildings in different places or loses them

## Use it when

Builders, colony and factory games, tower defense, decoration modes and level editors. A fixed set of build slots is enough when position barely matters, and it avoids the whole problem.

## Not when

Do not use physics overlaps when every building sits on a grid: an occupancy array is exact and cheap. Do not add free rotation and free position unless players want to decorate, because they make connecting things harder. Do not let undo refund more than was paid, or return a building that has since produced goods, without deciding what happens to them.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- grid size and sockets: how precise and how free
- ghost style: how well the result can be judged
- error message: whether the player can fix it
- drag to repeat and copy: how tiring large builds are
- refund and undo window: how careful players must be

## Targets and checks

For every building and rotation, assert the footprint cells match the rendered bounds in a debug overlay. Place 10,000 random buildings through the confirm path and assert no cell has two owners. Build, undo and redo each type and compare a hash of money, occupancy and settings. Save, load and compare the same hash. Click confirm on the same frame a unit enters the footprint and check the result is one consistent state. View the valid and invalid ghost with color removed. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define each building as data: id, footprint cells relative to an anchor, allowed rotations, cost and rules. Keep an occupancy map from cell to building id as the truth; scene objects mirror it. While placing, move a ghost that has no colliders or gameplay components, snap its anchor to the grid (or to sockets for free building), and run one check function that returns the failing cells with a reason. Show validity with a shape or icon as well as color. On confirm, run the same check again, pay, record and spawn. Support rotate, cancel and drag-to-repeat. Make build and demolish reversible commands that restore money, occupancy and settings. Save only id, anchor, rotation and per-building state, and rebuild the map and scene on load.

- **Unity:** Grid.WorldToCell for snapping; Physics.OverlapBox or CheckBox with a layer mask for free placement (set queryTriggerInteraction, and keep the ghost on a layer outside the mask). A ghost prefab with renderers only.
- **Unreal:** Trace from the cursor to the ground, snap the hit, and test with UWorld::OverlapBlockingTestByChannel; a ghost actor with collision disabled and a translucent or post-process material.
- **Godot:** TileMapLayer.local_to_map for snapping; PhysicsDirectSpaceState3D.intersect_shape or an Area node for free placement; UndoRedo for history.

## Traps

Testing validity with the art mesh, so decorations block doors. Trusting the check from the last frame at the moment of the click. Red and green with no other cue. Placing on the frame the menu button was released. Saving scene objects in place of type, cell and rotation, then breaking old saves when a model changes. Undo that returns the building but not the money.

## In VR

Offer a fixed rotation step on the stick and confirm with the trigger after a short hold, since a ray held still at a distance drifts by several degrees. Place at table scale when the world is large.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Devlog Update 211](https://texelraptor.com/blog/devlog-update-211) (Texel Raptor, 2018). A park builder replacing its see-through preview and its hidden snapping toggle, with the reasons and the cost.
- [Friday Facts #412: Undo/Redo improvements](https://factorio.com/blog/post/fff-412) (Wube Software, 2024). What undo missed, and the previews and confirmations added so players know what they are about to reverse.
- [Friday Facts #362: Ghost building](https://factorio.com/blog/post/fff-362) (Wube Software, 2020). Why planned buildings need the same replace, connect and drag behavior as real ones.
- [Friday Facts #380: Remote view](https://factorio.com/blog/post/fff-380) (Wube Software, 2023). Rotating and configuring a ghost before anything is built.
- [Physics.OverlapBox](https://docs.unity3d.com/ScriptReference/Physics.OverlapBox.html) (Unity, 2026). The overlap query for placement off a grid, with its layer and trigger arguments.
- [PhysicsDirectSpaceState3D](https://docs.godotengine.org/en/stable/classes/class_physicsdirectspacestate3d.html) (Godot, 2026). Testing a shape against the world before anything is spawned.
