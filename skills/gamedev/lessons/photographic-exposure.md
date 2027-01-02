# Exposure, depth of field and blur

Also called: aperture, shutter speed, ISO, depth of field, bokeh.

A camera has three knobs, and each leaves a fingerprint. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/photographic-exposure/

## Symptoms

- render looks like a miniature
- photo is too dark or blurry

## Use it when

When a render looks like a miniature or a photo-like look feels wrong. Tilt-shift scenes use strong blur on purpose.

## Not when

Tilt-shift miniature looks use strong blur on purpose.

## Targets and checks

Blur radius at background matches a physical lens at that distance; histogram shows no broad clipping. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Set aperture by subject scale: portraits f/2-2.8, groups f/5.6, landscapes f/8+. Motion blur at 180-degree shutter for film look. Keep clipped highlights under 1% of pixels outside light sources.

- **Unity:** In HDRP use Physical Camera values and set the Exposure override to Use Physical Camera. In URP, copy the relations by hand with Depth of Field in Bokeh mode.
- **Unreal:** Use a CineCameraActor for aperture and focus distance, and set Metering Mode to Manual with physical camera exposure for shutter and ISO.
- **Godot:** Use CameraAttributesPhysical for aperture, shutter speed and sensitivity, with physical light units turned on in the project settings.

## Traps

Blur to hide a weak background. Bloom on everything. A large landscape with the depth of field of a macro photo.

## In VR

Turn off depth of field and motion blur. The eyes focus on their own, and blur that ignores them causes discomfort.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Photographer's Eye](https://openlibrary.org/works/OL15178362W) (Michael Freeman, 2007). How technical choices shape a picture.
- [Zone System](https://en.wikipedia.org/wiki/Zone_System) (Wikipedia). Planning tones before you press the button.
- [Imaginative Realism](https://openlibrary.org/works/OL14935263W) (James Gurney, 2009). Cues of scale for imaginary scenes.
- [Miniature faking](https://en.wikipedia.org/wiki/Miniature_faking) (Wikipedia). Why blur makes a city look like a model.
  - Verified fact: Blurring parts of a photo imitates the shallow focus of close-up photography, and the scene seems much smaller than it is.
