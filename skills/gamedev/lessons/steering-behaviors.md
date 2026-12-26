# Steering behaviors

Also called: Reynolds steering, boids, flocking, seek and flee, obstacle avoidance, RVO, ORCA, crowd avoidance, local avoidance, separation alignment cohesion, Detour Crowd, NavMeshAgent avoidance.

Small pushes that add up to natural movement. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/steering-behaviors/

## Symptoms

- units overshoot and orbit their target
- groups clump into one point
- movement looks robotic on paths

## Use it when

Use it for crowds, flocks, fish, homing missiles and cars that should move smoothly over open ground. Combine it with a path or a flow field where there are walls, because steering only sees what is nearby and gets stuck in a dead end.

## Not when

Do not use steering alone for movement in mazes, corridors or tile maps with walls: it only sees what is nearby and gets stuck in dead ends. Use a path (A* or navmesh) and add steering only for local avoidance. If the engine's own agents (NavMeshAgent, Detour crowd, NavigationAgent avoidance) already look right, do not write your own. Hand-written steering fits flocks, fish, missiles and units on open ground. With only a few units and turn-based movement it adds nothing.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Slowing radius and response rate: whether a unit stops on its goal, overshoots or orbits it.
- Maximum push: how tightly a unit can turn. Too low for its speed, and a missile circles its target.
- Separation distance and strength: whether a group spreads out or stacks.
- Goals: twenty units sent to one exact point will always fight over it. Give each its own slot around the target.
- The path: zigzags and robotic turns usually come from following tile centers. Smooth the path and steer toward the next corner.
- Model rotation and animation: a character that slides or snaps to face its velocity looks wrong even when its path is good.

## Targets and checks

Assert no unit exceeds its speed limit and no velocity is NaN, including a test with two units on exactly the same spot. Arrival test: the unit reaches the goal radius, ends below 0.05 speed and flips direction fewer than three times near the target. Send 20 units to one goal for 10 s and assert the smallest pairwise distance stays near one body width (0.5 m with the values above); a larger crowd on one point is squeezed closer than that, so give each unit its own slot or use reciprocal avoidance. Put a unit between a wall and its goal and assert it still moves. At 500 units check the neighbour search uses a grid and the step stays within budget. Draw the desired and steering vectors for a screenshot. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Each step, compute the desired velocity for each behavior, subtract the current velocity, multiply by a response rate and add the results by weight; limit the total push, then limit the final speed. Scale the desired speed down linearly inside the slowing radius. Push away from neighbors closer than about two body widths. Values that work together: top speed 5 m/s, slowing radius 2.5 m, response 8 per second, maximum push 20 m/s², separation push 40 inside 1 m. To stop without overshoot keep response at 4 x top speed / slowing radius or more, and maximum push above top speed² / slowing radius. Two units on the same spot have no direction between them: pick one from the unit's id. Turn the model toward its velocity slowly, and keep its last heading when it is nearly still.

- **Unity:** NavMeshAgent handles path following and obstacle avoidance; add your own steering on top for flocking, or drive agents manually with agent.velocity.
- **Unreal:** UCrowdFollowingComponent (Detour Crowd) or RVO Avoidance on CharacterMovementComponent; Mass AI for large crowds.
- **Godot:** NavigationAgent3D with avoidance_enabled (RVO); use velocity_computed for the safe velocity.

## Traps

Giving every behavior full strength, so two of them cancel out and the unit freezes between a wall and its goal. Let the urgent one win. Dividing by a distance of zero when two units stand on the same spot. Checking every unit against every other one. Turning the model to its exact velocity when it is nearly still, which makes it twitch.

## In VR

Enemies that steer into the player's personal space feel threatening in VR. Add a comfort radius (≈0.5–1 m) to separation from the player.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/gdc99/) (Craig W. Reynolds, 1999). The source: seek, flee, arrive, pursuit, evasion, wander, obstacle avoidance, path following, separation, cohesion, alignment, all from steering = desired - velocity.
- [Flocks, Herds, and Schools: A Distributed Behavioral Model](https://doi.org/10.1145/37401.37406) (Craig W. Reynolds, 1987). Boids: emergent group motion from three local rules.
- [Programming Game AI by Example](https://www.oreilly.com/library/view/programming-game-ai/9781556220784/) (Mat Buckland, 2005, Ch. 3 How to Create Autonomous Moving Game Agents). Full C++ implementation of the Reynolds behaviors and how to combine them (weighted sum vs prioritised).
- [Reciprocal Velocity Obstacles for Real-Time Multi-Agent Navigation](https://doi.org/10.1109/ROBOT.2008.4543489) (Jur van den Berg, Ming Lin, Dinesh Manocha, 2008). RVO, the avoidance model behind engine crowd systems, for when separation alone causes jitter.
- [Game AI Pro: Collected Wisdom of Game AI Professionals](http://www.gameaipro.com/) (Steve Rabin (ed.), 2013, Ch. 21 Techniques for Formation Movement Using Steering Circles). Steering groups in formation with turning limits.
- [The Nature of Code, 2nd ed.](https://natureofcode.com/autonomous-agents/) (Daniel Shiffman, 2024, Chapter 5 · Autonomous agents). Compare desired velocity with current velocity to compute steering.

Shipped games:

- **ABZÛ**: Draw fish as instanced static meshes and animate them with vertex math and a few blend shapes, then keep the picture readable with iconic shapes, tuned fog and cards that brighten the way. [Creating the Art of ABZU](https://www.youtube.com/watch?v=l9NX06mvp2E)
- **For Honor**: Let every peer compute the soldiers' inputs inside the same deterministic, rewindable simulation, so they cost no network traffic, and update them only about 3 times a second. [Deterministic vs. Replicated AI: Building the Battlefield of For Honor](https://www.youtube.com/watch?v=4Z0aUEBp_Os)
