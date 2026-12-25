# Collision layers and triggers

Also called: collision matrix, layer mask, collision mask, collision filtering, category bits, sensor, trigger volume, overlap event, ignore owner, OnTriggerEnter not called, friendly fire.

Decide who can touch whom, and who only wants to be told. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/collision-layers-and-triggers/

## Symptoms

- my bullets hit the player who fired them
- the coin gets collected twice
- OnTriggerEnter is never called
- the door stays open after the enemy on the plate dies
- enemies collect my pickups
- enemies push each other around when they should pass through
- the trigger fires again and again
- the object passes through the trigger without an event

## Use it when

Set up the layer table as soon as a game has more than a player and a floor, because moving things between layers later means testing everything again. A game with three objects can just check what it touched in code.

## Not when

Don't add a layer for every single object type: group by what they do, since engines have a limited number. Don't use triggers for hits by very fast things; sweep or raycast instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Layer table: which pairs can notice each other at all
- Trigger or solid: whether contact blocks or only reports
- Owner rule: whether shots can hit their shooter
- Shapes per object: how many events one touch produces
- Spent flag or set of ids: double pickups and repeated damage
- Removal while inside: missing exit events
- Which side has a physics body: whether events fire at all
- Event timing: the delay between moving and knowing
- Speed against trigger size: events that never happen
- Cooldown: how soon a zone may fire again

## Shipping bar

What a shipped version does that a first working version leaves out: Quake III drops duplicates from the list of things the player's movement touched, so each one is told once, even if the move hit it several times.

Signs of the first-try version, to look for in a render or a run:
- One touch plays the sound twice
- A door stays open after the thing holding it is gone
- A shot damages its own shooter at point blank

From [g_active.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_active.c).

## Targets and checks

Print the table and test each pair once in an empty scene, including pairs that should ignore each other. Fire a shot point blank and while running forward. Touch a pickup with every shape of the character in the same step and assert one award. Destroy and disable objects while inside a zone and assert the zone is empty after. Cross the thinnest trigger at top speed and assert the event. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write the game's collision table before the scripts: name a layer for each role (world, player, enemy, player shot, enemy shot, pickup, sensor) and mark each pair as blocking, overlap only or ignored, ignoring by default. Make pickups, checkpoints and damage zones triggers. Give every projectile an owner and skip the owner in its hit test. Handle each contact once: mark a pickup or shot as spent on first touch and destroy it after the step. For zones that care who is inside, keep a set of ids, add on enter, remove on exit, and also remove anything destroyed or disabled.

- **Unity:** Layers plus the Layer Collision Matrix; Is Trigger with OnTriggerEnter, which needs a Rigidbody on one side; Physics.IgnoreCollision for a shot and its owner. Destroying or deactivating a collider inside a trigger sends no OnTriggerExit.
- **Unreal:** Object types with Block, Overlap or Ignore per channel, where both bodies' settings decide the result; turn on Generate Overlap Events. IgnoreActorWhenMoving skips the owner.
- **Godot:** collision_layer and collision_mask, Area2D or Area3D with body_entered and body_exited, add_collision_exception_with for the owner when the shot is a physics body; a shot made as an Area compares the owner in its signal. The overlap lists update once per physics step.

## Traps

Leaving everything on one layer and sorting it out with if statements in every script. Expecting a trigger event when neither side has a physics body. Counting enters and exits with a number, which one missing exit leaves wrong for good. Asking who overlaps right after moving something, before the physics step has run. Sending a fast shot at a thin trigger and trusting the event.

## In VR

Put hands and held objects on their own layers that ignore the player's body capsule, or picking something up can shove the player across the room.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Physics introduction](https://docs.godotengine.org/en/stable/tutorials/physics/physics_introduction.html) (Godot Engine, Collision layers and masks). Layers and masks worked through with walls, a player, enemies and coins.
- [Box2D documentation: Simulation](https://box2d.org/documentation/md_simulation.html) (Erin Catto, 2024, Filtering and Sensors). Category bits, mask bits and groups, plus what a sensor reports and when.
- [Collider types and their interaction](https://docs.unity3d.com/Manual/collider-types-interaction.html) (Unity). A table of which pairs of colliders send which messages.
- [MonoBehaviour.OnTriggerExit](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/MonoBehaviour.OnTriggerExit.html) (Unity). The case in which the exit message never arrives.
- [Collision Response Reference](https://dev.epicgames.com/documentation/en-us/unreal-engine/collision-response-reference-in-unreal-engine) (Epic Games). Ignore, overlap and block, and how two objects' settings combine.
- [Introduction to compound colliders](https://docs.unity3d.com/Manual/compound-colliders-introduction.html) (Unity, How a compound collider works). Why a character made of several shapes reports one touch several times.
- [DOOM p_map.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/p_map.c) (id Software, 1993, PIT_CheckThing). How a missile finds out that it should not hit its own shooter.
- [Quake III Arena sv_world.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/server/sv_world.c) (id Software, 1999). Owner filtering inside the trace itself, in a few lines.
- [g_active.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_active.c) (id Software, 2005). Touch handling that tells each object once, and the sweep through nearby triggers.
