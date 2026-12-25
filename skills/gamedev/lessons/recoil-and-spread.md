# Recoil and spread

Also called: recoil, spray pattern, recoil pattern, spread, bloom, accuracy cone, first-shot accuracy, recoil recovery, recoil compensation, visual recoil, view punch, gunplay, burst fire, tap firing.

Decide which misses are the player's fault and which are the gun's. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/recoil-and-spread/

## Symptoms

- my shots miss when the crosshair is on them
- the gun feels random
- recoil is impossible to control
- spraying is always better than tapping
- guns feel weak and have no kick
- holding the trigger is a laser beam, every bullet lands on the same spot
- players complain about bloom
- visual recoil makes aiming unpleasant

## Use it when

Automatic and repeating weapons where players choose between tapping, bursting and holding the trigger. Single shots with a long pause, arcade shooters and most single-player power fantasies need far less: a kick you can see, and accurate shots.

## Not when

Don't add recoil or spread when the complaint is weak feedback: sound, muzzle flash, hit reaction or a visual kick may be what is missing. Don't use learnable patterns where players cannot practice them or where the game is not about aim. Don't copy another game's values, which depend on fire rate, time to kill, range and input device.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- kick per shot, vertical and horizontal: how hard the aim is to hold
- pattern or random kick: whether practice helps
- spread per shot and maximum: how long a spray stays useful
- first-shot spread: the weapon's real range
- recovery delay and rate: tap and burst rhythm
- movement and stance penalties: whether to stop before shooting
- visual-only kick: how violent it looks without changing hits
- aim assist on controller: what recoil costs there
- time to kill and fire rate: how many shots recoil gets to act on

## Targets and checks

Fire 100 full magazines at a wall from a fixed pose and overlay the hits: the pattern should be visible and the scatter around it match the cone. Repeat first shots and measure the miss rate at the weapon's intended range. Time how long until spread and aim return to rest and compare tapping, bursting and holding by damage per second on a target at three ranges. Have players spray before and after ten minutes of practice and compare hits. Check the crosshair covers the logged directions. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Split what moves a shot into four values per weapon and keep them separate: aim kick (a table per shot, deterministic), spread cone (random), recovery (delay and rate for each), and visual-only kick (camera and weapon model). Give the first shot of a burst its own spread value. Add movement and stance penalties to the cone, not to the pattern. Draw the crosshair so its size shows the real cone. Make visual kick agree with the real aim in direction, or document how much of it the crosshair follows. Seed the random scatter from the shot so server and client agree. Store every number in data and log each shot's intended and actual direction.

- **Unity:** A ScriptableObject per weapon with an array of kick offsets and AnimationCurves for spread and recovery; apply kick to the look rotation and scatter the ray with Random.insideUnitCircle from a seeded System.Random for networking.
- **Unreal:** Curve assets for spread and recovery; apply kick with AddControllerPitchInput and AddControllerYawInput; scatter with FMath::VRandCone using a FRandomStream.
- **Godot:** A Resource per weapon with a PackedVector2Array pattern and Curve resources; rotate the Camera3D and scatter with a seeded RandomNumberGenerator.

## Traps

Shaking the screen or the gun model in a way that does not match where the bullets go. Giving the first shot of a precise weapon a cone the player cannot see. Random horizontal kick so large that no practice helps. Recovery so slow that tapping is never worth it, or so fast that it always is. Balancing recoil with a mouse only and shipping on a controller.

## In VR

Never move the player's view for recoil in VR. Kick the weapon model in the hand, add haptics, and let spread or the kicked weapon's direction carry the penalty.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Weapon Recoil Overhaul](https://www.ubisoft.com/en-us/game/rainbow-six/siege/news-updates/1k3EGuOGxKxe6mhOlFBhbj/weapon-recoil-overhaul) (Ubisoft, Rainbow Six Siege, 2017). A shipped rebuild from random to exact patterns, with the sight-alignment bug that forced it and the weapon families.
- [Rainbow Six Siege's scrappy recoil system is getting revamped again](https://pcgamer.com/rainbow-six-sieges-scrappy-recoil-system-is-getting-revamped-again) (PC Gamer, 2018). Reports Ubisoft's later post moving away from predictable patterns.
- [VALORANT Patch Notes 6.11](https://wiki.playvalorant.com/en-us/Patch_Notes/6.11) (Riot Games, VALORANT Wiki, 2023). How a pull toward the center of the cone worked against the intent for shots on the move.
- [VALORANT Patch Notes 13.01](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-13-01/) (Riot Games, 2026). Recovery, spread and recoil tuned separately on the shots after the first.
- [Actual vs Visual Recoil](https://davidbdurst.com/blog/csknow_recoil.html) (David Durst, 2022). A measured look at CS:GO's fixed patterns and why the crosshair shows only part of them.
- [g_weapon.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_weapon.c) (id Software, 2005). Random spread on a hitscan weapon in shipped code.
- [Modern Warfare 4 developer breaks down the most advanced weapon simulation in Call of Duty history](https://www.techradar.com/gaming/consoles-pc/modern-warfare-4-developer-breaks-down-the-most-advanced-weapon-simulation-in-call-of-duty-history-we-want-them-to-feel-like-real-weapons-but-they-shouldnt-feel-frustrating) (TechRadar, interview with Joe Cecot (Infinity Ward), 2026). A studio on visual recoil that made guns look strong and made the game less responsive.
