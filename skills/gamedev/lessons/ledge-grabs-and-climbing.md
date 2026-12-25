# Ledge grabs and climbing

Also called: ledge grab, ledge hang, mantling, vaulting, climbing system, ledge detection, shimmy, free climbing, stamina climbing, motion warping, hand IK, parkour.

Find the edge, snap the hands, keep the player in charge. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ledge-grabs-and-climbing/

## Symptoms

- my character misses ledges it should grab
- grabs ledges it should not
- hands float above or inside the edge
- character teleports to the ledge
- cannot drop down, it grabs again
- stuck in the climb animation
- climbing feels like holding forward
- mantle onto a low box does nothing
- character hangs inside the ceiling

## Use it when

Traversal where height is a choice to make: platformers, action adventure, climbing games. If climbing is only a corridor between fights, keep it short and automatic, and do not add stamina to it.

## Not when

Don't make every surface climbable if most lead nowhere. Don't run a forward trace from one point only. Don't require a held grab button and also auto-grab. Don't snap further than a player would accept as their own jump.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- reach: how far above and ahead counts
- approach angle allowed
- grab rule: automatic or held button
- snap distance and time
- room test for hang and stand
- climb clip length and when control returns
- release cooldown: dropping without regrabbing
- stamina or route limits: whether climbing is a choice
- surface marking: what players believe is climbable
- camera during hang and climb

## Shipping bar

What a shipped version does that a first working version leaves out: Beyond one forward ray: traces that confirm room above and below, a hang for ledges with no standing room, shimmy where there is space, an allowed range of approach angles, camera control and early movement during the climb, and hands placed on the real edge.

Signs of the first-try version, to look for in a render or a run:
- The character hangs where the body overlaps geometry
- The climb takes the camera away
- Dropping down grabs the same ledge again
- Edges that look alike behave differently

From [Parkour: How to Improve Freedom of Movement in First-Person Games in 20 Simple Steps](https://www.youtube.com/watch?v=uikbLyi-cug).

## Targets and checks

Build a gauntlet: heights a step below and above reach, edges under low ceilings, thin ledges, sloped tops, inner and outer corners, moving platforms. Approach each at 0, 30 and 60 degrees at full speed and from a fall. Draw the traces and the hang capsule. Count false grabs and missed grabs from recorded play. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Run ledge detection only while airborne (and on an explicit mantle input). Sweep forward at chest height; on a hit, trace down from just past the face, from above the highest reachable edge, to find the top; require a walkable top normal; then overlap-test the capsule in the hang pose and, separately, in the standing pose. Accept hang-only ledges where only hanging fits. On grab, zero the velocity, move to an anchor computed from edge point and wall normal over a few frames, and hand over to a climb clip warped to that anchor. Keep camera control during the clip and allow movement to resume before the clip ends. Down or away releases and ignores that ledge for a short time. For free climbing, keep stamina or another limit in data and show it. Make grabbable surfaces visibly and consistently different.

- **Unity:** Physics.CapsuleCast for the forward sweep, Physics.Raycast down for the top, Physics.CheckCapsule for room; Animator.MatchTarget moves a hand to the edge during a clip window (base layer, applyRootMotion on).
- **Unreal:** Capsule and line traces for detection; a Motion Warping window in the mantle montage with a warp target set from the edge; CharacterMovementComponent custom movement mode for hanging.
- **Godot:** ShapeCast3D for the sweep with force_shapecast_update() in the same physics frame, a downward RayCast3D for the top, and PhysicsDirectSpaceState3D.intersect_shape for room; drive a kinematic CharacterBody3D while hanging.

## Traps

Grabbing with no room for the body. Testing the hand point only, so the character hangs inside a wall. Regrabbing the ledge the player just dropped from. Snapping from too far, which reads as teleporting. Ledges of almost the same height that sometimes climb and sometimes do not. A long climb clip with every input ignored.

## In VR

Grab with the player's own hand near the edge and move the rig opposite to the hand, one hand at a time. Do not play a climb camera the player did not move.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Parkour: How to Improve Freedom of Movement in First-Person Games in 20 Simple Steps](https://www.youtube.com/watch?v=uikbLyi-cug) (Bartosz Kulon (Techland), 2018, Minutes 1 to 3 on detection, 5 to 6 on hanging and shimmy, 11 to 12 on control, 16 on the grab button). Runtime ledge detection, hang states, jump forgiveness and giving control back during the climb.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games)). Grab snapping, stamina costs, slipping at the top and the hop over the lip in shipped code.
  - Verified fact: ClimbMaxStamina = 110, ClimbUpCost = 100/2.2 per second, ClimbStillCost = 100/10 per second.
  - Verified fact: ClimbBegin moves up to ClimbCheckDist = 2 pixels toward the wall; SlipCheck while pressing up calls ClimbHop.
- [Unlocking the catharsis of climbing in meditative puzzler Jusant](https://www.gamedeveloper.com/design/unlocking-the-catharsis-of-climbing-in-meditative-puzzler-jusant) (Kevin Poupard (Don't Nod), interviewed by Chris Kerr, 2023). The control scheme a shipped climbing game kept, what it cut, and how stamina adds difficulty.
- [Naughty Dog's Lead Designer Arnaldo Licea on making flooded mall level in TLOU 2](https://wnhub.io/news/art/item-4107) (Arnaldo Licea (Naughty Dog), Layout metrics). Why climb-out ledges use one exact height, with no ambiguous ones.
- [Motion Warping in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine) (Epic Games, 2026). Warp windows that bend a mantle clip to meet the real edge.
- [Animator.MatchTarget](https://docs.unity3d.com/ScriptReference/Animator.MatchTarget.html) (Unity). Match a hand or foot to a world point during part of a clip, and the limits on doing it.
