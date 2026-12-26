# Holograms and glitches

Also called: hologram shader, holographic effect, glitch effect, scanline shader, fresnel rim, RGB split, channel shift, datamosh look, signal interference, diegetic hologram UI.

Break a picture on purpose, the way a weak signal would. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/holograms-and-glitches/

## Symptoms

- my hologram just looks like a blue model
- the hologram is invisible against the sky
- I can see the inside of the mouth through the face
- scan lines shimmer and make moire at a distance
- the character slides through the scan lines when walking
- my glitch effect looks like a real rendering bug
- the glitching is distracting during dialogue
- the flicker hurts to look at
- the RGB split makes the text unreadable

## Use it when

For anything that is an image of a thing: a recorded message, a remote speaker, a building preview, a cloaked or hacked enemy, a camera feed. A burst of glitch also says that a machine took damage. Skip it where the player must read a face or a number quickly, or keep those parts clean. A shield that has to show where it was hit is a different effect: see energy shields.

## Not when

Do not use it on anything the player must read at once, such as a warning or a health value, without a clean version of the text. Do not flash or strobe the screen to sell a glitch. Do not fire a burst on every hit when hits come many times a second.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- blend mode: additive glows but vanishes on bright ground, alpha blending stays visible
- rim power: thin outline against a filled body
- line spacing: a projection look against shimmer at a distance
- line depth: readability and the striped-pattern hazard
- line scroll speed: calm against busy, and how often a pixel changes brightness
- flicker amount: life against eye strain
- burst timing: an event the player notices against background noise
- band height and shift distance: fine static against broken picture
- channel split: signal fault against unreadable text
- bloom: glow against a figure that smears into a blob
- background behind the figure: contrast for added light

## Targets and checks

View it in front of the brightest and the darkest spot in the game. Walk away until the figure is small and look for shimmer. Play the worst case at full screen size and count brightness changes of 10 percent or more: stay under three a second. Turn on reduce flashing and confirm that flicker, scrolling and bursts stop. Test the captured video with a photosensitivity analyzer, and do not call the result safe for everyone. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a hologram as an unlit additive material without depth writes, after a depth-only pass of the same mesh. Layer a tint, a fresnel rim, horizontal lines from object height, and a brightness noise of at most 3 percent either way. Fade the lines to their average as their spacing on screen drops from 4 pixels to 2. Use a line depth of 0.1, up to 0.25 only when the figure covers less than a fifth of the screen. Scroll the lines no faster than 2 line spacings a second. Trigger glitches from events: 8 frames at 60 fps, at least 1 second apart, shifting about 1 band in 5 sideways by up to 4 cm, in two patterns per burst. Shift the depth pass too. Move pixels, do not flash them, and keep the tint off saturated red. Let the reduce flashing setting stop flicker, scrolling and bursts.

- **Unity:** Shader Graph, Unlit, Surface Type Transparent with Blending Mode Additive; Fresnel Effect node for the rim, Position node in Object space for the lines, vertex Position output for band shifts. For the depth-only pass, a Render Objects renderer feature with a black additive override material and Write Depth on, or a second material with Depth Write set to Force Enabled, drawn before the visible one. For a screen glitch in URP use a Full Screen Pass Renderer Feature.
- **Unreal:** Material with Blend Mode Additive and Shading Model Unlit, Fresnel expression for the rim, WorldPosition minus ObjectPositionWS for the lines, World Position Offset for band shifts. Over bright backgrounds use the AlphaComposite blend mode instead. If inner faces show through, a Masked material with Dither Opacity Mask on and temporal anti-aliasing is a see-through look without translucency. A Post Process material for a screen glitch.
- **Godot:** Spatial shader with render_mode blend_add, unshaded, depth_draw_never; dot of NORMAL and VIEW for the rim, VERTEX.y passed from vertex() for the lines, offsets written to VERTEX. For the depth-only pass, a first material that adds black with depth_draw_always, with the visible one as its next_pass at a higher render_priority, because a next pass is not drawn right after the first by itself. A canvas_item shader with hint_screen_texture for a screen glitch.

## Traps

The far arm and the inside of the mouth showing through the face: draw depth first, with no color, then the light. Additive light in front of snow or sky, where there is nothing left to brighten. Lines thinner than a few pixels, which crawl and shimmer. Lines fixed to the world, so a walking figure slides through them when you meant them to travel with it. Glitching all the time, until it reads as a texture or as a real bug. Using a brightness blink as the glitch. Shifting a coarse mesh by bands and getting a smooth bend where you wanted a break.

## In VR

A hologram with real depth holds up well in stereo. Put the lines on the object, because lines fixed to the screen differ between the eyes, and never glitch the whole view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Hologram Shader Breakdown](https://www.cyanilux.com/tutorials/hologram-shader-breakdown/) (Cyanilux, blog). Lines, rim, sideways distortion and random row glitches built one step at a time, with the choice between world and object space.
- [Crafting Destruction: The Evolution of the Dead Space User Interface](https://www.youtube.com/watch?v=pXGWJRV1Zoc) (Dino Ignacio (Visceral Games), 2013, Minutes 13 to 17). Why a shipped game wanted its holograms to look unreliable, and what that look borrowed from.
- [Tube TVs, VCRs and magnets give 'Alien: Isolation' its signature look](https://www.engadget.com/2014-10-07-alien-isolation-launch-interview.html) (Engadget, 2014). Alistair Hope of Creative Assembly on making glitches with real tape and tube televisions.
- [KinoGlitch](https://github.com/keijiro/KinoGlitch) (Keijiro Takahashi, 2015). An open-source list of what an analog and a digital glitch are made of, with the shaders.
- [Xbox Accessibility Guideline 118](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118) (Microsoft, docs, Luminance flash and spatial pattern failures). The limits for flashes and for striped patterns that a hologram has to stay under.
