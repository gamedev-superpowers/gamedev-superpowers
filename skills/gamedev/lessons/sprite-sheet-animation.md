# Sprite sheet animation

Also called: flipbook, frame animation, AnimatedSprite2D, SpriteFrames, Paper2D Flipbook, SubUV, Texture Sheet Animation, animation frames, cell animation, sprite animation, hframes vframes, run cycle.

Show drawings one after another from one image. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/sprite-sheet-animation/

## Symptoms

- animation speed changes with frame rate
- wrong frame shown at sheet edges
- frames bleed into each other

## Use it when

Use it for 2D characters, effects and animated icons. Pixel art usually looks best at 8 to 12 drawings a second, and smoke or fire at 24 or more. Use a skeleton when a character has many outfits or must aim in any direction, since every change would mean redrawing everything.

## Not when

Do not use flipbook frames for a character with many outfits or one that must aim in any direction; a 2D skeleton avoids redrawing every combination. Do not write your own animator when the engine has one (AnimatedSprite2D, Animator, Paper2D flipbook): use it and check that its speed comes from a clock. Do not give pixel art 24 or more drawings per second; 8 to 12 usually looks better. It does not apply to 3D characters.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Key poses and their silhouettes
- Hold time of each frame, which sets weight and response
- Where extra frames go: anticipation and recovery or the strike itself
- Smears, trails and effects around the strike
- Pivot and frame size, which decide whether the sprite jitters
- Scaling and camera: integer scale, pixel snapping and filtering
- Sheet packing: trimming, padding and bleeding

## Shipping bar

What a shipped version does that a first working version leaves out: Dead Cells' animations are posed on a simple 3D model, rendered very small without antialiasing with a normal map and a basic toon shader, and exported frame by frame. An attack is first timed with as few key poses as work, pose to pose; extra frames are added before or after the keys and never between them, and effects carry the sense of movement and impact. Because timing lives in keys, a weapon can be retimed for gameplay in minutes.

Signs of the first-try version, to look for in a render or a run:
- An attack's extra frames sit between the key poses and soften the strike
- The swing has no effect, so the hit reads only from the character's pose
- Gameplay timing is changed by scaling playback speed and the motion turns mushy
- Edges of a downscaled render are blurred by antialiasing
- Single pixels flicker from frame to frame

From [Art Design Deep Dive: Using a 3D pipeline for 2D animation in Dead Cells](https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-).

## Targets and checks

Log the cell index against time at simulated refresh rates of 30, 60 and 144 Hz for 2 s and assert the cell at time t is floor(t * rate) modulo the cell count at every rate. Assert one loop takes cells / rate seconds within one frame. Switch animation and assert it starts at cell 0. Inject a 100 ms hitch and assert a footstep event still fires exactly once per loop. Overlay all cells in one screenshot and check the feet stay within 1 px of each other and no neighbour pixels leak in at 1.5x scale. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep the elapsed time and compute the cell as floor(time * rate) modulo the number of cells. Turn that into a column and a row, and draw that rectangle. Start at 12 drawings per second for a character. Store the rate, the loop setting and any events, such as a footstep, with the animation and not in code. Fire an event when its time lies between the previous and the current time, also across the loop point, so a slow frame cannot skip it. Set the time to 0 when the animation changes, and report the end of a one-shot once.

- **Unity:** Slice in the Sprite Editor, drag the sprites into the scene to make an AnimationClip; in VFX/particles use Texture Sheet Animation.
- **Unreal:** Paper2D Flipbooks; for particles, Niagara SubUV with SubImage Index.
- **Godot:** AnimatedSprite2D + SpriteFrames, or Sprite2D hframes/vframes with frame driven by AnimationPlayer.

## Traps

Advancing one cell per frame drawn. Not resetting the time when the animation changes, so an attack starts in the middle. Placing the character differently in each cell, which makes them jitter; line up the feet. Leaving no gap between cells, so a hand from the next drawing appears. Firing a footstep by checking for an exact cell that a slow frame can skip.

## In VR

Sprite characters look like cardboard in stereo. Flipbooks still work well for distant VFX (fire, smoke, explosions) on particles.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [What is a sprite sheet?](https://www.codeandweb.com/what-is-a-sprite-sheet) (CodeAndWeb, 2024). Short visual explanation of sheets vs atlases, trimming and why sheets save memory and draw calls.
- [Unity Manual — Sprite Editor: slicing](https://docs.unity3d.com/Manual/sprite/sprite-editor/use-editor.html) (Unity, 2024). Grid and automatic slicing with pivot settings.
- [The Animator's Survival Kit](https://en.wikipedia.org/wiki/The_Animator%27s_Survival_Kit) (Richard Williams, 2001, Timing and spacing; Walks; Runs). The poses of a walk and a run (contact, down, passing, up), and why 12 drawings per second still read as smooth.
- [Art Design Deep Dive: Using a 3D pipeline for 2D animation in Dead Cells](https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-) (Thomas Vasseur (Motion Twin), 2018). How a shipped game timed its attack sprites: few key poses, extra frames only around them, and effects for the impact.
- [Game Design Deep Dive: Creating the striking pixel art of Crawl](https://www.gamedeveloper.com/design/game-design-deep-dive-creating-the-striking-pixel-art-of-i-crawl-i-) (Barney Cumming (Powerhoof), 2017). How tiny sprites get strong animation: key poses first, and in-betweens that are mostly copies of the pose before or after.

Shipped games:

- **Dead Cells**: Model the character roughly in 3D, animate it from key poses, and let a small in-house tool render it at about 50 pixels tall without antialiasing, exporting each frame as a PNG with a normal map for a toon shader. Retiming an attack means moving keys, and new monsters reuse old parts. [Art Design Deep Dive: Using a 3D pipeline for 2D animation in Dead Cells](https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-)
- **Prince of Persia**: When there is no room for new art, ask what one instruction can make out of art you already loaded. [How Prince of Persia Defeated Apple II's Memory Limitations](https://www.youtube.com/watch?v=sw0VfmXKq54)
- **Cuphead**: Play the fight with block art first, lock attack timing while the drawings are rough, make each wind-up change shape, color and perspective, and play 24 fps drawings inside a 60 fps game. [Cuphead's Animation Process and Philosophy](https://www.youtube.com/watch?v=RmGb-jU3uVQ)
- **Mark of the Ninja**: Draw the poses by hand, then cut them into separate pieces that are reused and tweened, so new animation costs little memory and little cleanup. [2D Animation at Klei Entertainment](https://www.youtube.com/watch?v=8_KBjd0iaCU)
- **NBA Jam**: A hidden modifier based on the score difference raised the odds for the trailing side and lowered them for the leader, in shots, steals, blocks, rebounds and more, to keep games close enough to pay for another period. [Classic Game Postmortem: NBA Jam](https://www.youtube.com/watch?v=Dp3Os2kk6V4)
