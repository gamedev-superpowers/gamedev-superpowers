# Damage numbers and hit markers

Also called: damage numbers, floating combat text, hit marker, hitmarker, hit confirmation, hit sound, critical hit feedback, stacking damage numbers, weak point, damage resistance indicator, scrolling combat text.

Say that it hit, how hard it hit, and why it was weaker this time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/damage-numbers-and-hit-markers/

## Symptoms

- players can't tell if their shots are hitting
- damage numbers cover the whole screen
- players don't know the enemy has armor
- why did my attack do less damage
- the hit marker sound is annoying
- critical hits don't feel any different
- damage numbers drop the frame rate
- players think the weapon is broken when the enemy is immune

## Use it when

Numbers when players pick gear or builds and want to compare them. Markers and hit sounds when the target is far, small or buried in effects, and in player-against-player games, where knowing that a shot landed matters. Leave them out when every hit visibly changes the target and one or two hits decide it.

## Not when

Do not add numbers to a horror, stealth or grounded game where the body can show the damage, or where one hit kills. Do not confirm hits through walls in competitive play, because it gives away positions. Do not add more feedback when the real complaint is that the damage values are too close to feel different.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- hit sound: whether landing is noticed without looking
- target reaction: strength of a hit carried with no interface
- marker shape at the crosshair: telling outcomes apart
- one number per hit or a running total: detail against clutter
- stack window: how long a burst stays one total
- which hits get emphasis: what players learn to chase
- number length and format: whether large values can be read
- spawn offset and cap: overlap in crowds
- timing against server confirmation: whether players trust the cue
- damage values and formula: whether two hits differ enough to matter

## Shipping bar

What a shipped version does that a first working version leaves out: Diablo III offers abbreviated figures and turns a number orange only when it beats the last orange one, lowers that threshold every second, ignores the first big hits to calibrate and resets after a pause in combat.

Signs of the first-try version, to look for in a render or a run:
- Every hit looks and sounds the same
- The critical color shows on most of the numbers
- Numbers pile up on a single point

From [Engineering Diablo III's Damage Numbers](https://news.blizzard.com/en-us/article/19996041/engineering-diablo-iiis-damage-numbers).

## Targets and checks

With the HUD hidden, ask a tester whether a shot landed and whether it was armored or on a weak point. Capture the busiest fight, count live numbers and check that none covers the crosshair or a wind-up. Profile the frame where an explosion hits the largest crowd. Check normal against critical in grayscale. With 150 ms of added latency, check that no marker, hit sound or number appears for a shot the server rejects. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List the outcomes a hit can have (normal, weak point, armored or resisted, immune, kill) and give each its own sound and marker shape, with color as an extra cue. Offline, play the cue on the frame of the hit. In multiplayer, predict only the tracer, sparks and blood, and let markers, hit sounds, numbers and kills wait for the server. Limit how often a sound restarts for fast weapons. For numbers, keep one running total per target and kind, add hits that arrive within about 0.7 s, then let it rise and fade. Pool the labels, offset each kind so they do not cover each other, cap how many live at once and keep them off the crosshair. Emphasize only hits that are large compared with the player's recent ones. Offer numbers off, stacked or per hit, and a volume for hit sounds.

- **Unity:** Pooled TextMesh Pro or UI labels (UnityEngine.Pool.ObjectPool), positioned with Camera.WorldToScreenPoint. For hundreds at once, draw digits from a sprite sheet with a Particle System instead of generating a text mesh per number.
- **Unreal:** A Niagara system reading a digit texture atlas for large counts, or pooled UMG widgets placed with Project World Location to Widget Position. Cap hit sounds with a Sound Concurrency asset.
- **Godot:** Label3D with billboard enabled, or pooled Labels placed with Camera3D.unproject_position and animated with a Tween. Cap overlapping hit sounds with max_polyphony on the AudioStreamPlayer.

## Traps

A number for every tick of a burning effect. Numbers born on the same pixel, piling into a blot. Critical hits marked by color alone, so some players cannot see them. The same sound for flesh and armor. Numbers across the crosshair or over an attack wind-up. A marker or a kill sound for a shot that the server then rejects. No way to turn any of it off.

## In VR

Float numbers at the target's depth with a size set by viewing angle, never pinned to the view. Add a controller pulse for hits and a stronger one for weak points.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Engineering Diablo III's Damage Numbers](https://news.blizzard.com/en-us/article/19996041/engineering-diablo-iiis-damage-numbers) (Blizzard Entertainment, 2016). The makers on unreadable numbers, the exact rules for highlighting big hits and why the highlight is a color.
- [Slaying Monsters](https://monsterhunternow.com/howtoplay/tips-slay-monster) (Monster Hunter Now, Damage Number Colors). A small color code that teaches players why one hit was worth more than another.
- [Overwatch's hit sound effect is apparently powered by beer](https://www.pcgamer.com/overwatchs-hit-sound-effect-is-apparently-powered-by-beer/) (PC Gamer, 2016). Quotes the game's source book on what a hit confirmation sound has to do.
- [Overwatch Gameplay Architecture and Netcode](https://www.youtube.com/watch?v=W3aieHjyNvw) (Timothy Ford (Blizzard), 2017, Minutes 39 to 42). Slow motion clips of a shot that drew blood and got no hit-pip, because the server refused it.
- [How to change damage numbers in Apex Legends](https://shacknews.com/article/110042/how-to-change-damage-numbers-in-apex-legends) (Shacknews). The four number modes of a shipped shooter: off, stacking, floating and both.
- [Arc Raiders' studio founder is an enemy health bar hater](https://www.gamesradar.com/games/battle-royale/arc-raiders-studio-founder-is-an-enemy-health-bar-hater-saying-they-turn-games-into-an-excel-sheet-and-immersion-is-better-than-answers-served-on-a-silver-platter) (GamesRadar+, interview with Stefan Strandberg (Embark Studios)). The case for letting the target, its sound and its effects carry the damage.
- [Hit markers are an FPS crutch](https://www.pcgamer.com/games/fps/hit-markers-are-an-fps-crutch/) (Morgan Park). A critic on where a hit marker earns its place and where the enemy's reaction does the job.
- [Optimizing Deep Rock Galactic Survivor for mobile](https://unity.com/blog/optimizing-deep-rock-galactic-survivor-for-mobile) (Unity, interview with Marcus Ekelund and Fredrik Åkerblom (Piktiv), 2026). Why text objects for damage numbers broke down with a thousand enemies, and what replaced them.
