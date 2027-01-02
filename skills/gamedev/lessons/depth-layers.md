# Foreground, midground, background

Also called: foreground, midground, background, overlap, depth cues.

Build depth like a stage set. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/depth-layers/

## Symptoms

- scene looks flat
- no depth

## Use it when

When a vista is disappointing or a scene feels flat, in 2D backgrounds, store screenshots and shots where the camera rests. Icons and flat graphics leave depth out on purpose.

## Not when

Flat graphic and icon styles skip depth deliberately.

## Targets and checks

Each layer overlaps the one behind; mean L differs by 0.12+ between layers. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Compose with three depth layers in separated value bands. Include overlap plus at least two other cues (scale, haze, height, focus, shadow).

- **Unity:** Sort 2D art into three Sorting Layers with their own tint. In 3D, frame through something near the camera and add fog behind the subject.
- **Unreal:** Frame through something near the camera, and give the three depths their own light with fog and Lighting Channels.
- **Godot:** Use Parallax2D layers with their own modulate color in 2D. In 3D, frame through something near the camera and add fog behind the subject.

## Traps

Everything standing side by side on one line. A foreground so detailed that it steals the scene. Layers that do not overlap. The same range of light and dark in every layer.

## In VR

Stereo makes near layers strong. Give the player something within two meters, but keep it off the nose and out of the way of the hands.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). Layered staging from a film storyboard artist.
- [Perspective in the world](https://www.handprint.com/HP/WCL/perspect1.html) (Bruce MacEvoy, handprint). The full list of ways we perceive depth.
- [The Art of Firewatch](https://gdcvault.com/play/1023707/The-Art-of) (Jane Ng). Layering as an art style.
