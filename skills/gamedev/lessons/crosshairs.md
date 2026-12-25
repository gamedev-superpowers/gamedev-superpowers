# Crosshairs

Also called: crosshair, reticle, dynamic crosshair, static crosshair, bloom, center dot, hit marker, hit confirm, crosshair outline, crosshair customization, contrast ratio.

A few pixels say where the shot goes, how wide it may land, and whether it did. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/crosshairs/

## Symptoms

- I lose my crosshair against bright walls and snow
- bullets land outside the crosshair
- the crosshair gap is wrong after zooming in
- the reticle is tiny on a 4K monitor
- I cannot tell whether my shots hit
- hit marker appears but the enemy takes no damage
- crosshair is on the enemy but the shot hits the wall beside me
- the crosshair jumps around and distracts me
- players get motion sick without a dot in the middle

## Use it when

Any game where the player points with the middle of the screen: guns, bows, grapples, or one key that uses whatever you look at. For that last one a small dot is enough. Hide the crosshair when the weapon's own sights do the aiming, or when not knowing exactly where a shot will go is part of the tension. In that case keep an optional dot for players who get sick without one.

## Not when

No gap that opens for decoration only. No color or lock cue on target where the shot can still easily miss, as with slow or dropping projectiles.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- gap formula: whether the reticle tells the truth about spread
- minimum gap: whether the aim point stays clear on accurate weapons
- line length and thickness: how fast it is found against how much it hides
- center dot: precision on small far targets
- outline: whether it reads on bright and dark places
- color: personal preference and color vision
- closing rate: whether players can time the next shot by eye
- color change on target: confirms aim, and misleads with slow projectiles
- hit and kill markers: what the player believes happened
- shape per weapon: knowing the gun in hand without looking away
- state icons for reload or blocked muzzle: fewer glances at the HUD

## Shipping bar

What a shipped version does that a first working version leaves out: VALORANT lets players keep several crosshair profiles, switch between them and pass them to each other as codes.

Signs of the first-try version, to look for in a render or a run:
- One fixed crosshair with no settings
- A thin white cross that disappears on bright walls
- Shots landing well outside the gap after zooming

From [VALORANT Patch Notes 4.05](https://playvalorant.com/en-gb/news/game-updates/valorant-patch-notes-4-05/).

## Targets and checks

Fire 100 shots standing and 100 moving at a wall and overlay the holes on a capture of the crosshair: they should fall inside the circle that touches the inner ends of the lines. Repeat zoomed and at a second resolution. Move the reticle over white, black and middle gray and check that one of its two tones reads on each. With 150 ms of added lag, check that no hit marker appears for a shot the server rejects. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Draw the crosshair in UI space at the exact screen center as four short lines and an optional dot, each a light core with a dark outline. Every frame set the gap from the same spread value the weapon fires with: pixels = screen_height / 2 * tan(half_angle) / tan(vertical_fov / 2), never below a minimum. Our own starting values on a screen 1080 pixels tall, scaled with its height: a minimum gap of 4 pixels and an outline of 1. Open it the moment spread grows and close it at the weapon's recovery rate. Draw the tracer and a small impact spark at once. Show a hit marker only when the authority confirms the hit, with another shape for a kill. Put color, size, thickness, outline, dot and off in the settings. Mark the crosshair when the path from the muzzle to the aim point is blocked.

- **Unity:** Draw it on a Canvas in Screen Space - Overlay, or with UI Toolkit. Camera.fieldOfView is the vertical angle and Screen.height the pixel height; divide by the canvas scaleFactor if a Canvas Scaler is in use.
- **Unreal:** Use a UMG widget anchored at the center, or draw in AHUD::DrawHUD. The camera's Field Of View is horizontal, so use the viewport width in the formula, and divide UMG sizes by the viewport scale.
- **Godot:** A Control at the center that overrides _draw() and calls queue_redraw() when the gap changes. Camera3D.fov is vertical with the default keep_aspect, KEEP_HEIGHT.

## Traps

A gap animated for looks that does not match the shot cone. A gap in fixed pixels, which lies as soon as the field of view or resolution changes. A thin single color with no outline. A crosshair resting on an enemy while the barrel is blocked by the corner beside you, with nothing that says so. A color change on target for an arrow that will drop short. A hit marker for a hit that the server then rejects. No setting to change color and size, or to turn it off.

## In VR

Do not pin a crosshair to the screen: each eye sees it at a different place than the target. Draw it in the world at the depth of what it points at, or use sights on the held weapon.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [(UX Design) Methodology of keeping cross-hair design on track](https://www.gamedeveloper.com/design/-ux-design-methodology-of-keeping-cross-hair-design-on-track) (Sisi Yuan). One pass over shapes per weapon, states, hit feedback, blocked muzzles and when a target cue misleads.
- [VALORANT Patch Notes 3.03](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-3-03) (Riot Games, Crosshair Settings). Which crosshair settings a competitive shooter added for its players.
- [VALORANT Patch Notes 4.05](https://playvalorant.com/en-gb/news/game-updates/valorant-patch-notes-4-05/) (Riot Games). Crosshairs as something to export and import with a code.
- [The State of Hit Registration](https://playvalorant.com/en-us/news/dev/the-state-of-hit-registration/) (Kevin Lee (Riot Games), 2020). What the screen may show before the server answers, and what has to wait.
- [Quake III Arena source: cg_draw.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/cgame/cg_draw.c) (id Software, 2005, CG_DrawCrosshair). A whole crosshair in one short function: off switch, shape choice, size and position.
- [Calculate the size of the frustum at a distance](https://docs.unity3d.com/Manual/FrustumSizeAtDistance.html) (Unity Technologies). The field of view formula behind turning a spread angle into pixels.
- [Understanding Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) (W3C). The contrast formula, and the 3:1 floor for a graphic that carries information.
- [Provide a choice of cursor / crosshair colours / designs](https://gameaccessibilityguidelines.com/provide-a-choice-of-cursor-crosshair-colours-designs/) (Game Accessibility Guidelines). Why one fixed design fails some players, whatever the color.
- [The Last of Us Part II: Accessibility features detailed](https://blog.playstation.com/2020/06/09/the-last-of-us-part-ii-accessibility-features-detailed) (Naughty Dog, 2020, Persistent Center Dot). A center dot offered against motion sickness, with when it hides.
- [VALORANT Patch Notes 1.07](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-1-07/) (Riot Games, 2020, Hit Impact VFX Update). How one shooter split the instant spark, which is a guess, from the hit effect the server confirms.
