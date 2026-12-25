# Swimming

Also called: swimming, swim controls, water level, underwater movement, buoyancy, air meter, oxygen, drowning, surfacing, diving.

Water changes every rule the player just learned. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/swimming/

## Symptoms

- swimming feels sluggish
- I cannot get out of the water
- the character jitters at the surface
- I drown without knowing why
- I keep drifting past what I want
- the camera and my direction disagree underwater
- nobody likes the water level
- diving in from a height sends me to the bottom

## Use it when

When water offers something the land does not: full 3D movement, hiding, depth, a different rhythm. A river that is only a barrier can be a barrier, and needs no swim controls.

## Not when

Don't reuse the land controller with lower gravity only. Don't force a timer onto exploration that the player is meant to enjoy. Don't make deep water the only route to something needed early without teaching the controls first.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- immersion thresholds: when swimming starts and stops
- top speed and acceleration in water
- drag: how far you glide
- buoyancy or idle drift
- entry damping of fall speed
- surface jump and climb-out height
- air time, warning and drowning damage
- camera distance and whether pitch steers
- water readability: surface, depth, exits
- length of the underwater sections

## Shipping bar

What a shipped version does that a first working version leaves out: Beyond gravity turned down: separate immersion levels, water acceleration and friction, rising near the surface, a way out over low edges, and air with escalating damage and a sound on coming up.

Signs of the first-try version, to look for in a render or a run:
- The character flickers at the surface
- Jumping out of the water fails at most edges
- Swimming uses the land controller with floaty gravity
- Drowning comes without warning

From [Quake III Arena bg_pmove.c](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c).

## Targets and checks

Bob at the surface for a minute and count state changes. Climb out from every ledge height and angle. Dive from the highest point reachable. Time each underwater route against the air supply with a slow first-time player, not a developer, and check where drownings happen. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Compute immersion from several sample points or a surface height, not one point, and use separate enter and leave thresholds. In water, replace the ground and air rules: acceleration toward a wished velocity with its own drag, a lower top speed, little or no gravity, and a buoyancy or idle drift that is a tunable. Keep speed limits for entry: damp fall speed on the splash. Near the surface, let an idle player rise and allow a jump out; climb out on low edges with a check for wall ahead and room above. Make ledge heights above water one consistent metric. If there is air, keep it in data, refill it at once on surfacing, warn before it ends, show it, and make drowning damage escalate. In 3D, decide whether up and down follow the view or buttons, and offer inversion.

- **Unity:** Unity has no swim mode: detect water with a trigger collider and OnTriggerStay, measure depth against the surface height, and switch your controller's movement rules; CharacterController.Move applies no gravity, so buoyancy is your code.
- **Unreal:** Put a PhysicsVolume with bWaterVolume over the water; CharacterMovementComponent then swims, with MaxSwimSpeed, Buoyancy (1.0 neutral), BrakingDecelerationSwimming, OutofWaterZ and JumpOutOfWaterPitch, and the volume's FluidFriction.
- **Godot:** Mark water with an Area3D (or Area2D); its gravity and damping overrides affect physics bodies, while a CharacterBody must read them or switch its own movement code.

## Traps

One threshold for entering and leaving, so the character flickers between swim and fall at the surface. A jump button that means up in one place and nothing in another. Momentum the player cannot stop. An air timer with no visible way out. Ledges at heights that sometimes let you climb out and sometimes do not. Enemies and pickups placed as if the player could only come from one side.

## In VR

Rising, sinking and bobbing without input can cause discomfort. Keep buoyancy drift small or off, move by arm strokes or a held direction, keep the horizon level, and let the player skip long underwater parts.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Quake III Arena bg_pmove.c](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c) (id Software, 1999). Three immersion levels, water friction and acceleration, idle sinking and the jump out of the water.
  - Verified fact: pm_swimScale = 0.50; wishvel[2] = -60 with no input; water jump sets 200 forward and 350 up when waterlevel is 2.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games)). A 2D swim with automatic rising near the surface, ledge popping and jumping out only near the top.
- [Quake client.qc](https://github.com/id-Software/Quake-Tools/blob/master/qcc/v101qc/client.qc) (id Software, 1996). Air supply, drowning damage and the gasp on surfacing, in WaterMove.
- [Naughty Dog's Lead Designer Arnaldo Licea on making flooded mall level in TLOU 2](https://wnhub.io/news/art/item-4107) (Arnaldo Licea (Naughty Dog), Swim Combat and Layout Metrics). Swim metrics, breath as risk, and why climb-out ledges share one height.
- [Sink or Swim: 3 Design Lessons We Learned Making Our Underwater Metroidvania](https://www.gamedeveloper.com/design/sink-or-swim-3-design-lessons-we-learned-making-our-underwater-metroidvania) (The developers of Depths of Sanity). Momentum, teaching movement in every direction, and enemies that must work from any side.
- [UCharacterMovementComponent](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UCharacterMovementComponent) (Epic Games). The swim settings Unreal already has.
