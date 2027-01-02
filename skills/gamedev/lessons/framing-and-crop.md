# Framing and cropping

Also called: crop, aspect ratio, lead room, shot size.

Where you put the four edges is a decision about meaning. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/framing-and-crop/

## Symptoms

- photo is boring
- subject feels lost

## Use it when

For store capsules in many shapes, cutscenes, screenshots, portraits and room cameras. A security camera or a documentary look may break the habits on purpose.

## Not when

Security-camera or documentary looks may break these on purpose.

## Targets and checks

Frame edges do not pass within 2% of joints or contours. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose shot size from story intent. Keep lead room of about 1.5-2x on the side of gaze or motion. Avoid cuts at joints; crop by at least 10% of the part or not at all.

- **Unity:** Use Cinemachine with a Rotation Composer for lead room, and preview the aspect ratios you support in the Game view.
- **Unreal:** Use a CineCameraActor with the filmback and crop you ship, and offset the look-at target for lead room.
- **Godot:** Set keep_aspect on Camera3D on purpose, offset with h_offset for lead room, and preview the aspect ratios you support.

## Traps

Fitting everything in, so nothing is important. Cropping at the ankles. A face that looks straight into the near edge without a reason. One image squeezed into every capsule.

## In VR

You do not own the frame. Doorways, windows and light do the framing, and the player crops by turning.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Photographer's Eye](https://openlibrary.org/works/OL15178362W) (Michael Freeman, 2007). A whole book on what the frame does.
- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). Shot sizes and what they say.
- [Understanding Comics](https://openlibrary.org/works/OL276032W) (Scott McCloud, 1993). Panel shape and pacing.
- [Store Graphical Assets (Steamworks Documentation)](https://partner.steamgames.com/doc/store/assets/standard) (Valve). The shapes and sizes that one game needs for its store page.
