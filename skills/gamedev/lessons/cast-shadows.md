# Cast and contact shadows

Also called: cast shadow, contact shadow, penumbra, ambient occlusion.

A shadow tells the player where a thing is. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/cast-shadows/

## Symptoms

- object floats
- looks composited
- looks fake

## Use it when

When characters or props float, when players misjudge a jump, and in key art put together from several pieces. Flat interfaces and icons may leave both out.

## Not when

Flat UI and icon work may omit both.

## Targets and checks

Shadow direction vectors agree within a few degrees; min luminance sits at contact. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give every grounded object a contact occlusion (tight, dark, under 5% of object size) plus a directional cast shadow with penumbra growing with distance. All cast directions share one light.

- **Unity:** Turn on Contact Shadows in HDRP, or use SSAO plus a blob or decal under characters in URP, on top of the main shadow map.
- **Unreal:** Set Contact Shadow Length on the light, and add a capsule shadow or ambient occlusion where the shadow map is too coarse at the feet.
- **Godot:** Enable SSAO in the Environment for the contact, and lower the shadow bias of the light if shadows detach from the feet.

## Traps

One blurry gray ellipse under everything. Pure black shadows outdoors, where the sky fills them. Leaving out the contact shadow because it looks like a small detail. A realistic shadow far beside a jumping hero, when the player needs to know where he lands.

## In VR

A shadow under hands and held objects tells the player how high they are. A cheap blob shadow does this where real ones cost too much.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Lights and Shadows](https://ciechanow.ski/lights-and-shadows/) (Bartosz Ciechanowski, 2020). Drag lamps and watch penumbras form. Superb.
- [How to Render](https://openlibrary.org/works/OL24341734W) (Scott Robertson and Thomas Bertling, 2014). How to construct shadows exactly.
- [Checker shadow illusion](https://en.wikipedia.org/wiki/Checker_shadow_illusion) (Wikipedia, after Edward Adelson). Shadows change how you judge everything under them.
- [MIGS 2007: Nintendo's Koizumi On The Path From Garden To Galaxy](https://www.gamedeveloper.com/game-platforms/migs-2007-nintendo-s-koizumi-on-the-path-from-garden-to-i-galaxy-i-) (Game Developer, 2007). Why the shadow in Mario falls straight down, by a director of Mario games.
  - Verified fact: S
  - Verified fact: i
  - Verified fact: n
  - Verified fact: c
  - Verified fact: e
  - Verified fact:  
  - Verified fact: S
  - Verified fact: u
  - Verified fact: p
  - Verified fact: e
  - Verified fact: r
  - Verified fact:  
  - Verified fact: M
  - Verified fact: a
  - Verified fact: r
  - Verified fact: i
  - Verified fact: o
  - Verified fact:  
  - Verified fact: 6
  - Verified fact: 4
  - Verified fact:  
  - Verified fact: e
  - Verified fact: v
  - Verified fact: e
  - Verified fact: r
  - Verified fact: y
  - Verified fact:  
  - Verified fact: f
  - Verified fact: l
  - Verified fact: o
  - Verified fact: a
  - Verified fact: t
  - Verified fact: i
  - Verified fact: n
  - Verified fact: g
  - Verified fact:  
  - Verified fact: o
  - Verified fact: b
  - Verified fact: j
  - Verified fact: e
  - Verified fact: c
  - Verified fact: t
  - Verified fact:  
  - Verified fact: h
  - Verified fact: a
  - Verified fact: s
  - Verified fact:  
  - Verified fact: a
  - Verified fact:  
  - Verified fact: s
  - Verified fact: h
  - Verified fact: a
  - Verified fact: d
  - Verified fact: o
  - Verified fact: w
  - Verified fact:  
  - Verified fact: d
  - Verified fact: i
  - Verified fact: r
  - Verified fact: e
  - Verified fact: c
  - Verified fact: t
  - Verified fact: l
  - Verified fact: y
  - Verified fact:  
  - Verified fact: b
  - Verified fact: e
  - Verified fact: l
  - Verified fact: o
  - Verified fact: w
  - Verified fact:  
  - Verified fact: i
  - Verified fact: t
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: r
  - Verified fact: e
  - Verified fact: g
  - Verified fact: a
  - Verified fact: r
  - Verified fact: d
  - Verified fact: l
  - Verified fact: e
  - Verified fact: s
  - Verified fact: s
  - Verified fact:  
  - Verified fact: o
  - Verified fact: f
  - Verified fact:  
  - Verified fact: t
  - Verified fact: h
  - Verified fact: e
  - Verified fact:  
  - Verified fact: l
  - Verified fact: i
  - Verified fact: g
  - Verified fact: h
  - Verified fact: t
  - Verified fact: .
  - Verified fact:  
  - Verified fact: K
  - Verified fact: o
  - Verified fact: i
  - Verified fact: z
  - Verified fact: u
  - Verified fact: m
  - Verified fact: i
  - Verified fact: :
  - Verified fact:  
  - Verified fact: i
  - Verified fact: t
  - Verified fact:  
  - Verified fact: m
  - Verified fact: a
  - Verified fact: y
  - Verified fact:  
  - Verified fact: n
  - Verified fact: o
  - Verified fact: t
  - Verified fact:  
  - Verified fact: b
  - Verified fact: e
  - Verified fact:  
  - Verified fact: r
  - Verified fact: e
  - Verified fact: a
  - Verified fact: l
  - Verified fact: i
  - Verified fact: s
  - Verified fact: t
  - Verified fact: i
  - Verified fact: c
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: b
  - Verified fact: u
  - Verified fact: t
  - Verified fact:  
  - Verified fact: i
  - Verified fact: t
  - Verified fact:  
  - Verified fact: i
  - Verified fact: s
  - Verified fact:  
  - Verified fact: m
  - Verified fact: u
  - Verified fact: c
  - Verified fact: h
  - Verified fact:  
  - Verified fact: e
  - Verified fact: a
  - Verified fact: s
  - Verified fact: i
  - Verified fact: e
  - Verified fact: r
  - Verified fact:  
  - Verified fact: t
  - Verified fact: o
  - Verified fact:  
  - Verified fact: p
  - Verified fact: l
  - Verified fact: a
  - Verified fact: y
  - Verified fact: .
- [Iwata Asks: Super Mario 3D Land](https://www.nintendo.co.uk/Iwata-Asks/Iwata-Asks-SUPER-MARIO-3D-LAND/Vol-1-SUPER-MARIO-3D-LAND/4-It-s-So-High-I-m-Scared-/4-It-s-So-High-I-m-Scared--216999.html) (Nintendo, 2011). The rule as its developers state it: the shadow of a coin shows where to jump.
- [Moving cast shadows induce apparent motion in depth](https://kerstenlab.psych.umn.edu/demos/shadows) (Daniel Kersten, Pascal Mamassian, David Knill, 1997). The experiment behind the demo: one ball, one path, and a shadow that decides whether it slides or rises.
