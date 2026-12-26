# Color and value hierarchy

Also called: visual hierarchy, value contrast, CIELAB, L*, saturation, readability, color-blind accessibility.

Value first, then saturation, then hue: decide what the eye finds first. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/color-value-hierarchy/

## Symptoms

- players cannot find pickups
- character gets lost in busy scenes
- level looks noisy
- color-blind players miss enemies

## Use it when

When players miss pickups, lose their character in busy scenes or complain about visual noise, and at the start of art direction for any level. It also guides VFX: a spell effect that outshines the caster breaks the hierarchy for a moment, so the brightest effects should belong to the most important events.

## Not when

Do not flatten the whole frame to make gameplay pop; a background with no value structure looks unfinished. Menus, cutscenes and photo modes can relax the hierarchy. Do not rely on hue alone for any gameplay signal.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Background: narrower range of lightness and lower chroma; usually the first thing to change.
- Object: lightness against its usual backdrop, then chroma.
- Edge: rim light or an outline separates an object from any backdrop.
- Fine detail: busy textures behind an object hide it even when lightness differs.
- Size and motion: a pickup that is too small or still gets missed at any contrast.
- Effects, fog, bloom and grading: they come last and can undo all of the above.

## Targets and checks

Take ten gameplay screenshots from different levels. For each important object compute the L* difference against the median of the pixels around it and log it; every value should be at least 25. Repeat under protanopia, deuteranopia and tritanopia simulation. Run a timed test: players click the pickup in a screenshot; median time should drop after the change. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define value and saturation bands per layer: background, midground, playfield, interactive, UI. Keep background lightness within a 20–30 L* range and its chroma low. Give the player, threats and pickups at least 25 L* of contrast against their usual backdrop and the highest chroma in the frame. Verify with a grayscale capture and protanopia, deuteranopia and tritanopia simulations of gameplay screenshots.

- **Unity:** Keep a debug Volume profile with Color Adjustments saturation at -100 for grayscale. Unity's Volumes have no color-blindness effect: use a Channel Mixer override with a published simulation matrix, or a Full Screen Pass Renderer Feature with your own shader.
- **Unreal:** Use the Buffer Visualization views and a post-process material that outputs luminance; simulate color blindness with the Set Color Vision Deficiency Type Blueprint node (Severity 1, Correct Deficiency off).
- **Godot:** Add a debug CanvasLayer with a ColorRect and a shader that outputs luminance, and toggle it with a key during playtests.

## Traps

Judging contrast by hue: a red berry on a green bush looks loud to most people, but the two can have almost the same value, and then many color-blind players cannot see it. Saturating the background to make a level look rich. Letting post effects (bloom, fog, color grading) undo the hierarchy after the art was approved. Checking screenshots in the editor's lighting instead of the final in-game grade.

## In VR

In a headset the periphery is blurrier and lower contrast, so the most important cues need even more value contrast and should sit near the center of view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). Value, saturation and rim light used to pull characters out of muted environments.
- [Visual Effects Bootcamp: Artistic Principles of VFX](https://www.gdcvault.com/play/1023943/Visual-Effects-Bootcamp-Artistic-Principles) (Hadidjah Chamberlain, Jason Keyser, GDC 2017). Contrast, readability and hierarchy in game VFX, with League of Legends and Hearthstone examples.
- [Clarity in League](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) (Riot Games). Why gameplay information must win over decoration on screen.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010, Value, saturation and color relationships). A painter's account of why value carries form and saturation carries attention.

Shipped games:

- **Team Fortress 2**: Valve gave each of the nine classes its own silhouette, through body proportions, weapons, shoes and hats, and checked them as flat black shapes. Rim highlights, and shadows that turn cool instead of black, keep the shapes readable. Maps use mostly muted colors and painted textures with little noise. [Illustrative rendering in Team Fortress 2](https://doi.org/10.1145/1281500.1281666)
