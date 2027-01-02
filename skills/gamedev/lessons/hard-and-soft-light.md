# Hard light, soft light

Also called: penumbra, softbox, area light, diffusion.

The size of the lamp decides, not its strength. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hard-and-soft-light/

## Symptoms

- light is too harsh
- shadow edges look wrong

## Use it when

When light feels harsh, when old skin or stone looks too smooth, and when shadow edges disagree with the weather. Raise the fill instead when only the contrast is too strong.

## Not when

Do not soften shadows by blurring uniformly; blur must grow with distance.

## Targets and checks

Penumbra width divided by occluder distance equals tan(angular size) approximately. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Set source angular size deliberately: about 0.5 degrees for sun, 30+ degrees for soft window or softbox. Match penumbra width and terminator softness.

- **Unity:** Set Angular Diameter on a directional light in HDRP, or use baked area lights. URP soft shadows blur by a fixed amount, so choose Low, Medium or High.
- **Unreal:** Set Source Angle on the directional light and Source Radius on local lights. Virtual shadow maps use both for the penumbra.
- **Godot:** Set light_angular_distance on DirectionalLight3D and light_size on other lights above zero for shadows that soften with distance.

## Traps

A sharp cast shadow with a blurry terminator, or the reverse. Soft shadows at noon in a desert. Assuming a weak lamp is a soft one.

## In VR

Soft shadows that grow with distance cost many samples. Bake them for the set, and keep sharp or blob shadows for what moves.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Lights and Shadows](https://ciechanow.ski/lights-and-shadows/) (Bartosz Ciechanowski, 2020). Shows exactly how source size makes a penumbra.
- [Three-Point Lighting Setup Guide](https://www.studiobinder.com/blog/three-point-lighting-setup/) (StudioBinder). Practical notes on softening a key light.
- [Painting with Light](https://openlibrary.org/works/OL3522297W) (John Alton, 1949). What each kind of light says.
- [3D lights and shadows](https://docs.godotengine.org/en/stable/tutorials/3d/lights_and_shadows.html) (Godot Engine contributors, 2026). The size of a lamp as a setting.
  - Verified fact: A
  - Verified fact: n
  - Verified fact: g
  - Verified fact: u
  - Verified fact: l
  - Verified fact: a
  - Verified fact: r
  - Verified fact:  
  - Verified fact: D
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
  - Verified fact: t
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: s
  - Verified fact: i
  - Verified fact: z
  - Verified fact: e
  - Verified fact:  
  - Verified fact: o
  - Verified fact: f
  - Verified fact:  
  - Verified fact: a
  - Verified fact:  
  - Verified fact: d
  - Verified fact: i
  - Verified fact: r
  - Verified fact: e
  - Verified fact: c
  - Verified fact: t
  - Verified fact: i
  - Verified fact: o
  - Verified fact: n
  - Verified fact: a
  - Verified fact: l
  - Verified fact:  
  - Verified fact: l
  - Verified fact: i
  - Verified fact: g
  - Verified fact: h
  - Verified fact: t
  - Verified fact:  
  - Verified fact: i
  - Verified fact: n
  - Verified fact:  
  - Verified fact: d
  - Verified fact: e
  - Verified fact: g
  - Verified fact: r
  - Verified fact: e
  - Verified fact: e
  - Verified fact: s
  - Verified fact: .
  - Verified fact:  
  - Verified fact: F
  - Verified fact: o
  - Verified fact: r
  - Verified fact:  
  - Verified fact: t
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: S
  - Verified fact: u
  - Verified fact: n
  - Verified fact:  
  - Verified fact: s
  - Verified fact: e
  - Verified fact: e
  - Verified fact: n
  - Verified fact:  
  - Verified fact: f
  - Verified fact: r
  - Verified fact: o
  - Verified fact: m
  - Verified fact:  
  - Verified fact: E
  - Verified fact: a
  - Verified fact: r
  - Verified fact: t
  - Verified fact: h
  - Verified fact:  
  - Verified fact: i
  - Verified fact: t
  - Verified fact:  
  - Verified fact: i
  - Verified fact: s
  - Verified fact:  
  - Verified fact: a
  - Verified fact: b
  - Verified fact: o
  - Verified fact: u
  - Verified fact: t
  - Verified fact:  
  - Verified fact: 0
  - Verified fact: .
  - Verified fact: 5
  - Verified fact: .
