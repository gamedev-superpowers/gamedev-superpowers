# Color harmony, temperature and saturation budgets

Also called: color palette, color harmony, color scheme, complementary colors, analogous colors, triadic, color temperature, warm and cool, saturation, chroma, OKLCh, gamut mask, art style, visual style, saturation budget, accent color, muted palette.

Pick a few hues, keep them quiet, and spend vivid color where you want the eye. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/color-harmony-and-saturation-budgets/

## Symptoms

- the game looks garish
- colors clash
- assets from different packs do not match
- everything on screen is competing for attention
- I cannot find a color palette for my game
- garish
- oversaturated
- pickup is not visible

## Use it when

While you are still looking for your game's visual style, before producing assets in bulk, and again whenever you combine asset packs from different artists. It also helps when screenshots look garish or players cannot tell a pickup from a decoration. If a target is hard to see even in grayscale, fix its lightness first with the color and value hierarchy lesson.

## Not when

Do not mute a game whose identity is saturated color (candy puzzle, arcade neon, party game); there, separate signals by lightness, size, outline or motion instead. Do not recolor finished art to fit a wheel template when players already read the scene. If the target also fails in grayscale, use color-value-hierarchy first, because hue cannot carry the signal alone.

## Targets and checks

Capture ten gameplay screenshots plus a mask of signal objects. Convert to OKLab and log the share of non-signal pixels with chroma of 0.10 or more: start with a target below 10%, and record before and after. Log the circular hue distance between the signal and the chroma-weighted mean hue of each background layer: at least 60°. Repeat after post-processing, since bloom and grading move both numbers. Then view the captures in grayscale and with color-vision-deficiency simulation; every vital signal must still be identifiable. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define the palette as data before editing assets: one key hue, one or two supporting hues from a named harmony (analogous, complementary, split complementary or triad), and one signal hue kept at least 60° away from every background hue in OKLCh. Reserve the signal hue for interactables, threats or objectives. As starting values, hold background materials at or below 35% of the chroma sRGB can show at their lightness and hue, and give signals 80% or more. Shift sunlit surfaces toward warm (OKLCh hue near 70°) and shadows toward cool (near 265°) through light and ambient colors first. Apply the limits per layer in materials or textures, not with one global saturation control. Add a debug view that marks every pixel with OKLab chroma of 0.10 or more. Keep a second cue, lightness or shape, on every vital signal.

- **Unity:** Set hue and chroma limits in the materials or textures of each layer. The URP Color Adjustments override has Saturation and Hue Shift, but it changes the whole image a Volume affects, signals included. Use it for the mood of an area, after the per-layer palette works.
- **Unreal:** Read tint and saturation in the master material from a Material Parameter Collection, so one asset holds the area palette; use Material Instance parameters for exceptions. Post Process Volume color grading and Temperature shift the entire frame; blend them per area for mood, not to separate signals from background.
- **Godot:** Keep the palette in a shared Resource and feed it to materials as shader uniforms. `Environment.adjustment_saturation` needs `adjustment_enabled = true` and affects the whole rendered image, so use it for mood only.

## Traps

Treating a harmony rule as a finished palette: two opposite hues at full strength still fight, so one must dominate and the other stay small. Giving a decoration the signal hue, which teaches players to ignore it. Turning down saturation for the whole frame with a post effect, which mutes the gems along with the grass. Comparing saturation in HSV, where pure yellow and a near-black navy both score 100% and look nothing alike. Relying on hue for a vital signal, which fails for color-blind players. Approving swatches on a white page instead of inside a screenshot, where neighboring colors change how each one looks. Going fully gray: a small amount of chroma in neutrals keeps them alive.

## In VR

Large vivid surfaces fill the whole view in a headset, so check the budget in the headset and not only on a monitor. Displays differ in color range, so repeat the check on every target device.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve, Color and saturation: less is more; Color schemes). A shipped game's own rules: choose a primary color, keep the highest saturation in small areas and check the result in grayscale.
- [Color Wheel Masking, Part 1](https://gurneyjourney.blogspot.com/2008/01/color-wheel-masking-part-1.html) (James Gurney, 2008). Shows how to describe or plan a color scheme by covering part of the color wheel.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010, Color relationships and gamut masking). The longer treatment of limited palettes and warm and cool light, from a working painter.
- [Color harmonization](https://doi.org/10.1145/1179352.1141933) (Daniel Cohen-Or, Olga Sorkine, Ran Gal, Tommer Leyvand, Ying-Qing Xu, 2006). Turns harmony into an algorithm: fit a hue template to an image, then shift its hues to match.
- [A non-photorealistic lighting model for automatic technical illustration](https://doi.org/10.1145/280814.280950) (Amy Gooch, Bruce Gooch, Peter Shirley, Elaine Cohen, 1998). Uses a warm-to-cool shift to show which way a surface faces, leaving the lightness extremes for edges and highlights.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). How one shipped style ties its palette and warm-to-cool shading to gameplay readability.
- [A perceptual color space for image processing](https://bottosson.github.io/posts/oklab/) (Björn Ottosson, 2020). Defines OKLab lightness, chroma and hue, with the conversion code the demo and example use.
- [League of Legends VFX Style Guide](https://web.archive.org/web/20220215003607/https://nexus.leagueoflegends.com/wp-content/uploads/2017/10/VFX_Styleguide_final_public_hidpjqwx7lqyx0pjj3ss.pdf) (Riot Games, 2017). How effects share a screen without fighting for chroma.
- [How to Reduce Visual Confusion in Your Game](https://gamedeveloper.com/design/how-to-reduce-visual-confusion-in-your-game) (Game Developer). Reducing visual noise in game scenes.
