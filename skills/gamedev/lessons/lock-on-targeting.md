# Lock-on targeting

Also called: lock-on, target lock, Z-targeting, target selection, target switching, soft lock, soft targeting, hard lock, combat camera, target framing, aim assist, strafe mode.

Choose the enemy the player meant, and keep the camera with them. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/lock-on-targeting/

## Symptoms

- lock-on picks the wrong enemy
- camera jumps when I switch targets
- lock on keeps dropping
- switching targets with the stick feels random
- camera spins when the enemy gets close
- cannot see other enemies while locked on
- attacks miss the enemy right in front of me

## Use it when

Third-person fights against one strong enemy or a few, where a camera must be steered while attacking: duels, action RPGs, large bosses. In crowd brawlers and top-down games, soft targeting that only turns attacks toward a likely enemy is often enough. In shooters, aim assist usually does this job.

## Not when

Don't add lock-on to fix attacks that miss a nearby enemy: rotating attacks toward a likely target (soft targeting) may be all that is needed. Don't add it to crowd combat without deciding how off-screen attackers are warned or held back. Don't copy range or weight numbers from another game, because they depend on attack reach, camera distance and enemy speed.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- acquire range and break range: who can be picked and when the lock is lost
- selection weights for stick, camera direction and distance: who is picked
- on-screen and line-of-sight filters: whether unseen enemies can be picked
- switch rule, screen direction or list order: whether a flick is predictable
- grace time behind cover: flicker against a stale lock
- camera turn speed and framing offset: comfort and what stays visible
- soft targeting on attacks: hits landing with no lock at all
- enemy attack rules while locked: how dangerous the narrow view is

## Targets and checks

Set up fixed scenes: two enemies at different distances, one behind the camera, one behind a pillar, one passing overhead, three in a row. Log the chosen target for each press and each flick and compare with the enemy a tester points to. Record the largest camera turn per frame while locked and while switching. Walk the target behind cover for longer and shorter than the grace time and check the lock drops and holds. Repeat with a mouse as well as a stick. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Separate three things and give each its own settings: selection, switching and camera. Selection: from enemies in range that are alive, visible and on screen, score stick direction, camera direction and distance, and take the best. Show a marker on the target. Keep the current target unless it dies, goes past a break range larger than the acquire range, or stays hidden for a short grace time. Switching: project candidates to the screen and take the nearest one in the direction of the right stick flick, then ignore the stick until it returns to center. Camera: blend toward framing player and target together, keep the player able to adjust height, and limit turn speed so a target passing behind does not whip the view. Decide what happens on target death (next best or release) and offer lock-on as a hold or a toggle.

- **Unity:** Query candidates with Physics.OverlapSphereNonAlloc, reject those outside Camera.WorldToViewportPoint bounds or blocked by a Physics.Linecast. Frame player and target with a Cinemachine Target Group and its Group Framing extension, with a weight and radius per member.
- **Unreal:** Gameplay Targeting System: a Targeting Preset runs selection, filtering and sorting tasks, immediately or async. Turn the controller's control rotation toward the target with RInterpTo, and check the spring arm's collision in tight rooms.
- **Godot:** Candidates from an Area3D with get_overlapping_bodies; screen test with Camera3D.is_position_in_frustum and unproject_position; occlusion with a ray query on PhysicsDirectSpaceState3D; SpringArm3D for the arm.

## Traps

Picking the nearest enemy even when it is behind the camera. Switching by walking a list sorted by distance, so the same flick goes left one time and right the next. Dropping the lock the instant a pillar crosses the view. Swinging the camera across half a turn in one frame. Locking the camera's height, so the player cannot look up at a ledge or a large enemy's head.

## In VR

Do not rotate the view toward a locked target in VR: turning the player's head for them causes sickness. Lock the aim or the character's facing, mark the target, and let the player turn.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Evolving Combat in 'God of War' for a New Perspective](https://www.youtube.com/watch?v=hE5tWF-Ou2k) (Mihir Sheth (Santa Monica Studio), 2019, Minutes 21 to 31). Target selection, camera assists and why lock-on was added late, from the team that wanted to ship without it.
- [Iwata Asks: Zelda: Ocarina of Time 3D, Let's Go to Toei Kyoto Studio Park!](https://iwataasks.nintendo.com/interviews/3ds/zelda-ocarina-of-time/1/2) (Nintendo, 2011). The original developers on where Z-targeting came from and why one flagged enemy helps with several.
- [Why Ghost Of Tsushima Doesn't Have A Lock-On Mechanic](https://www.gamespot.com/articles/why-ghost-of-tsushima-doesnt-have-a-lockon-mechani/1100-6479890/) (GameSpot, interview with Nate Fox (Sucker Punch), 2020). A studio's reason to leave lock-on out of group combat.
- [The Last of Us Part II: Accessibility features detailed](https://blog.playstation.com/2020/06/09/the-last-of-us-part-ii-accessibility-features-detailed) (Naughty Dog, 2020). Lock-on aim as an accessibility setting, with an option that moves to the next enemy by itself.
- [Gameplay Targeting System](https://dev.epicgames.com/documentation/unreal-engine/gameplay-targeting-system-in-unreal-engine) (Epic Games, 2026). Unreal's data-driven selection, filtering and sorting of targets.
- [Cinemachine Target Group](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineTargetGroup.html) (Unity, 2026). Framing two or more objects as one camera target, with weights and radii.
- [Lock-On Styles in Action Games](https://critpoints.net/2015/05/24/what-is-your-ideal-form-of-lock-on-in-action-games/) (Celia Wagar (CritPoints), 2015). Hard lock, soft lock and camera lock compared, and how a hard lock flattens movement.

Shipped games:

- **Half-Life: Alyx**: The gravity gloves add a lock-on step between selecting and pulling, each stage with its own sound, so the player and the game always agree on which object is coming. [VR Design Unpacked: The Incredible Details of 'Half-Life: Alyx'](https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/)
- **God of War (2018)**: Let only a few enemies attack at once, give each a zone it may stand in instead of one best spot, keep off-screen ones in the quadrant where they were last seen, point to them with arrows and push hit enemies back into view. [Evolving Combat in 'God of War' for a New Perspective](https://www.youtube.com/watch?v=hE5tWF-Ou2k)
