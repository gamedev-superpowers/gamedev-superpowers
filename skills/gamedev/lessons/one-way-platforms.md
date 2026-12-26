# One-way platforms

Also called: jump-through platform, semi-solid platform, drop down through platform, fall through platform, one way collision, PlatformEffector2D, jumpthru, pass-through floor.

Solid from above, air from everywhere else. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/one-way-platforms/

## Symptoms

- the player gets teleported up onto a platform after a short jump
- I bump my head on platforms I should jump through
- pressing down sometimes does not drop through
- the player gets stuck halfway inside a platform
- dropping through one platform falls through the one below too
- the character falls through a moving one-way platform
- I can jump again while inside a platform
- a fast fall goes through thin platforms

## Use it when

Use them for ledges, bridges and scaffolding that the player should reach from below, and for tall rooms that need to be climbed without going around. Use solid tiles for walls, for the edge of a room and wherever dropping through the floor would skip part of the level.

## Not when

Don't make ledges one-way where dropping or rising through them skips a fight or a puzzle. In a game with no jumping or with free-form physics piles, a solid ledge or a door is simpler.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Catch test: previous position or velocity, which decides false landings
- Previous platform position: whether a rising ledge scoops the feet or misses them
- Thickness or margin against fall speed: whether a fast fall skips the ledge
- Drop input: how often players fall by accident
- How long the ledge stays ignored: being caught again or falling through two
- Ground check: whether a body inside a ledge counts as standing
- Assist distance: whether a nearly made jump lands
- Art: whether players can tell it from solid floor
- Who it applies to: enemies, items and bullets

## Shipping bar

What a shipped version does that a first working version leaves out: Celeste counts a jump-through ledge as ground only when the character is not already inside it, adds a lift of 40 pixels per second to a character who is moving up through one, and raises a sideways dash that is up to 6 pixels too low onto its top.

Signs of the first-try version, to look for in a render or a run:
- A short jump ends with a snap up onto the ledge
- A second jump works from inside the ledge
- A sideways dash clips the edge and falls

From [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs).

## Targets and checks

Script a jump whose peak leaves the feet just below the top and assert that the body never moves up. Script one whose peak is one pixel above and assert that it lands. Jump from below at the highest speed. Drop through two stacked ledges and assert that the second one catches. Move a ledge up and down past a standing and a jumping body, assert that a rider never leaves a sinking one, and that dropping from it is not caught again. Run every case at 30 and 144 updates per second. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement platforms that are solid only from above. Keep each body's previous feet height and each platform's previous top. A platform catches a body only when they overlap horizontally, the previous feet were on or above the previous top (allow 0.01 pixels for rounding), and the current feet are on or below the current top; then snap the feet to the top and zero vertical speed. Never block horizontal or upward movement. For dropping through (down plus jump), ignore that one platform for that one body until the body is below it, beside it or standing on something else, and nudge the body down one pixel. Carry riders along with a moving platform before this test. The ground check must ignore platforms the body already overlaps.

- **Unity:** Platform Effector 2D with Use One Way; Surface Arc sets which side is solid and Use One Way Grouping keeps a body with several colliders together. Drop through with Physics2D.IgnoreCollision on that pair and undo it once clear.
- **Unreal:** For a character, call IgnoreComponentWhenMoving on its capsule for the platform while it is below or dropping, and clear it once the character is past. If the ledge moves, make it ignore the capsule too. Neither call affects a body that simulates physics.
- **Godot:** CollisionShape2D.one_way_collision, with one_way_collision_margin (1 pixel by default) raised for fast bodies; TileSet polygons have their own one-way flag. Drop with add_collision_exception_with and remove the exception once clear.

## Traps

Making the ledge solid whenever the player is falling. Letting a ground check count a ledge the body is already inside, which hands out a jump in mid air. Dropping through with a timer, which ends while you are still inside or carries you through the next ledge as well. Turning the collider off for everyone when one player drops. Comparing a rising platform's new position with the player's old one, so it passes through their feet. Not carrying the rider of a sinking ledge, who then falls and lands over and over. Comparing decimal positions with no tolerance, which now and then drops a body straight through.

## In VR

Never snap the headset up onto a ledge because the feet nearly reached it, which the player feels as a jolt. Move the view only for moves the player made.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The guide to implementing 2D platformers](http://higherorderfun.com/blog/2012/05/20/the-guide-to-implementing-2d-platformers/) (Rodrigo Monteiro (Higher-Order Fun), 2012, One-way platforms). The rule in two lines, why testing fall speed is wrong, and two ways to drop through.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games), Jump Thru Assist, ground check and JumpThru Correction). How a shipped game checks for ground on a jump-through and nudges near misses onto it.
- [One-way walls](https://www.iforce2d.net/b2dtut/one-way-walls) (iforce2d, 2013). What goes wrong when you build this inside a physics engine, case by case, including shallow approaches and moving ledges.
- [Box2D documentation: Simulation](https://box2d.org/documentation/md_simulation.html) (Erin Catto, 2024, Pre-Solve Callback). Where Box2D lets you cancel a contact before it is solved, which is how a one-sided ledge is done there.
- [Platform Effector 2D reference](https://docs.unity3d.com/Manual/2d-physics/effectors/platform-effector-2d-reference.html) (Unity). Unity's built-in one-way behavior and the arcs that decide which side is solid.
- [CollisionShape2D](https://docs.godotengine.org/en/stable/classes/class_collisionshape2d.html) (Godot Engine, one_way_collision_margin). The one-way flag and the margin that helps fast bodies.
