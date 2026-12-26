# Aim assist

Also called: aim assist, aim friction, sticky aim, aim slowdown, rotational aim assist, magnetism, bullet magnetism, auto-aim, aim snapping, input-based matchmaking, crossplay, controller vs mouse.

Help the thumb enough to hit, and little enough that the kill still feels earned. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/aim-assist/

## Symptoms

- controller players cannot hit moving enemies
- the crosshair sticks to enemies I am not aiming at
- aim assist drags me off the target I wanted
- it feels like the game aims for me
- mouse players say controller players have an aimbot
- aim assist works through walls
- the aim keeps following a dead enemy
- assist is too strong up close and useless far away
- aim assist stays on when I switch to the mouse

## Use it when

Any game where a stick or a touch screen aims at things that move: shooters, action games, vehicle turrets. Leave it off for a mouse. A slow game with big targets needs no assist, only a good response curve. In a ranked game that mixes inputs, decide first whether to match players by input instead.

## Not when

No assist for mouse play. Do not use it to hide a bad dead zone, response curve, sensitivity or input delay: fix those first. Do not ship one strength for every weapon and range. Do not mix inputs in ranked play without measuring who wins.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- friction strength: how easy it is to stay on a target
- tracking strength: how much of a strafe the game follows for you
- shot bend angle: which near misses count
- zone size: how early help starts
- target choice and stickiness: whose aim gets helped
- activation rule: whether a resting stick gets help
- reaction delay: how fast tracking follows a change of direction
- falloff with range: close fights against long ones
- strength per weapon: which weapons the assist carries
- stick feel (dead zone, curve, sensitivity): how much help is needed at all
- target size, speed and time to kill: difficulty with no assist
- matchmaking by input: who meets whom

## Shipping bar

What a shipped version does that a first working version leaves out: Full tracking strength only while the aim stick follows the target, a reduced minimum otherwise, and a strength that changes with range.

Signs of the first-try version, to look for in a render or a run:
- Assist turns the view while the stick rests
- The same cone angle at every distance
- Assist through walls or on dead enemies

From [Call of Duty: Black Ops 7 Preseason Patch Notes](https://www.callofduty.com/patchnotes/2025/11/call-of-duty-black-ops-7-preseason-patch-notes).

## Targets and checks

Replay recorded stick input against scripted targets with assist on and off: hits rise and stay well under all of them. With the stick at rest the view must not move, whatever the target does. Put a target behind a wall: no assist. Cross two targets and check which one is held. Move the mouse during a fight and confirm the assist weight drops to zero. In playtests compare hit rate and win rate by input device and by range. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add aim assist for stick input only, as three parts with separate strengths: friction (scale the turn rate down near a target), tracking (add part of the target's angular motion to the view, only while the player moves a stick) and shot bending at fire time. Pick one target: hostile, alive, visible, in range, closest to the crosshair by angle, and keep it until another is clearly closer. Make the zone 1.5 times the target's angular radius, so it covers the same space around the target at every range. These are our own starting values, to tune in playtests: friction 0.4 at the center, tracking 0.3, and at most 1 degree of bend, only for shots already inside the zone. Drop all three the moment mouse input arrives, give stick players a strength slider, and log the assist weight with each shot.

- **Unity:** Unity has no built-in aim assist. Compute it where look input is read: keep a registry of targets, check sight with Physics.Raycast, and scale or add to the stick's turn rate before applying it. Gate it on PlayerInput.currentControlScheme.
- **Unreal:** Write it as an Enhanced Input modifier on the look action, which is how the Lyra sample applies aim assist, or in the PlayerController's look handling. Trace to the target for sight, and gate on the current input type from the Common Input subsystem.
- **Godot:** Do it in the script that turns the camera from Input.get_vector: keep enemies in a group, compare each angle from the Camera3D's forward, cast a ray with PhysicsDirectSpaceState3D.intersect_ray for sight, and remember whether the last event was an InputEventMouseMotion or an InputEventJoypadMotion beyond the dead zone, because a resting stick can send small events.

## Traps

One cone angle at every distance, or a fixed margin around the target. Both help far targets far more than near ones. Turning the view while the stick rests. Holding on to a dead or hidden enemy. Jumping between two targets that cross. Assist that stays on after the player picks up the mouse. Using it to cover a bad dead zone or a slow frame.

## In VR

Never turn a headset view toward a target. If help is needed, widen the hit volume or bend the projectile slightly, keeping it mild because the player can see where the hand points.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Why not just use thumbsticks?](https://gyrowiki.jibbsmart.com/blog:why-not-just-use-thumbsticks) (Jibb Smart, 2019). Why sticks need help at all, with a readable account of what Insomniac's aim assist did and what it costs.
- [Techniques for Building Aim Assist in Console Shooters](https://www.gdcvault.com/play/1017942/Techniques-for-Building-Aim-Assist) (Nick Weihs (Insomniac Games), 2013). The aiming systems of Resistance 3, from camera acceleration to friction. We have read the session summary and the first source's account of the talk, not the talk itself.
- [Everything I Learned About Dual-Stick Shooter Controls](https://gamedeveloper.com/design/everything-i-learned-about-dual-stick-shooter-controls) (Mark Venturelli). Sticky aim and auto-aim tried one after another in a twin-stick shooter, including the hidden version that failed.
- [I Shot You First: Networking the Gameplay of HALO: REACH](https://www.youtube.com/watch?v=h47zZrqjgLc) (David Aldridge (Bungie), 2011, 93:39 to 95:09). How an assisted shot survives the network: send it relative to the target, not as a direction in the world.
- [Apex Legends™: Shockwave Patch Notes](https://www.ea.com/games/apex-legends/news/shockwave-patch-notes) (Respawn Entertainment, 2024, Aim Assist). Real cuts per platform, with the studio's note on why.
- [Call of Duty: Black Ops 7 Preseason Patch Notes](https://www.callofduty.com/patchnotes/2025/11/call-of-duty-black-ops-7-preseason-patch-notes) (Treyarch, Activision, 2025, Aim Assist). A studio's own account of who wins at which range, and the rule that the aim stick must follow the target.
- [Fortnite dev explains v31.20's aim assist nerfs](https://www.dexerto.com/fortnite/fortnite-dev-explains-v31-20s-aim-assist-nerfs-reveals-theres-more-to-come-2902192/) (Dexerto, 2024). Assist that waits as long as a person would before it follows a change.
- [Vanguard x VALORANT](https://www.riotgames.com/en/news/vanguard-x-valorant) (Riot Games, Vanguard x Console). Why console aim assist plus a mouse is a cheat worth hunting, and why crossplay with PC was left out.
