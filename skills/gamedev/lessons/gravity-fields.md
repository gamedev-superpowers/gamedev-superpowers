# Gravity fields

Also called: planet gravity, spherical gravity, custom gravity, radial gravity, walking on walls, gravity switching, gravity well, gravity volume, up vector, Mario Galaxy gravity.

Let every place decide which way is down. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gravity-fields/

## Symptoms

- the character falls off the bottom of the planet
- controls reverse when I walk on the underside
- the camera spins wildly when gravity changes
- I get stuck floating between two planets
- jumping sends me into orbit
- the player is not standing straight on the sphere
- the jump goes the wrong way on walls
- gravity switches unexpectedly in mid jump

## Use it when

Use fields for small planets, walls you can walk on, rotating stations and puzzle rooms where down changes. If only one whole level is upside down or sideways, change the global gravity or turn the level instead.

## Not when

Don't build fields when the whole level shares one direction: change the global gravity. Don't rotate the camera with every bump of a rough asteroid; smooth the up vector or use the planet's center.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Field shape: what down is at each point
- Overlap rule: sum, priority or nearest
- Strength and falloff: jump height and whether anybody can escape
- Planet radius against running speed and jump height: staying down, a hop or an orbit
- Turn rate of body and camera: comfort and readability
- Camera rule: follow gravity, placed by hand or both
- Stick mapping during a flip: whether controls reverse
- Field held while airborne: surprise switches in mid jump
- Which objects obey which field: puzzles and debris

## Shipping bar

What a shipped version does that a first working version leaves out: For Super Mario Galaxy 2 the planners set several hundred camera types by hand, and the team aimed to keep Mario's head mostly toward the top of the screen wherever Mario walked on a planet.

Signs of the first-try version, to look for in a render or a run:
- Left and right swap under a planet
- The view flips in one frame between two fields
- A jump from a small planet never comes back

From [Iwata Asks: Super Mario Galaxy 2, Volume 2](https://iwataasks.nintendo.com/interviews/wii/supermariogalaxy2/1/3).

## Targets and checks

Walk a full lap of each planet in both directions and assert the body stays grounded at top speed. Jump from every point between neighboring fields and assert the body lands within a set time. Log the turning up each step and assert it never turns faster than the limit. Hold one direction through a lap and assert the character never doubles back. Jump at full height on the smallest planet and assert it returns. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add gravity that depends on position. Write one function returning a gravity vector for a point from a list of sources: a sphere pulls to its center, a plane or box along its down. Combine them by priority unless the design wants a sum. Keep full strength out to well past jump height, then fade. Each fixed step set up to minus the normalized gravity and use it at once for the ground test and jump. Turn body and camera toward it at no more than 360 degrees per second, around a fixed axis when the two are exactly opposite. Build movement axes by projecting the camera's right and forward onto the plane normal to that turning up. Keep top speed squared over planet radius below the gravity, or snap to the ground. Disable the engine's global gravity on these bodies, and keep the last gravity where no source applies.

- **Unity:** Set Rigidbody.useGravity to false and add the field's acceleration in FixedUpdate. A character you move yourself must use your up vector wherever the code used Vector3.up.
- **Unreal:** CharacterMovementComponent has Set Gravity Direction for a gravity of its own; in multiplayer your systems must keep it in sync between client and server.
- **Godot:** Area3D or Area2D with gravity_point, gravity_space_override and priority (gravity_point_unit_distance 0 keeps the strength constant). On a CharacterBody read the result with get_gravity() and set up_direction from it.

## Traps

Leaving a fixed up direction somewhere in the ground check, the jump or the camera. Real inverse-square falloff on a tiny planet, so one jump goes into orbit. A running speed the planet cannot hold: speed squared divided by radius has to stay below the gravity. Giving the winning field a range that reaches its neighbor's ground. Snapping the camera to the new up in a single frame. Adding two fields where a route passes between them and leaving a dead spot. Remapping the stick in the middle of a flip, so the character turns back on itself.

## In VR

Turning the whole view to follow gravity makes many people sick. Keep the change under the player's control and short, or fade while the world turns around them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Custom Gravity](https://catlikecoding.com/unity/tutorials/movement/custom-gravity/) (Jasper Flick (Catlike Coding), Up Axis, Relative Controls and Aligning Orbit Camera). Takes a working character and camera and removes the assumption that y is up, one place at a time.
- [Complex Gravity](https://catlikecoding.com/unity/tutorials/movement/complex-gravity/) (Jasper Flick (Catlike Coding), Multiple Gravity Sources and Camera Alignment Speed). Planes, spheres and boxes as sources, falloff, turning the camera and what overlaps do.
- [Iwata Asks: Super Mario Galaxy, Volume 4](https://iwataasks.nintendo.com/interviews/wii/super_mario_galaxy/3/1/) (Nintendo, with Shigeru Miyamoto, 2007, It's Fun Just Playing Around). Why gravity became the idea of the game, and the worry about losing players in 3D.
- [Iwata Asks: Super Mario Galaxy 2, Volume 2](https://iwataasks.nintendo.com/interviews/wii/supermariogalaxy2/1/3) (Nintendo, 2010). What the developers learned about the camera on round planets after shipping the first game.
- [Gravity 101 of Super Mario Galaxy](https://www.nintendo.co.uk/News/2008/Gravity-101-of-Super-Mario-Galaxy-250418.html) (Nintendo UK, 2008). How the game presented planets with their own pull, and jumps that carry you to another one.
- [Manifold Garden: Level Design in Impossible Geometry](https://www.youtube.com/watch?v=ed2zmmcEryw) (William Chyr, 2016, Minutes 2 to 5). One world with six gravities, and how color tells the player which one is on.
- [Area3D](https://docs.godotengine.org/en/stable/classes/class_area3d.html) (Godot Engine contributors, Godot 4, SpaceOverride and gravity_point). Point gravity, priority and the ways one area can add to or replace another.
- [Set Gravity Direction](https://dev.epicgames.com/documentation/en-us/unreal-engine/BlueprintAPI/Pawn/Components/CharacterMovement/SetGravityDirection) (Epic Games). Unreal's built-in way to give one character its own down.
- [Manifold Garden review](https://www.pcgamer.com/manifold-garden-review/) (PC Gamer). A player's account of how color tells directions apart.
  - Verified fact: Each direction of gravity has a color, and the surfaces and objects that align with it carry that color. The reviewer knew which way a red cube would fall, because it falls onto a red surface.

Shipped games:

- **Kerbal Space Program**: Keep the ship near the origin and near zero velocity, hold the true values in doubles, and compute unpowered orbits from time instead of integrating them. [Unite 2013 - Building a new universe in Kerbal Space Program](https://www.youtube.com/watch?v=mXTxQko-JH0)
