# Atmospheric perspective

Also called: aerial perspective, haze, fog, depth cue.

Air is a filter, and distance is how much of it you look through. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/atmospheric-perspective/

## Symptoms

- no sense of depth
- background competes with the foreground

## Use it when

When a level has no depth, when the background competes with the player, and for parallax layers in 2D. A small room, very dry air or space needs little of it.

## Not when

Vacuum, very dry air or small indoor scenes need little.

## Targets and checks

Minimum L per depth layer increases with distance; contrast (max-min) decreases. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Blend toward the horizon color by 1-exp(-k*d) per layer or pixel. Darks lift more than lights. Reduce local contrast and chroma with distance.

- **Unity:** Use Fog in the Lighting window or a Fog Volume in HDRP. In 2D, lerp each parallax layer’s tint toward the sky color.
- **Unreal:** Use Exponential Height Fog with a color that matches the sky, or the Sky Atmosphere’s aerial perspective. Tint 2D layers toward the sky.
- **Godot:** Turn on fog in the Environment and raise fog_aerial_perspective so that it takes the color of the sky. Tint Parallax2D layers toward the sky in 2D.

## Traps

Distant mountains with black shadows. The same green for a tree at 5 m and at 500 m. Fog that turns everything one flat gray with no steps.

## In VR

Beyond some meters both eyes see nearly the same image, so haze carries much of the far depth. Keep it cheap: fog per vertex or by distance.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Aerial perspective](https://en.wikipedia.org/wiki/Aerial_perspective) (Wikipedia). Physics and history, from Leonardo onward.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). Atmospheric effects and their exceptions.
- [The Art of Firewatch](https://gdcvault.com/play/1023707/The-Art-of) (Jane Ng). A game built from stacked layers of colored air.
- [Stylistic fog from Firewatch with Unity](https://grrava.blogspot.com/2018/08/stylistic-fog-from-firewatch-with.html) (grrava, 2018). Rebuilds the fog of the Firewatch talk, with code.
  - Verified fact: T
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: c
  - Verified fact: o
  - Verified fact: l
  - Verified fact: o
  - Verified fact: r
  - Verified fact:  
  - Verified fact: o
  - Verified fact: f
  - Verified fact:  
  - Verified fact: t
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: f
  - Verified fact: o
  - Verified fact: g
  - Verified fact:  
  - Verified fact: a
  - Verified fact: t
  - Verified fact:  
  - Verified fact: e
  - Verified fact: a
  - Verified fact: c
  - Verified fact: h
  - Verified fact:  
  - Verified fact: d
  - Verified fact: i
  - Verified fact: s
  - Verified fact: t
  - Verified fact: a
  - Verified fact: n
  - Verified fact: c
  - Verified fact: e
  - Verified fact:  
  - Verified fact: i
  - Verified fact: s
  - Verified fact:  
  - Verified fact: r
  - Verified fact: e
  - Verified fact: a
  - Verified fact: d
  - Verified fact:  
  - Verified fact: f
  - Verified fact: r
  - Verified fact: o
  - Verified fact: m
  - Verified fact:  
  - Verified fact: a
  - Verified fact:  
  - Verified fact: g
  - Verified fact: r
  - Verified fact: a
  - Verified fact: d
  - Verified fact: i
  - Verified fact: e
  - Verified fact: n
  - Verified fact: t
  - Verified fact:  
  - Verified fact: t
  - Verified fact: e
  - Verified fact: x
  - Verified fact: t
  - Verified fact: u
  - Verified fact: r
  - Verified fact: e
  - Verified fact: .

Shipped games:

- **Firewatch**: Break the reference into color layers, silhouettes and story details, then rebuild each with a system artists can tune: a sky built from chosen colors, fog colored by a texture strip, and trees that puff up with distance. [The Art of Firewatch](https://www.youtube.com/watch?v=SdxQ3HlhTE8)
