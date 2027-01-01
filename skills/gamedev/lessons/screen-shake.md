# Screen shake

Also called: camera shake, trauma, trauma-based shake, Perlin noise shake, Cinemachine Impulse, UCameraShakeBase, camera impulse, shake camera, screenshake, camera jolt, FastNoiseLite shake, CameraShake.

A camera jolt that grows with the hit. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/screen-shake/

## Symptoms

- shake feels jittery or cheap
- many small hits make constant noise
- shake is not frame-rate independent

## Use it when

Use it sparingly for explosions, heavy landings, huge enemies and heavy damage, and scale it down with distance. Screen shake is only one feedback layer and should never substitute for weak animation, recoil or audio. Skip it for ordinary shots and footsteps, in precision/tactical games where camera jitter hurts aiming or reading, and in VR; always include an accessibility toggle down to zero.

## Not when

Don't shake the camera in VR; shake the object or use haptics instead. Don't use screen shake as a crutch for weak animation, target recoil or impact audio, and skip it for ordinary shots, footsteps, or precision-aim scenes where camera jitter breaks readability. Never ship it without a setting that scales down to zero.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Amplitude per event: how much each hit, shot and explosion adds, so small ones stay small
- Decay: how fast the shake drains; a long tail blurs the next action
- Signal: smooth noise reads as weight, a new random offset each frame reads as jitter
- Axes: translation, roll and a directional kick; the kick tells where the force came from
- Who was hit: the player's own damage needs less shake than a blow they land
- Companions: contact pause, sound, recoil and target reaction carry most of the impact
- Player setting: a scale down to zero, for comfort

## Shipping bar

What a shipped version does that a first working version leaves out: Vlambeer treats shake as one layer of several on the same impact. A shot also kicks the camera back against the direction of fire, the camera eases after the player and leans toward where they aim, a hit and a death each freeze the game for about 20 ms, and casings, smoke and bodies stay behind afterwards. Nuclear Throne ships an option that turns the shake off, because some players got nauseous.

Signs of the first-try version, to look for in a render or a run:
- The shake is the only thing that moves: the view does not kick away from the shot and the gun has no recoil
- The camera is locked to the player and shows as much behind them as in front
- A hit and a kill play through with no frame held
- Nothing is left on the ground or in the air a second after the fight
- There is no setting that turns the shake off

From [The Art of Screenshake](https://www.youtube.com/watch?v=AJdEqssNZ-U).

## Targets and checks

Write tests: at trauma 0 the offset is exactly 0; at trauma 1 it never exceeds the maximum offset; trauma 0.3 gives 0.09 of the full effect (trauma squared); trauma drains to 0 within about 1 s of the last hit. After the shake ends the camera must be back within 0.001 units of its true position. Sample noise by time, not by frame, and check the offset curve over time matches at 30 and 144 fps. Set the accessibility slider to 0 and assert zero offset. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store trauma between 0 and 1. Add 0.2 to 0.3 for light hits and 0.6 or more for explosions, and drain about 1 per second. Each frame, offset the camera by trauma squared times a maximum offset times smooth noise, with a separate noise channel for x, y and roll. Apply the offset after the camera has found its normal position, and scale it with a player setting that goes down to zero.

- **Unity:** Cinemachine Impulse (CinemachineImpulseSource + Impulse Listener on the camera) or a noise profile you scale by trauma².
- **Unreal:** UCameraShakeBase with a Perlin Noise pattern; trigger with APlayerCameraManager::StartCameraShake or ClientStartCameraShake, Scale = trauma².
- **Godot:** No built-in. Offset Camera2D.offset / Camera3D.h_offset with FastNoiseLite sampled over time, scaled by trauma². For roll on a Camera2D, set ignore_rotation to false first, or the rotation has no effect.

## Traps

Adding the shake to the camera's real position, so it wanders away and never comes back. Aiming or picking with the shaken camera, which makes shots miss. Using new random numbers each frame, which looks like noise at 60 fps and like a different effect at 144. Shipping without a way to turn it off, when it makes some players ill.

## In VR

Do NOT move the player's camera in VR: it is one of the most reliable ways to cause sickness. Shake the world object that was hit, the held weapon's visual, use controller haptics (plus headset haptics on devices that have them, such as PSVR2), audio, and at most a brief vignette pulse.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Math for Game Programmers: Juicing Your Cameras With Math](https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing) (Squirrel Eiserloh, 2016). Origin of the trauma model: shake = trauma² × noise, translational vs rotational shake, and why Perlin noise beats random offsets. Also covers smoothing and framing.
- [The Art of Screenshake](https://www.youtube.com/watch?v=AJdEqssNZ-U) (Jan Willem Nijman (Vlambeer), 2013). Shows shake as one of about 30 small feedback tweaks that change how a shooter feels, and how much is too much.
- [Bevy example: 2D screen shake](https://bevy.org/examples/camera/2d-screen-shake/) (Bevy contributors, 2025). Compact open-source implementation of the trauma model, explicitly derived from the Eiserloh talk.

Shipped games:

- **Dreamscaper**: Player hits freeze attacker and target for about 115 ms while effects and camera keep moving, eased in and out by a curve. Shake depends on the kind of attack, and the dodge is invincible from the start, for a generous time. [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4)
