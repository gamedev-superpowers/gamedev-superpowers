# Separating axis test

Also called: SAT, minimum translation vector, convex polygon.

Find the gap between two turned shapes. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/separating-axis/

## Symptoms

- A small crate stays embedded after moving it by the length of the interval intersection
- A pair of rotated boxes passes the AABB test but has a visible gap
- my rotated boxes get pushed out in the wrong direction

## Not when

Compare distances for two circles, and clamp the center into the box for a circle and a box. For many-sided or rounded 3D shapes, use GJK. Split concave shapes into convex parts first.

## Targets and checks

Test rotated corners, touching, one shape inside the other and swapped shape order. After moving B by the depth plus a small margin, the test must report a gap. Compare the depth with a worked case: [4, 5] inside [2, 8] must exit by 3, not by 1. Run 10,000 random convex pairs against another method, such as GJK, and assert the same answer. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each edge of both polygons, take the outward normal and normalize it. Project all corners of both shapes on it to get [minA, maxA] and [minB, maxB]. Moving B along the normal takes maxA - minB to clear, and against it takes maxB - minA. If either is below 0, the shapes are apart: stop. Otherwise keep the smallest value seen and its direction. This also handles one shape inside the other. At the end, move B by that depth in that direction, or split it between both bodies. In 3D, test the face normals of both shapes and the cross products of their edges: 15 axes for two boxes. Try the axis that separated the pair last step first, because it usually still does.

- **Unity:** For colliders, call Physics.ComputePenetration: it returns the direction and distance that separate them. Write this test only for shapes without colliders, and draw the winning axis in OnDrawGizmos.
- **Unreal:** For components, use UPrimitiveComponent::ComputePenetration, which returns the direction and distance out. Write this test only for shapes without collision, and draw the axes with DrawDebugLine.
- **Godot:** Shape2D.collide_and_get_contacts compares two shapes directly, without a physics body. For your own polygons, read points from a ConvexPolygonShape2D and transform them first.

## Traps

Testing a shape with a dent, such as a doorway. Its shadows overlap those of a player who stands safely in the opening, so split it into convex parts first. Using axes that do not all have length 1 (not normalized), which compares depths in different units and pushes the crate out in the wrong direction.

## In VR

Test controller proxies outside the rendering loop.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [SAT (Separating Axis Theorem)](https://dyn4j.org/2010/01/sat/) (dyn4j). Work through polygon projections and the containment case.
- [Box2D manifold.c](https://raw.githubusercontent.com/erincatto/box2d/main/src/manifold.c) (Box2D). Inspect polygon separation tests and clipping of the incident edge.
- [Collision](https://box2d.org/documentation/md_collision.html) (Box2D). Compare shape casts, distance queries, manifolds and time of impact.
- [Physics for Game Programmers: The Separating Axis Test between Convex Polyhedra](https://www.gdcvault.com/play/1017646/Physics-for-Game-Programmers-The) (Dirk Gregorius (Valve), 2013, The Gauss maps start around minute 18, at slide 29). The test between 3D convex shapes: overlaying their Gauss maps shows which pairs of edges can give a separating axis, the step that 2D explanations never need.
