# Warm light, cool shadows

Also called: ambient light, skylight, color temperature, bounce.

Shadows take the color of the lamp that is left. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/warm-light-cool-shadow/

## Symptoms

- shadows look dirty
- render looks lifeless

## Use it when

When shadows look dirty or a render looks lifeless, outdoors above all. Under a gray sky or in a neutral studio, both sides stay neutral.

## Not when

Studio white-balance shots keep both neutral.

## Targets and checks

Shadow-side hue moves toward ambient source hue; delta C is modest. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Tint ambient by its real source (sky, wall, ground) and key by its own. Offset hue between lit and shadow by 20-60 degrees at low chroma; avoid neutral gray ambient.

- **Unity:** Use a skybox or a Gradient ambient source in the Lighting window in place of a gray Color, so that shadows take the hue of the sky.
- **Unreal:** Let a Sky Light with real-time capture read the Sky Atmosphere, so that shadows take the hue of the sky at each time of day.
- **Godot:** Set the ambient source of the Environment to Sky in place of a gray color, so that shadows take the hue of the sky.

## Traps

Shadows made by adding black. Blue shadows in a room with no blue light. The same temperature in light and shadow, the signature of a beginner render.

## In VR

Tinted ambient light is almost free, and it separates planes in mobile scenes that cannot afford real-time bounce.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Does Warmer Light Have Cooler Shadows?](https://realismtoday.com/painting-shadows-warmer-cooler/) (Realism Today). A painter tests the rule and finds its limits.
- [Color and Light: How To Paint Under Different Light Sources](https://drawpaintacademy.com/how-to-paint-under-different-light-sources/) (Dan Scott, Draw Paint Academy). Sun, overcast, indoor and moonlight compared.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). Outdoor light explained with paintings.
- [Color temperature](https://www.handprint.com/HP/WCL/color12.html) (Bruce MacEvoy, handprint). What "warm" and "cool" mean.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). A game that turned the rule into its shading.
  - Verified fact: S
  - Verified fact: h
  - Verified fact: a
  - Verified fact: d
  - Verified fact: o
  - Verified fact: w
  - Verified fact: s
  - Verified fact:  
  - Verified fact: g
  - Verified fact: o
  - Verified fact:  
  - Verified fact: t
  - Verified fact: o
  - Verified fact:  
  - Verified fact: c
  - Verified fact: o
  - Verified fact: o
  - Verified fact: l
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: n
  - Verified fact: o
  - Verified fact: t
  - Verified fact:  
  - Verified fact: b
  - Verified fact: l
  - Verified fact: a
  - Verified fact: c
  - Verified fact: k
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: a
  - Verified fact: f
  - Verified fact: t
  - Verified fact: e
  - Verified fact: r
  - Verified fact:  
  - Verified fact: L
  - Verified fact: e
  - Verified fact: y
  - Verified fact: e
  - Verified fact: n
  - Verified fact: d
  - Verified fact: e
  - Verified fact: c
  - Verified fact: k
  - Verified fact: e
  - Verified fact: r
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: C
  - Verified fact: o
  - Verified fact: r
  - Verified fact: n
  - Verified fact: w
  - Verified fact: e
  - Verified fact: l
  - Verified fact: l
  - Verified fact:  
  - Verified fact: a
  - Verified fact: n
  - Verified fact: d
  - Verified fact:  
  - Verified fact: R
  - Verified fact: o
  - Verified fact: c
  - Verified fact: k
  - Verified fact: w
  - Verified fact: e
  - Verified fact: l
  - Verified fact: l
  - Verified fact: .
