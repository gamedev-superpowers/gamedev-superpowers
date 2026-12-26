# Comfort: vignette, snap turn, teleport

Also called: motion sickness, VR sickness, simulator sickness, cybersickness, snap turning, teleport locomotion, teleportation, tunneling vignette, comfort vignette, locomotion, smooth locomotion, vection.

Move the player without moving their stomach. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/vr-comfort/

## Symptoms

- players feel sick after a few minutes of moving
- turning with the stick makes people nauseous
- playtesters close their eyes during cutscenes

## Use it when

In every VR title with artificial locomotion. Store comfort settings per player, expose them in the first menu, and test with people who are prone to motion sickness, not only with the team.

## Not when

Do not add vignette and snap-turn machinery to a game with no artificial locomotion and no camera movement, such as a seated game with fixed viewpoint or room-scale-only walking; there is nothing to soften. If you have smooth movement, smooth turning, vehicles or camera animation, add options and leave them on by default. Never ease the snap turn, never keep the vignette always on, and never move the camera without input (no head bob, no moving cutscenes). Do not make teleport the only choice if the game needs continuous movement.

## Targets and checks

Unit test: one snap turn changes yaw by exactly the step (30 or 45 degrees) in a single frame, and the head's world position moves less than 1 cm (the rig rotates around the head). Assert vignette strength is 0 at rest, rises with speed with no frame-to-frame jump above a small limit, and returns to 0 within about 0.5 s after stopping. Assert the teleport fade is 0.2 s or less, movement speed is constant, and the rig only rotates or moves on player input. Playtest 15 minutes with people prone to motion sickness and record a 0-10 discomfort score every 5 minutes. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Ship comfort options on by default and let players turn them off: snap turn (30° or 45° steps, no animation) with smooth turn as an option, a movement vignette that fades in with speed, teleport as a locomotion choice with a fade under 0.2 s, constant-speed movement with instant starts and stops, no camera bob, and never rotate, shake or move the camera without player input.

- **Unity:** XR Interaction Toolkit: Snap Turn Provider, Continuous Turn Provider, Teleportation Provider and the Tunneling Vignette controller.
- **Unreal:** VR Template: teleport and snap turn in the pawn Blueprint; add a post-process or stereo-layer vignette driven by velocity.
- **Godot:** Godot XR Tools: movement_turn (snap/smooth), function_teleport and a vignette scene.

## Traps

Rotating the rig around its origin instead of the player's head, which also slides them sideways. Smoothly easing the snap turn, which turns it back into vection. A vignette that is always on or snaps on and off. Head bob, camera shake and cutscenes that move the camera. Turning comfort features off by default to make the trailer look smoother.

## In VR

Meta's locomotion guidance treats teleport and snap turn (30, 45 or 90 degrees) as comfort options to offer next to smooth movement. The Meta store rates each app Comfortable, Moderate or Intense and judges the default experience, so the defaults decide the rating. Sony's requirements for PS VR2 are not public: read them in the PlayStation partner portal.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [A Discussion of Cybersickness in Virtual Environments](https://www.cs.ucf.edu/~jjl/pubs/cybersick.pdf) (Joseph J. LaViola Jr., 2000). The sensory-conflict explanation of simulator sickness and the factors that make it worse.
- [Combating VR Sickness through Subtle Dynamic Field-of-View Modification](https://doi.org/10.1109/3DUI.2016.7460053) (Ajoy S. Fernandes, Steven K. Feiner, 2016). The study behind the movement vignette: restricting the FOV while moving reduced sickness without players noticing much.
- [Point & Teleport Locomotion Technique for Virtual Reality](https://doi.org/10.1145/2967934.2968105) (Evren Bozgeyikli, Andrew Raij, Srinivas Katkoori, Rajiv Dubey, 2016). Teleport compared with other locomotion methods for sickness and usability.
- [Tunneling Vignette Controller (XR Interaction Toolkit)](https://docs.unity3d.com/Packages/com.unity.xr.interaction.toolkit@3.4/manual/tunneling-vignette-controller.html) (Unity, 2024). A ready-made movement vignette driven by locomotion providers, with the parameters worth tuning.

Shipped games:

- **Half-Life: Alyx**: Valve offers blink, shift and continuous movement. The teleports show the player's feet at the target, check a path a body could take, prefer the floor and go part of the way when the exact spot is not valid. Footsteps that follow distance and drop height make an instant move feel like a walk. [How height, audio cues, and trust sculpted VR locomotion in Half-Life: Alyx](https://www.gamedeveloper.com/design/how-height-audio-cues-and-trust-sculpted-vr-locomotion-in-i-half-life-alyx-i-)
- **Astro Bot Rescue Mission**: The player's head was the only camera. The viewpoint followed the robot from 1.1 m away at one fixed speed of 1 m/s, and levels were built to make players lean, look up and look down. [Making of ASTRO BOT Rescue Mission: Reinventing Platformers for VR](https://www.youtube.com/watch?v=V4rq3vMxgQ0)
