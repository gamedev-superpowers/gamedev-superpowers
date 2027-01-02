# Bounce light and color bleeding

Also called: reflected light, color bleeding, global illumination.

The ground is a lamp too, and it has a color. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/bounce-light/

## Symptoms

- looks pasted in
- character does not fit the scene

## Use it when

When a character looks pasted into a place, and when you paint light by hand. Space scenes and black stages have little bounce.

## Not when

Space scenes and black-box stages have little bounce.

## Targets and checks

Downward normals shift hue toward the ground color; luminance stays under the terminator value. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add indirect light tinted by nearby albedo, weighted by facing direction and proximity. Keep it under about 30% of key and below halftone value.

- **Unity:** Use Adaptive Probe Volumes or Light Probe Groups, so that moving characters pick up the color of the ground they stand on.
- **Unreal:** Lumen gives colored bounce in real time. In baked levels, the Volumetric Lightmap gives it to characters that move.
- **Godot:** Use SDFGI, VoxelGI or LightmapGI with LightmapProbe nodes, so that moving characters pick up the color of the ground.

## Traps

Bounce as bright as the lit side. Bounce on planes that face up. Neutral gray bounce on a green lawn.

## In VR

Bake the bounce and give moving things probes. Hands that pick up the color of the room feel as if they are in it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). Reflected light, with outdoor examples.
- [Lights and Shadows](https://ciechanow.ski/lights-and-shadows/) (Bartosz Ciechanowski, 2020). How light travels between surfaces.
- [How to Render](https://openlibrary.org/works/OL24341734W) (Scott Robertson and Thomas Bertling, 2014). How much bounce to add and where.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). How a game gives characters the bounced light of the place they stand in.
  - Verified fact: T
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: a
  - Verified fact: m
  - Verified fact: b
  - Verified fact: i
  - Verified fact: e
  - Verified fact: n
  - Verified fact: t
  - Verified fact:  
  - Verified fact: c
  - Verified fact: u
  - Verified fact: b
  - Verified fact: e
  - Verified fact:  
  - Verified fact: t
  - Verified fact: e
  - Verified fact: r
  - Verified fact: m
  - Verified fact:  
  - Verified fact: c
  - Verified fact: o
  - Verified fact: n
  - Verified fact: t
  - Verified fact: r
  - Verified fact: i
  - Verified fact: b
  - Verified fact: u
  - Verified fact: t
  - Verified fact: e
  - Verified fact: s
  - Verified fact:  
  - Verified fact: b
  - Verified fact: o
  - Verified fact: u
  - Verified fact: n
  - Verified fact: c
  - Verified fact: e
  - Verified fact: d
  - Verified fact:  
  - Verified fact: l
  - Verified fact: i
  - Verified fact: g
  - Verified fact: h
  - Verified fact: t
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: "
  - Verified fact: c
  - Verified fact: r
  - Verified fact: i
  - Verified fact: t
  - Verified fact: i
  - Verified fact: c
  - Verified fact: a
  - Verified fact: l
  - Verified fact:  
  - Verified fact: t
  - Verified fact: o
  - Verified fact:  
  - Verified fact: t
  - Verified fact: r
  - Verified fact: u
  - Verified fact: l
  - Verified fact: y
  - Verified fact:  
  - Verified fact: g
  - Verified fact: r
  - Verified fact: o
  - Verified fact: u
  - Verified fact: n
  - Verified fact: d
  - Verified fact: i
  - Verified fact: n
  - Verified fact: g
  - Verified fact:  
  - Verified fact: c
  - Verified fact: h
  - Verified fact: a
  - Verified fact: r
  - Verified fact: a
  - Verified fact: c
  - Verified fact: t
  - Verified fact: e
  - Verified fact: r
  - Verified fact: s
  - Verified fact: "
  - Verified fact:  
  - Verified fact: i
  - Verified fact: n
  - Verified fact:  
  - Verified fact: t
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: w
  - Verified fact: o
  - Verified fact: r
  - Verified fact: l
  - Verified fact: d
  - Verified fact: .
