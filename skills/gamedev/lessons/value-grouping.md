# Value grouping

Also called: value structure, grayscale test, squint test, tonal values, visual hierarchy, focal point, landmark contrast, value study, notan, luminance contrast, desaturate to check contrast, value, tone, lightness, grayscale check.

Make the exit easy to spot even in grayscale. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/value-grouping/

## Symptoms

- Exit blends into scenery
- Players miss the objective
- looks flat
- looks muddy
- character blends into the background

## Use it when

When players walk past a landmark, a door or a pickup, and when a screenshot looks busy or flat. In a hidden-object game or a maze, the search is the point, so do not solve it for the player.

## Not when

Don't force a narrow value range onto scenes that depend on colour, or onto styles where many bright lights are the look (neon, high-key). If the player needs several equally important cues (loot, enemies, exits), one strong contrast area is not enough; give some of them colour or motion instead. Don't use value grouping to patch a cluttered composition that needs fewer objects.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Lightness contrast at the target against its surroundings: what this lesson changes.
- Competing bright spots: dimming windows and lamps often helps more than brightening the exit.
- Layout: where the camera points when the player enters, and whether something blocks the view.
- Lines and framing: paths, walls and arches that lead to the target.
- Motion or a sound at the target: helps when the scene must stay bright and busy.
- Vivid color kept for goals only (see color-harmony-and-saturation-budgets).

## Targets and checks

Take a screenshot, convert it to luminance, and shrink it to about 64 px wide. The landmark should still be the one area with the strongest local contrast. Measure the luminance contrast at the landmark's edge against the typical contrast of the background, and aim for at least double. Repeat at day, night and the lowest brightness setting, and with a colour-blindness filter on. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Sort the scene into three groups of lightness: dark, middle and light. Start with the background inside a range of 20 to 30 L* and the landmark or exit at least 25 L* away from what surrounds it; no decoration may reach that contrast. Get there with light placement and material brightness first, and frame the target (a dark arch around a bright opening). Check a grayscale capture at gameplay exposure, after fog, bloom and grading.

- **Unity:** Preview with saturation reduced in a temporary Volume.
- **Unreal:** Set global saturation to zero in a preview Post Process Volume.
- **Godot:** Desaturate a viewport capture with a luminance dot product.

## Traps

Giving every decorative light the same contrast as the goal. Choosing colors by hue and never checking lightness: pure red and mid green can be the same gray. Shading every object from black to white, so every object has the same range as every other. Checking with a "desaturate" filter that ignores how bright each hue looks; use a luminosity or perceptual conversion.

## In VR

Check contrast after headset exposure and tone mapping.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve, Value gradient; Value patterning). Compare large value groups and areas of emphasis.
- [Connecting Visuals to Gameplay at Valve](https://cdn.fastly.steamstatic.com/apps/valve/2008/MIGS08_ConnectingVisualsToGameplay.pdf) (Jason Mitchell, 2008, Page 57, Lighting for Darkness). Lights that lead the player through a dark level.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010, Chapter 2, Light and Form & Value Grouping). James Gurney's classic demonstration that clear light/dark value masses carry readability before color.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007, Section 4.3, Texture Painting). Explains why the world uses mostly muted colors and little fine detail: so that lightness can lead the eye to what matters.
- [Segregation of Form, Color, Movement, and Depth: Anatomy, Physiology, and Perception](https://doi.org/10.1126/science.3283936) (Margaret Livingstone, David Hubel, 1988, Magnocellular vs parvocellular pathways). Explains why human vision reads depth, motion and figure-ground primarily from luminance contrast rather than hue.
- [Tonal value](https://www.handprint.com/HP/WCL/color11.html) (Bruce MacEvoy, handprint). A deep, practical page on tonal value and how to judge it.
- [Vision and Art: The Biology of Seeing](https://openlibrary.org/works/OL8481890W) (Margaret Livingstone, 2002). Why the brain gets depth and form from luminance.

Shipped games:

- **Team Fortress 2**: Valve gave each of the nine classes its own silhouette, through body proportions, weapons, shoes and hats, and checked them as flat black shapes. Rim highlights, and shadows that turn cool instead of black, keep the shapes readable. Maps use mostly muted colors and painted textures with little noise. [Illustrative rendering in Team Fortress 2](https://doi.org/10.1145/1281500.1281666)
- **Forza Motorsport 7**: Turn 10 ranked screen areas by where drivers look, put detail on corners and a few key views, kept texture values in a realistic range and dropped objects the track camera never saw or that were only a few pixels wide. [Art Direct for 100 MPH: Balancing Visuals with Performance for Forza Motorsport](https://www.youtube.com/watch?v=COqSiGFnK50)
