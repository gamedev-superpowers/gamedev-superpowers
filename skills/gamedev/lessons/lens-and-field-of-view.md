# Lens and field of view

Also called: focal length, FOV, perspective distortion, dolly zoom, compression.

Distance changes faces; zoom only crops. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/lens-and-field-of-view/

## Symptoms

- face looks distorted
- render looks like a toy

## Use it when

When faces look distorted, when a scene looks like a toy, and when you choose the FOV of play and cutscenes. Extreme wide shots work for comedy and dread.

## Not when

Extreme wide shots for comedy or dread are valid.

## Targets and checks

Ratio of near to far feature scale matches a single camera distance. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For portraits place camera at 1.5-3 m with vertical FOV 15-30 degrees. For immersion use FOV 80-100. Match drawn perspective of all elements to one lens.

- **Unity:** Use a Physical Camera to set focal length and sensor size. For portraits, move back and narrow the view. Offer an FOV slider in first person.
- **Unreal:** Use a CineCameraActor with 50 to 85 mm for portraits, and move it back to keep the size. Offer an FOV slider in first person.
- **Godot:** Lower fov on Camera3D and move back for portraits. Check whether keep_aspect holds the width or the height. Offer an FOV slider in first person.

## Traps

A portrait with the wide FOV of the gameplay camera. Buildings with wide-angle distortion next to figures with none. Fixing a distorted face by editing the nose.

## In VR

The field of view belongs to the headset. Never change it: a zoom makes people ill. Show a scope on a screen inside the world.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Photographer's Eye](https://openlibrary.org/works/OL15178362W) (Michael Freeman, 2007). How focal length changes a picture.
- [Perspective in the world](https://www.handprint.com/HP/WCL/perspect1.html) (Bruce MacEvoy, handprint). Perspective and viewing distance.
- [The Visual Story](https://www.routledge.com/The-Visual-Story-Creating-the-Visual-Structure-of-Film-TV-and-Digital/Block/p/book/9781138014152) (Bruce Block, 2020). Deep space and flat space as a storytelling choice.
- [Selfies distort the face: the Rutgers and Stanford model](https://www.sciencedaily.com/releases/2018/03/180301115349.htm) (ScienceDaily, 2018). How much wider a nose looks from 30 centimeters than from 1.5 meters.
