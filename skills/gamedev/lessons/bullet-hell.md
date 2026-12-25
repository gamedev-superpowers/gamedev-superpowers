# Bullet hell

Also called: bullet hell, danmaku, shmup, shoot 'em up, curtain fire, bullet patterns, grazing, micrododging, how to make a game like Touhou.

A screen full of shots, a ship that can be hit in one small spot, and a way through. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/bullet-hell/

## Symptoms

- dodging feels unfair
- I died and never saw the bullet
- there is no way through this pattern
- bullets disappear into the background
- the patterns look like random noise
- frame rate drops when the screen fills with bullets
- the ship feels slippery or sluggish
- standing in one spot beats the boss
- hard mode is just a solid wall

## Use it when

It fits short runs that players repeat, where the pleasure is moving with precision: a top-down shooter, a boss phase, one attack in an action game. Skip it when the eyes belong somewhere else, on a crosshair or a ledge, or when your character is big, slow and unable to turn at once. On a phone the finger covers the ship unless you steer it from below.

## Not when

Don't use it when the player must watch a crosshair or a platform, or when the character turns slowly or carries momentum. Don't add bullets once the gap is gone. Don't put random shots into a pattern that is meant to be learned. Don't let effects, pickups or score popups cover enemy shots.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- hurtbox radius: how narrow a gap can be
- bullet speed: reaction time and how many stay on screen
- bullet count and interval: width of the gaps
- aimed or fixed angle: whether the player can steer the pattern
- ship speed and focus speed: reach against precision
- size of the play area: room to move and room to fill
- contrast and draw order: whether a shot is seen at all
- spawn delay and warning: whether a shot can be expected
- bombs, lives and invincibility after death: what one mistake costs
- how long enemies survive: how much fire builds up

## Shipping bar

What a shipped version does that a first working version leaves out: Exit the Gungeon shrank the hitboxes of players and enemy bullets so that its denser boss patterns can overlap more before a hit counts, and tests hits with a circle in the middle of each projectile.

Signs of the first-try version, to look for in a render or a run:
- the whole ship sprite can be hit
- bullets vanish against bright backgrounds or explosions
- every attack is the same ring with a higher count

From [Building Enter the Gungeon's dungeon-climbing spin-off Exit the Gungeon](https://www.gamedeveloper.com/design/building-i-enter-the-gungeon-i-s-dungeon-climbing-spin-off-i-exit-the-gungeon-i-).

## Targets and checks

Turn on the hitbox view and replay every pattern. Record one run through each without bombs. Hold still in many spots and confirm that each one dies sooner or later. Log every death with the shot that caused it and how long it had been visible. Count live bullets and frame time at the densest moment on the weakest target machine. Watch a recording in grayscale: the bullets should still stand out. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a top-down bullet hell on one screen. The ship has no acceleration, normalized diagonals, a focus button at two thirds of normal speed and a round hurtbox of 3 px radius inside a 32 px sprite, drawn as a dot. Bullets live in a preallocated pool as plain positions and velocities, and collide only with the ship. Patterns are data: emitter, count, spread, speed, interval, and aimed, fixed or random angle. Draw enemy bullets over everything except the hurtbox dot, bright core against a dark rim, over a dim background. Start values at 480x640: bullet radius 5 px, rings of 36 at 120 px per second, an aimed three-way shot every 0.6 s, pool of 2000. On death clear enemy bullets and give 2 s of invincibility. Add a hitbox view and a pattern sandbox.

- **Unity:** Bullets as arrays of structs updated in a job with Burst, drawn with Graphics.RenderMeshInstanced in batches (511 instances per call by default), and a distance check against the ship in place of a collider per bullet.
- **Unreal:** A C++ manager that updates bullet arrays and draws them through an Instanced Static Mesh component or Niagara, with its own distance check against the ship.
- **Godot:** MultiMeshInstance2D or the RenderingServer to draw, PhysicsServer2D or a plain distance check for hits, and no node per bullet.

## Traps

Using the outline of the sprite as the hitbox. Giving the ship weight, so it drifts after you let go. Letting diagonal movement run faster. Spawning a shot on top of the player. Drawing explosions or pickups over enemy bullets. Scattering single random shots through a tidy pattern. Making a fight harder by adding bullets until no gap is left.

## Build it in this order

1. A ship that starts and stops at once, with a slow button and its hit dot drawn. Done when testers can stop on a mark.
2. One enemy that fires a ring of 36, the hit test, and a key that shows every hit area. Done when testers slip between two shots that look too close.
3. An aimed stream. Done when testers find out that they can lead it.
4. The ring and the stream together. Done when you have recorded yourself getting through.
5. A boss with three attacks of about twenty seconds each and a quick restart. Done when testers can say which shot killed them.
6. Bullet colors, a quiet background, explosions under the shots, then more attacks.

## In VR

Bullets in depth are much harder to judge than on a flat screen: make them slow, large and few, mark the one small point that can be hit, usually near the head, and give a sound for anything from behind.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Boghog's bullet hell shmup 101](https://shmups.wiki/library/Boghog's_bullet_hell_shmup_101) (Boghog, Movement, Bullet patterns). The whole craft in one page: movement, the focus shot, visibility, pattern types and how stages are laid out.
- [Sparen's Danmaku Design Studio - Guide A4](https://sparen.github.io/ph3tutorials/ddsga4.html) (Sparen). Moving diagrams of what speed, timing and walls do to a pattern, and why more bullets may not be harder.
- [Building Enter the Gungeon's dungeon-climbing spin-off Exit the Gungeon](https://www.gamedeveloper.com/design/building-i-enter-the-gungeon-i-s-dungeon-climbing-spin-off-i-exit-the-gungeon-i-) (Game Developer, with Dave Crooks (Dodge Roll)). A studio explains why it shrank hitboxes and swapped pixel-exact hit tests for circles.
- [Cave Shooting History Interview Extravaganza!](https://shmups.system11.org/viewtopic.php?p=803656) (Cave developers, translated by blackoak, 2010, The Tanaka interview and the notes on DoDonPachi). The people behind DoDonPachi and its successors on dodging, difficulty and keeping bullets visible.
- [Interview with Sunny Tam — The Mind Behind Danmaku Unlimited 3 and Maestro of Modern Bullet Hell](https://www.gameskinny.com/culture/interview-with-sunny-tam-the-mind-behind-danmaku-unlimited-3-and-maestro-of-modern-bullet-hell/) (GameSkinny, interview with Sunny Tam, 2017). How to make the genre easier for new players without thinning out the screen.
- [The 1-Pixel Collision Box](https://www.gamedeveloper.com/design/the-1-pixel-collision-box) (Radek Koncewicz). A short account of why screens full of shots forced the hittable area to shrink.
