# Where the light comes from

Also called: Rembrandt lighting, split lighting, contre-jour, under lighting.

Move the lamp, and the same face says something else. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/light-direction/

## Symptoms

- texture looks flat
- scene lacks mood

## Use it when

When a scene has the wrong mood, when a texture looks like wallpaper, and before you buy a better normal map. Competitive games may need a steady light from above and the front.

## Not when

Gameplay readability may require a constant top-front component.

## Targets and checks

Shadow direction agrees with the visible or implied source. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose light azimuth and elevation from the mood: 45/45 for form, 90/20 for tension, 180 for silhouette, negative elevation for threat. Match visible sources.

- **Unity:** Rotate the directional light in the Scene view while the Game view stays visible, and watch where form and texture appear.
- **Unreal:** Hold Ctrl+L and move the mouse to swing the atmosphere sun, and watch where form and texture appear.
- **Godot:** Rotate the DirectionalLight3D with the gizmo while the camera preview is on, and watch where form and texture appear.

## Traps

Lighting from the camera, the look of a cheap flash. Leaving the default light of the software. A dramatic face light that disagrees with the visible window. Light from below on everybody, until it means nothing.

## In VR

Light from below a face disturbs people more in a headset. Use it on purpose, and keep hands lit from above.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Painting with Light](https://openlibrary.org/works/OL3522297W) (John Alton, 1949). A catalog of light directions and their effect.
- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). Lighting choices in service of story.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). Chapters on front, side, contre-jour and under light.
- [Illusory facial expressions caused by lighting direction](https://doi.org/10.1037/xge0001697) (Mahitha Ramanathan, Lindsay M. Peterson, Colin J. Palmer, 2025). Measures what light from below does to a face without an expression.
  - Verified fact: From the abstract: neutral faces lit from below look more negative and more aroused, and other expressions are mistaken more often.
- [Faces in shadows: silhouette light, underlight and toplight elicit increased early posterior negativity](https://www.frontiersin.org/articles/10.3389/fnins.2025.1553977/full) (Sampsa Huttunen, 2025). Nine ways to light one face, with pictures. Free to read.
  - Verified fact: A pilot study with nine people. Underlight distorts the features, toplight hides the eyes, and light at 45 degrees shows the whole face and its depth.
- [The human visual system's assumption that light comes from above is weak](https://doi.org/10.1073/pnas.1100794108) (Yaniv Morgenstern, Richard Murray, Laurence Harris, 2011). How far the habit of light from above goes: other cues in the picture overrule it.
- [Raking light](https://www.nationalgallery.org.uk/paintings/glossary/raking-light) (The National Gallery, London). Why light that skims a surface shows its texture, on a painting.
- [VALORANT Shaders and Gameplay Clarity](https://technology.riotgames.com/news/valorant-shaders-and-gameplay-clarity) (Brandon Wang, Riot Games). A game where seeing the enemy comes before mood.
