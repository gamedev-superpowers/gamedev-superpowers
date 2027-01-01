# GJK and EPA

Also called: Gilbert Johnson Keerthi, expanding polytope algorithm, Minkowski difference.

One collision test for every shape without dents. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gjk-epa/

## Symptoms

- GJK finds contact across the open notch of a U-shaped collider
- A convex overlap test reports a hit but gives no push-out vector
- my GJK loops forever or flickers when shapes just touch

## Not when

For boxes and simple polygons, the separating axis test is shorter and easier to debug. For spheres and capsules, compare distances. Split concave meshes into convex parts first, because this test only sees their hull.

## Targets and checks

Run 10,000 random pairs of convex polygons against a separating axis test: the answers must match, and the depths must agree to 0.0001. Move B by the depth plus a small margin and assert a gap. Include identical shapes, shapes that only touch, one inside the other, and flat triangles. No case may reach the iteration cap. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

support(d) = the corner of A farthest along d minus the corner of B farthest along -d. GJK in 2D: start with one support point and search from it towards the origin. Add support(d); if it does not pass the origin along d, the shapes are apart. With two points, set d perpendicular to the edge, towards the origin. With three points a (newest), b and c, look at the outward perpendiculars of ab and ac: if the origin lies beyond one, drop the point opposite that edge and search that way, otherwise the origin is inside and the shapes overlap. EPA: wind the triangle counterclockwise, find the edge closest to the origin with its outward unit normal n and distance d, and get support(n). If it is no farther than d + 0.000001, the depth is d and moving B by n * d separates the shapes. Otherwise insert the point into that edge and repeat. Cap GJK at 32 and EPA at 64 rounds, and report when a cap is reached.

- **Unity:** For colliders, Physics.ComputePenetration gives the direction and depth, and one of the two must be convex. Write GJK only for shapes without colliders or for a deterministic simulation.
- **Unreal:** For components, use UPrimitiveComponent::ComputePenetration. Chaos already runs GJK and EPA inside, so write your own only for shapes without collision.
- **Godot:** Shape2D.collide_and_get_contacts, or collide_shape on the space state, cover engine shapes. For your own arrays of points, transform both to the same space first and plot the difference hull in _draw while you debug.

## Traps

Running the search without a limit. The same support point can come back again and again, and the triangle can become almost flat. Use a small tolerance, a maximum number of rounds and a clear rule for shapes that only just touch.

## In VR

Keep margins distinct from the visible controller mesh.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Implementing GJK - 2006](https://www.youtube.com/watch?v=Qupqu1xe7Io) (Casey Muratori, 2016). A blackboard talk that builds the algorithm from nothing: why the origin matters, and which case is left at each step.
- [A Fast and Robust GJK Implementation for Collision Detection of Convex Objects](https://doi.org/10.1080/10867651.1999.10487502) (Gino van den Bergen). Study support queries and robust termination in the distance algorithm.
- [Bullet btGjkEpa2.cpp](https://github.com/bulletphysics/bullet3/blob/master/src/BulletCollision/NarrowPhaseCollision/btGjkEpa2.cpp) (Bullet Physics). Compare the GJK search with the expanding polytope used for penetration.
- [Computing Distance](https://box2d.org/files/ErinCatto_GJK_GDC2010.pdf) (Erin Catto, 2010). Follow the closest point on each simplex in a GJK distance query.
