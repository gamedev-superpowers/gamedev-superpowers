# Projectiles and ballistics

Also called: hitscan, projectile, ballistics, bullet drop, leading a target, intercept, predictive aiming, tunneling, muzzle velocity, tracer, lag compensation, projectile prediction, bullet pooling.

Decide what travels, then make it arrive where it should. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/projectiles-and-ballistics/

## Symptoms

- bullets pass through walls
- fast projectiles miss thin objects
- enemy shots always land behind me
- enemies never miss
- grenades fly straight up when I am close
- shots hit cover that the crosshair was clear of
- bullets look different on the other client
- frame spikes when firing automatic weapons

## Use it when

Hitscan suits rifles and short-range fights where travel time would not be noticed. Simulated projectiles suit anything the player should see, dodge or aim above: arrows, rockets, grenades, long-range rounds. Hazards from enemies usually want to be slow and visible.

## Not when

Don't simulate a projectile when nobody can perceive the travel time and no design needs dodging or drop. Don't use rigid bodies for bullets. Don't fix a tunneling bullet by shrinking the physics step for the whole game. Don't give enemy shooters perfect leading. Don't add bullet drop to a game whose ranges are too short to show it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- projectile speed: whether it can be dodged and how far to lead
- gravity scale and launch angle: how much arc and how far
- hit radius of the sweep: how forgiving a shot is
- fire origin, camera or muzzle: what near cover blocks
- enemy error cone and velocity history: how often it misses
- step size and sweeping: whether fast shots tunnel
- what is sent over the network, state or fire event: bandwidth and agreement
- who decides hits, server or shooter: what feels unfair and to whom

## Targets and checks

Fire at a thin wall at the highest projectile speed and at a low frame rate and count pass-throughs: it should be zero. Fire at a target moving at constant speed and assert the intercept hits with error off. Repeat shots at point-blank, maximum range, uphill and behind near cover. In a network test with added latency and loss, log the server's and client's impact points for the same shot and draw both. Run the highest fire rate and check the pool high-water mark and frame time. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List every weapon and hazard and pick a model for each: hitscan, hitscan with a delayed visual, kinematic projectile, or physics body (only for things that must roll or push). For kinematic ones, advance on a fixed step, apply gravity to the velocity, cast or sphere-cast from the previous position to the next, ignore the owner, stop at the first hit, and expire by time and range. Pool them and reset velocity, age, owner, hit list and trail on every reuse. For aiming AI, lead with a velocity averaged over a short history, aim at the center of the body, solve the intercept and fall back to the current position when there is no positive root, then add a tunable error cone. For arcs, expose gravity scale, launch angle and maximum range, and refuse or flatten shots below a minimum distance. Over a network, send the fire event (tick, origin, direction, seed) and let each side compute the path; the server decides damage.

- **Unity:** Physics.Raycast or Physics.SphereCast from the last position each FixedUpdate. For rigid-body projectiles set Rigidbody.collisionDetectionMode: Continuous sweeps against static meshes, ContinuousDynamic also against moving bodies. Reuse with UnityEngine.Pool.ObjectPool<T>.
- **Unreal:** UProjectileMovementComponent with bSweepCollision on; bForceSubStepping splits long moves for a truer arc. For hitscan use LineTraceSingleByChannel.
- **Godot:** Move a Node3D yourself and query PhysicsDirectSpaceState3D.intersect_ray between positions in _physics_process. A RigidBody3D projectile needs continuous_cd.

## Traps

Moving a fast bullet and then testing for overlap. Leading with the velocity of this one frame, so a strafing target makes the aim jitter. Aiming at the target's feet because its origin is there. Firing from the muzzle while the crosshair is on the camera, so near cover blocks shots that looked clear. Spawning a networked object for every bullet of an automatic weapon.

## Variants

Four ways to get a shot to its target, from cheapest to most physical.

- **Hitscan** (trigger pull): One ray decides the hit the instant the shot is fired. Cost: one query per shot. Good: exact and simple to send over a network. Watch out: nothing to see or dodge.
- **Hitscan with a flying visual** (trigger pull): Decide the hit at once, then animate a tracer to the point. Cost: one query and one visual. Good: looks like a bullet without simulating one. Watch out: the picture can arrive after the damage.
- **Kinematic projectile** (every step): Move a point yourself and cast from the old position to the new one. Cost: one query per bullet per step. Good: arcs, travel time, full control. Watch out: leading, pooling and networking are yours to write.
- **Physics body** (every step): Give the object a rigid body and let the engine move and collide it. Cost: a body in the solver for each one. Good: rolling, bouncing and pushing other objects. Watch out: tunnels when fast unless continuous detection is on.

## In VR

The player aims with a tracked hand, so fire from the weapon, not the camera. Keep incoming projectiles slow and audible: a shot from outside the field of view gives no warning otherwise.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Math for Game Programmers: Predictable Projectiles](https://www.youtube.com/watch?v=6OkhjWUIUf0) (Chris Stark (Robot Entertainment), 2017, Minutes 1 to 11 for straight shots, 11 to 20 for arcs). Leading, arcs and deliberate misses as they shipped in Orcs Must Die, with the edge cases of the math.
- [Fusion Projectiles: projectile types](https://doc.photonengine.com/fusion/current/technical-samples/projectiles-advanced/projectiles) (Photon Engine, 2026). Hitscan, flying hitscan and kinematic projectiles in one networked sample, and how each is drawn.
- [Projectiles Essentials](https://doc.photonengine.com/fusion/current/technical-samples/projectiles-essentials) (Photon Engine, 2026). Ways to send projectiles over a network, with the cost of each.
- [g_weapon.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_weapon.c) (id Software, 2005). A shipped hitscan weapon with spread, and an impact point rounded toward the shooter before it is sent.
- [Apex Legends: Servers and netcode developer deep dive](https://www.ea.com/games/apex-legends/news/servers-netcode-developer-deep-dive) (Respawn Entertainment, 2021). Predicted bullets, server authority and how the team draws a shot that failed to register.
- [CollisionDetectionMode.Continuous](https://docs.unity3d.com/ScriptReference/CollisionDetectionMode.Continuous.html) (Unity, 2026). What continuous detection does and does not cover for a fast rigid body.
- [UProjectileMovementComponent](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/UProjectileMovementComponent) (Epic Games, 2026). Unreal's settings for sweeping, sub-stepping, bounce and homing.
