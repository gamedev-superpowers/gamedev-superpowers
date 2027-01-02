# The anatomy of shading

Also called: terminator, core shadow, reflected light, halftone, form shadow.

A lit form has seven parts, and the one people forget makes it round. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/anatomy-of-shading/

## Symptoms

- shading looks flat
- looks like plastic
- pillow shading

## Use it when

When characters, props or sprites look flat or like plastic, and when you paint light into textures. Small sprites and flat or cel styles reduce the seven parts to two or three.

## Not when

Flat and cel styles collapse this to two or three steps.

## Targets and checks

Luminance along the light axis falls, reaches a minimum after the terminator, then rises slightly. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Shade form with: key N·L, an ambient term, a ground bounce weighted by downward normals, contact occlusion and specular. Confirm a core band darker than the far edge.

- **Unity:** Look at a white sphere in the scene with your lights: light probes and a ground-colored gradient ambient give the shadow side its reflected light.
- **Unreal:** Place a white sphere in the level and use the Lighting Only view mode: Lumen or a baked lightmap should make the far edge lighter than the core shadow.
- **Godot:** Place a white sphere in the scene: SDFGI, LightmapGI or VoxelGI should make the far edge lighter than the core shadow. Flat ambient light will not.

## Traps

Reflected light as bright as the halftones, which makes everything look like chrome. A highlight in the middle of the form, wherever the lamp is, which is called pillow shading. A smooth gradient from white to black with no core.

## In VR

Baked light with probes gives the shadow side its form for little cost, and a flat ambient color is easy to notice up close.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Dimensions of Colour: specular and diffuse reflection](http://www.huevaluechroma.com/021.php) (David Briggs). Diffuse and specular reflection for painters, with diagrams.
- [How to Render](https://openlibrary.org/works/OL24341734W) (Scott Robertson and Thomas Bertling, 2014). The standard book on rendering form from imagination.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). The form principle, in a few clear pages.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). The parts of light as a game uses them on purpose.
  - Verified fact: T
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: t
  - Verified fact: e
  - Verified fact: a
  - Verified fact: m
  - Verified fact:  
  - Verified fact: t
  - Verified fact: o
  - Verified fact: o
  - Verified fact: k
  - Verified fact:  
  - Verified fact: i
  - Verified fact: t
  - Verified fact: s
  - Verified fact:  
  - Verified fact: r
  - Verified fact: u
  - Verified fact: l
  - Verified fact: e
  - Verified fact: s
  - Verified fact:  
  - Verified fact: f
  - Verified fact: r
  - Verified fact: o
  - Verified fact: m
  - Verified fact:  
  - Verified fact: e
  - Verified fact: a
  - Verified fact: r
  - Verified fact: l
  - Verified fact: y
  - Verified fact:  
  - Verified fact: 2
  - Verified fact: 0
  - Verified fact: t
  - Verified fact: h
  - Verified fact:  
  - Verified fact: c
  - Verified fact: e
  - Verified fact: n
  - Verified fact: t
  - Verified fact: u
  - Verified fact: r
  - Verified fact: y
  - Verified fact:  
  - Verified fact: c
  - Verified fact: o
  - Verified fact: m
  - Verified fact: m
  - Verified fact: e
  - Verified fact: r
  - Verified fact: c
  - Verified fact: i
  - Verified fact: a
  - Verified fact: l
  - Verified fact:  
  - Verified fact: i
  - Verified fact: l
  - Verified fact: l
  - Verified fact: u
  - Verified fact: s
  - Verified fact: t
  - Verified fact: r
  - Verified fact: a
  - Verified fact: t
  - Verified fact: o
  - Verified fact: r
  - Verified fact: s
  - Verified fact: .
  - Verified fact:  
  - Verified fact: S
  - Verified fact: a
  - Verified fact: t
  - Verified fact: u
  - Verified fact: r
  - Verified fact: a
  - Verified fact: t
  - Verified fact: i
  - Verified fact: o
  - Verified fact: n
  - Verified fact:  
  - Verified fact: r
  - Verified fact: i
  - Verified fact: s
  - Verified fact: e
  - Verified fact: s
  - Verified fact:  
  - Verified fact: a
  - Verified fact: t
  - Verified fact:  
  - Verified fact: t
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: t
  - Verified fact: e
  - Verified fact: r
  - Verified fact: m
  - Verified fact: i
  - Verified fact: n
  - Verified fact: a
  - Verified fact: t
  - Verified fact: o
  - Verified fact: r
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: w
  - Verified fact: h
  - Verified fact: i
  - Verified fact: c
  - Verified fact: h
  - Verified fact:  
  - Verified fact: i
  - Verified fact: s
  - Verified fact:  
  - Verified fact: o
  - Verified fact: f
  - Verified fact: t
  - Verified fact: e
  - Verified fact: n
  - Verified fact:  
  - Verified fact: r
  - Verified fact: e
  - Verified fact: d
  - Verified fact: d
  - Verified fact: e
  - Verified fact: n
  - Verified fact: e
  - Verified fact: d
  - Verified fact: .
