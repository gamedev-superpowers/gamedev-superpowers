# Transform hierarchies

Also called: parent child transform, scene graph, local to world, reparenting, socket, attach point, world position, local space, shear, non-uniform scale, dirty flag.

Move the arm and the hand, the sword and the spark on its tip come along. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/transform-hierarchies/

## Symptoms

- object jumps when I parent it to the player's hand
- dropped weapon teleports or flies off
- child object gets skewed or stretched when rotating
- picked up item changes size
- sword lags one frame behind the hand
- player slides off the moving platform
- health bar rotates and flips with the enemy
- deep hierarchy of objects makes the frame slow
- collider does not match the mesh on a scaled child

## Use it when

Use a hierarchy when one thing should ride on another: a hand on an arm, a hat on a head, a turret on a tank, a passenger on a moving platform, a marker above a car. Do not parent things that only need to stay near each other, such as a follow camera that should lag, or a bullet after it leaves the gun. Do not use folders of moving transforms just to keep the editor tidy. For a physics link that can swing or break, use a joint.

## Not when

Do not parent for loose following, for physics that should react, or only to organize the scene. Do not parent a physics body to a moving object without checking how your engine treats it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Keep world or keep local on reparent: decides whether the object jumps.
- Parent scale: uneven scale skews rotated children.
- Pivot of the child: the point that lands on the socket and turns.
- Update order: reading a child before its parent moved gives last frame's place.
- Depth and width of the tree: how much recalculation one move causes.
- Dirty marking: whether unchanged branches are skipped.
- Inherit flags: position, rotation or scale can be taken from the world instead.
- Lifetime: destroying a parent usually takes the children with it.
- Distance from the origin: large coordinates add jitter down the chain.
- Physics: a simulated body and a parent transform can fight.

## Targets and checks

Attach and detach an object with a rotated, offset parent and assert that world position and rotation are unchanged to within rounding. Repeat with a scaled parent. Move the root and check that every descendant follows in the same frame. Destroy a parent holding an item and confirm the item survives. Profile transform updates with many moving objects before and after flattening. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store local position, rotation and scale per node and derive world transforms from parents, or use the engine's hierarchy. When attaching, detaching or reparenting, keep the world pose unless the object should snap to a socket, and then zero the local offset. Name the attach points as sockets or bones instead of hard-coding offsets. Keep parents at uniform scale: put any stretch on a leaf that holds only the visual. Detach children that must outlive their parent before destroying it. In your own system, mark moved subtrees dirty and recompute once, parents before children, after gameplay and animation have written their local values.

- **Unity:** Transform.SetParent(parent, worldPositionStays): true, the default, keeps the world pose and false keeps the local numbers. lossyScale only approximates world scale under a skewed chain. Transform changes are passed to children, so keep moving hierarchies shallow.
- **Unreal:** AttachToComponent takes a socket name and separate location, rotation and scale rules. Skeletal mesh sockets give offsets on bones. Components have absolute location, rotation and scale flags that ignore the parent for that part.
- **Godot:** Node.reparent(new_parent) keeps the global transform by default. Node3D.top_level makes a node ignore its parent's transform. BoneAttachment3D hangs nodes on a skeleton bone, and RemoteTransform3D drives another node without parenting it.

## Traps

Assigning a new parent without converting, so the object teleports. Scaling a character or platform unevenly and parenting rotating things to it. Scaling the visual and the attachment points together: put the scale on a child that holds only the mesh. Destroying a parent and losing the children that should have survived. Reading a child's world position before the parent has moved this frame. Recalculating the whole tree when one leaf moved. Parenting every spawned enemy under its spawner.

## In VR

A tracked head or hand is written by the runtime in the space of the play area. Move the player by moving a parent of those nodes, never by writing over the tracked transforms, and keep that parent at scale 1 unless you mean to make the player a giant or a mouse.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dirty Flag](https://gameprogrammingpatterns.com/dirty-flag.html) (Robert Nystrom, 2014). A pirate ship, a crow's nest and a parrot show how world transforms chain and how to skip wasted work.
- [Quake III Arena: cg_ents.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/cgame/cg_ents.c) (id Software, 2005, CG_PositionRotatedEntityOnTag). A shipped game's attach function, short enough to read in a minute.
- [Quake III Arena: cg_players.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/cgame/cg_players.c) (id Software, 2005, CG_Player). Shows legs, torso and head being hung on one another.
- [Transform.SetParent](https://docs.unity3d.com/ScriptReference/Transform.SetParent.html) (Unity Technologies, 2026). Pictures of what keeping the world position, or not, does to an object.
- [Unity Manual: Transform](https://docs.unity3d.com/Manual/class-Transform.html) (Unity Technologies, 2026, Non-uniform scaling). What breaks when a parent is stretched unevenly.
- [Spotlight Team best practices: Optimizing the hierarchy](https://unity.com/blog/engine-platform/best-practices-from-the-spotlight-team-optimizing-the-hierarchy) (William Armstrong, 2017). A measured gain from flattening the characters in Shadow Tactics.
- [glTF 2.0 Specification: Skins](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) (Khronos Group, 2021, Transformations). A file format's rule that node matrices may not skew or shear.
