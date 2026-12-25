# Closest point

Also called: closest point on line segment, point to line distance, projection, capsule collision, distance to box, squared distance, snapping, sticky aim, aim magnetism, nearest point.

Find the nearest spot, and hitting, snapping and aim help follow. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/closest-point/

## Symptoms

- bullets pass through the ends of my capsule hitbox
- enemies far past the end of the laser still take damage
- explosion right next to a big boss does little damage
- aim assist ignores large enemies unless I point at their middle
- snapping flickers between two edges
- closest point returns my own position
- distance checks are slow with hundreds of objects
- NaN when both ends of a line are the same
- rotated box gives the wrong nearest point

## Use it when

Hits against capsules and rounded shapes, splash damage, snapping a cursor or a building piece to an edge, playing a river's sound from the bank nearest the listener, aim help, how far a character has strayed from a path. A raycast answers a different question: what a line hits first. For two complex meshes, ask the physics engine.

## Not when

Do not hand-write mesh or rotated-shape queries the physics engine already answers. For the first thing along a line use a raycast or a shape cast.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Clamp on the share: whether the line ends.
- Which point is measured: center, pivot or nearest surface.
- Shape used: box, capsule or mesh can move the answer by a body width.
- Inside case: getting the point itself back reads as distance zero.
- Rotation: a rotated box must be clamped in its own space.
- Search radius: how far snapping and aim help reach.
- Margin before switching: how steady the chosen target or edge stays.
- Candidate count: narrow with a spatial query before the exact test.
- Units of comparison: squared with squared, plain with plain.
- Movement between frames: a fast object needs a segment test, not a point test.

## Targets and checks

With a segment from (0,0) to (10,0), assert the results for (7,4), (-3,4) and (13,4). Test a segment of zero length. Test a point inside each shape and decide what the code should return. In a debug view draw the nearest point and a line to it, and drag the query around every end and corner: the line must move without jumps. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write one function for the closest point on a segment: take the dot product of the point's offset with the segment, divide by the segment's squared length, clamp to 0..1, and return the start when the segment has no length. Build on it: for a capsule compare the squared distance to the segment with the squared sum of radii; for a box clamp each axis, in the box's own space when it is rotated; for a circle or sphere scale the arrow from the center to the radius. Prefer the engine's query for colliders and triangles. For aim help or snapping, score candidates by the distance from the cursor or aim ray to their nearest point, limit the range, and keep the current choice until another beats it by a clear margin.

- **Unity:** Collider.ClosestPoint and Physics.ClosestPoint for box, sphere, capsule and convex mesh colliders; a point inside the collider comes back unchanged, and so does any point when the collider is disabled. Bounds.ClosestPoint for an axis-aligned box.
- **Unreal:** FMath::ClosestPointOnSegment, ClosestPointOnSegment2D and ClosestPointOnTriangleToPoint. Get Closest Point on Collision on a component, which needs simple collision.
- **Godot:** Geometry2D and Geometry3D get_closest_point_to_segment, the _uncapped variant for an endless line, and get_closest_points_between_segments.

## Traps

Forgetting to clamp, so the line goes on past both ends. Dividing by zero when both ends are the same point. Judging a big enemy by its center. Comparing a squared distance with a plain radius. Clamping a rotated box along the world axes. Expecting an engine call to give a surface point when you start inside the shape: some give your own point back.

## In VR

Choose what a hand can grab by the nearest point on each object, not its pivot, or a long object cannot be picked up by its tip.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Point, Line, Plane](https://paulbourke.net/geometry/pointlineplane/) (Paul Bourke, 1988, Minimum Distance between a Point and a Line). The line case worked out on one short page, with code in many languages.
- [g_combat.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_combat.c) (id Software, 2005, G_RadiusDamage). A shipped splash damage routine that measures to the edge of a player's box and fades with distance.
- [Box2D distance.c](https://raw.githubusercontent.com/erincatto/box2d/main/src/distance.c) (Box2D, b2ComputeSegmentDistance). The next step up, nearest points between two segments, with every zero-length case handled.
- [Computing Distance](https://box2d.org/files/ErinCatto_GJK_GDC2010.pdf) (Erin Catto, 2010, Slides 11 to 41). Pictures of when a corner, an edge or the inside is nearest, first for a line and then for a triangle.
- [Physics.ClosestPoint](https://docs.unity3d.com/ScriptReference/Physics.ClosestPoint.html) (Unity Technologies, 2026). Which colliders the engine can answer for, and what happens from inside one.
- [Geometry3D](https://docs.godotengine.org/en/stable/classes/class_geometry3d.html) (Godot contributors, 2026, get_closest_point_to_segment). Ready-made segment queries, with and without the clamp.
- [How to create a 'fair' auto-aiming system in a robot shooter](https://gamedeveloper.com/design/how-to-create-a-fair-auto-aiming-system-in-a-robot-shooter-) (Kirill Sharikov, 2024). How War Robots scores targets and keeps the aim from jumping to a new one.
