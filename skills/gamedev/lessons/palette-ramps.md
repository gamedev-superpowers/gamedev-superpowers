# Palette ramps and hue shifting

Also called: color ramp, hue shifting, palette, pixel art shading, chroma, straight ramp.

Shade by turning the hue, not only by adding black. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/palette-ramps/

## Symptoms

- shadows look gray and muddy
- sprites look flat
- palette keeps growing
- objects look lit by different lights
- colors look flat
- grass looks like plastic

## Use it when

For any limited-palette art: pixel art, low-poly with flat colors, UI icons, and lookup-table color grading. Use a larger shift for hard, shiny materials and a smaller one for soft materials like skin and cloth.

## Not when

Do not hue-shift a deliberately monochrome style (Game Boy greens, 1-bit) or a photographic look. Avoid big shifts on skin tones, which turn ill quickly.

## Targets and checks

For each ramp, convert to CIELAB and assert neighboring steps differ by at least 10 L*, the darkest step keeps chroma above about 15, and the hue never turns back along the ramp. Check a red and a green ramp: the darkest step of both must be closer to blue than the base color. Run a script over every sprite and fail the import on any pixel not in the palette. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build each material ramp with 4–6 steps at least 10 L* apart. Rotate hue 10–20° per step along the shorter way around the wheel: darker steps toward blue or violet, lighter steps toward yellow or orange. The direction therefore depends on the base hue (a green goes up for shadows, a red goes down). Work in OKLCh or CIELAB, because equal steps of HSL lightness are not equal to the eye; keep chroma higher in the midtones than at the ends. Share dark and light steps between ramps where possible to keep the palette small. Store the palette as data (an image strip or JSON) and validate every sprite against it in the import step.

- **Unity:** Import sprites with Filter Mode Point and Compression None so ramp colors stay exact; keep the master palette as a small texture and check it with a validation script in an AssetPostprocessor.
- **Unreal:** Use Paper2D with texture filter Nearest and compression set to UserInterface2D (RGBA) so colors are not shifted by compression.
- **Godot:** Set Project Settings > Rendering > Textures > Default Texture Filter to Nearest and import with Compress Mode Lossless; store palettes as small images and recolor with a shader that reads them by index.

## Traps

Shifting the hue in the wrong direction (shadows toward yellow) and getting sickly results. Making steps so close in value that two of them merge at 1× zoom. Picking colors per sprite instead of from shared ramps, so objects never look like they share a light. Saturating every step to the maximum. Shifting so far that the object changes color. Highlights at full saturation.

## In VR

Pixel art in VR is usually shown on large in-world panels; hue-shifted ramps help it read at a distance where single pixels blur together.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Pixelblog 1: Color Palettes](https://www.slynyrd.com/blog/2018/1/10/pixelblog-1-color-palettes) (Raymond Schlitter (Slynyrd), 2018). Building palettes from crossing hue-shifted ramps, with worked examples.
- [8 Bit & '8 Bitish' Graphics-Outside the Box](https://www.youtube.com/watch?v=aMcJ1Jvtef0) (Mark Ferrari, 2016). How a professional pixel artist plans palettes and ramps for limited hardware.
- [Palette List](https://lospec.com/palette-list) (Lospec, ongoing). Hundreds of published game palettes to study how ramps are shared.
- [Pixel Art Tutorials](https://lospec.com/pixel-art-tutorials) (Lospec). Index of ramp, shading and palette tutorials by working pixel artists.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010, Warm light, cool shadow). Why light and shadow shift in hue in the real world.
- [Breaking the NES for Shovel Knight](https://www.gamedeveloper.com/design/breaking-the-nes-for-shovel-knight) (David D'Angelo (Yacht Club Games), 2014). Which colors a shipped game added to the NES set, and why: a dark purple and a dark red as bridges out of black.
