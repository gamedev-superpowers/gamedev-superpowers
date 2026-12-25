# Grappling hooks and ropes

Also called: grappling hook, grapple, rope swing, web swinging, swinging physics, pendulum, tether, rope wrapping, ninja rope, rope length, momentum on release.

Honest pendulum, dishonest pivot. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/grappling-hooks-and-ropes/

## Symptoms

- swinging feels floaty
- I always end up hanging under the hook
- the rope jerks when it goes tight
- the player hits the ground at the bottom of the swing
- the rope goes through walls
- the rope flickers on corners
- releasing loses all my speed
- the hook never attaches where I aim
- swinging slows me down
- players prefer walking to swinging

## Use it when

Games where movement is the reward: swinging, climbing, traversal puzzles. A pull to a point is enough if the hook only has to get the player somewhere. A real swing needs a level built for it, with anchors, width and height to spare.

## Not when

Don't add assists to a puzzle where exact rope behavior is the rule being solved. Don't attach to empty sky in a game whose fantasy depends on surfaces. Don't cap total speed when the downswing is where speed comes from. Don't teleport the rope to a shorter length.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- gravity during the swing and on the way up
- rope length and whether it can grow
- pivot offset from the visible anchor
- entry velocity blending
- steering strength through the arc
- speed cap
- ground and obstacle clearance
- anchor choice: aim, marked points or surface feelers
- release rule and jump boost
- air control after release
- camera swing and speed cues
- level spacing: width and anchor height

## Shipping bar

What a shipped version does that a first working version leaves out: Beyond a pendulum: several solver iterations per frame, a taut line, a pivot that can differ from the visible anchor, gradual shortening to clear ground and roofs, steering scaled by position in the arc, and release that keeps the swing's speed.

Signs of the first-try version, to look for in a render or a run:
- The player settles under the anchor and cannot swing in a straight line
- The line jumps between slack and tight
- Feet hit the ground at the bottom
- A release feels heavier than the swing

From [Concrete Jungle Gym: Building Traversal in Marvel's Spider-Man](https://www.youtube.com/watch?v=OEaGEaCUq3g).

## Targets and checks

Record inputs and replay them at different frame rates and compare the path. Log attach height, rope length, speed at the bottom and at release, and ground contacts per swing. Test a swing from the lowest ground, under a low roof, around a single post and a thin beam (wrap and unwrap), and with a moving anchor. Watch new players swing down a straight line. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Decide first whether the hook pulls or swings. Pull: drive velocity toward the anchor at a set speed, ease off near it, and allow a little steering. Swing: keep the player on your own controller, integrate with a fixed step (sub-step it), clamp the position to the rope length and remove only the outward velocity. Separate the drawn anchor from the simulated pivot so assists can move the pivot and blend it back. Add, each behind a tunable: ground and obstacle clearance by shortening toward a desired length over several frames; blending entry velocity toward the tangent; steering as a rotation of velocity, strongest at the bottom of the arc; a cap on horizontal speed only; release that keeps velocity under normal gravity, with a jump option. For wrapping, keep a stack of anchors with the side each was wrapped on, subtract the segment length, and unwrap when the side flips.

- **Unity:** DistanceJoint2D with maxDistanceOnly gives a rope-like limit for simple objects; for a player character, apply the constraint in your own controller in FixedUpdate and find corners with Physics2D.Linecast.
- **Unreal:** Apply the length limit in the CharacterMovementComponent (a custom movement mode) and use a Cable Component for the look; its collision and stiffness options raise its cost, and it is not your gameplay rope.
- **Godot:** DampedSpringJoint2D is a spring, not a rigid rope; for the player, constrain position in _physics_process and find corners with PhysicsDirectSpaceState2D.intersect_ray.

## Traps

Letting a physics joint own the player, so air control, release speed and assists cannot be tuned. A rope drawn from a different anchor than the one simulated, without blending back. Wrapping that adds a new anchor every frame on the same corner. Slack that snaps tight at speed. A release that changes gravity to hit a target jump, which players read as a penalty.

## In VR

Swinging moves the view fast and in arcs. Keep the horizon level, offer a vignette and teleport or auto-travel as an option, and let the arm throw the hook.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Concrete Jungle Gym: Building Traversal in Marvel's Spider-Man](https://www.youtube.com/watch?v=OEaGEaCUq3g) (Doug Sheahan (Insomniac Games), 2019, Minutes 11 to 25). The assists and cheats in a shipped swing, with the problem each one fixed.
  - Verified fact: Four iterations each frame, about 120 Hz; only horizontal speed is capped; the simulation pivot is moved away from the wall.
- [Classic Game Design Postmortem: Swinging with Spider-Man](https://www.youtube.com/watch?v=5T1hnau158M) (Jamie Fristrom (Treyarch), 2019, Minutes 10 to 21). How Spider-Man 2 chose attachment points, why it left the sky behind, and the heavy gravity.
- [Swinging Physics for Player Movement (As Seen in Spider-Man 2 and Energy Hook)](https://code.tutsplus.com/swinging-physics-for-player-movement-as-seen-in-spider-man-2-and-energy-hook--gamedev-8782t) (Jamie Fristrom). The tether as a sphere, clearing the ground, and how wrapping was handled in a shipped game.
- [Quake III Arena bg_pmove.c](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c) (id Software, 1999). A shipped grapple that pulls instead of swinging: PM_GrappleMove is a few lines.
- [Specialisation: Grapplinghook](https://hugorogmark.com/specialisation-grapplinghook-freeswing) (Hugo Rogmark). A student project's notes on wrapping and unwrapping, and the corner bugs that came with them.
- [Cable Components](https://dev.epicgames.com/documentation/en-us/unreal-engine/cable-components-in-unreal-engine) (Epic Games). The visual rope, and the cost of turning on its collision and stiffness.
- [DistanceJoint2D](https://docs.unity3d.com/ScriptReference/DistanceJoint2D.html) (Unity). A fixed or maximum distance between two bodies, the rope joint of 2D physics.

Shipped games:

- **Marvel’s Spider-Man**: Insomniac kept the physics and added assists meant to go unnoticed. The simulation swings from a pivot moved away from the wall while the web still touches it, and camera pitch and field of view change to sell the arc and the speed. [Concrete Jungle Gym: Building Traversal in Marvel's Spider-Man](https://www.youtube.com/watch?v=OEaGEaCUq3g)
