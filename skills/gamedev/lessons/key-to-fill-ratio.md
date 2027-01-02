# Key, fill and rim

Also called: three-point lighting, key light, fill light, rim light, lighting ratio.

Three lamps and one ratio decide how dramatic a face is. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/key-to-fill-ratio/

## Symptoms

- render looks flat
- no drama
- lighting looks amateur

## Use it when

For cutscenes, character select screens, portraits and hero shots, and when a scene has many lights and no shape. An overcast exterior has no key, so do not invent one.

## Not when

Overcast exteriors have no key; do not fake one.

## Targets and checks

Mean linear luminance of lit side divided by shadow side is near the target. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Set key first, then fill to a target ratio (2:1 friendly, 4:1 dramatic, 8:1 noir), then rim only where subject and background L differ by less than 0.1.

- **Unity:** Light with one key first, then raise the environment lighting intensity as fill. Give the rim its own Rendering Layer so that it hits only the character.
- **Unreal:** Use the Lighting Only view mode and one key first, then the Sky Light as fill. Give the rim its own Lighting Channel so that it hits only the character.
- **Godot:** Start with one key, then raise ambient_light_energy as fill. Limit the rim with light_cull_mask so that it hits only the character.

## Traps

Fill as strong as key. A rim light all the way around, as if the character were wearing neon. Lights that have no possible source in the scene, unless your style wants that.

## In VR

The player walks around the character, so a rim placed for one camera turns into a front light. Use a small Fresnel rim in the material.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Three-Point Lighting Setup Guide](https://www.studiobinder.com/blog/three-point-lighting-setup/) (StudioBinder). Placement and ratios with diagrams.
- [Painting with Light](https://openlibrary.org/works/OL3522297W) (John Alton, 1949). The book that named much of this.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). Rim light used to make characters readable in a fast game.
- [Lighting design fundamentals: using contrast in your game](https://www.gamedeveloper.com/art/lighting-design-fundamentals-using-contrast-in-your-game) (Game Developer). The ratios of film and television, and what to start with in a game.
  - Verified fact: T
  - Verified fact: V
  - Verified fact:  
  - Verified fact: c
  - Verified fact: o
  - Verified fact: m
  - Verified fact: e
  - Verified fact: d
  - Verified fact: i
  - Verified fact: e
  - Verified fact: s
  - Verified fact:  
  - Verified fact: 2
  - Verified fact: :
  - Verified fact: 1
  - Verified fact:  
  - Verified fact: o
  - Verified fact: r
  - Verified fact:  
  - Verified fact: 3
  - Verified fact: :
  - Verified fact: 1
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: a
  - Verified fact: b
  - Verified fact: o
  - Verified fact: v
  - Verified fact: e
  - Verified fact:  
  - Verified fact: 7
  - Verified fact: :
  - Verified fact: 1
  - Verified fact:  
  - Verified fact: o
  - Verified fact: r
  - Verified fact:  
  - Verified fact: 8
  - Verified fact: :
  - Verified fact: 1
  - Verified fact:  
  - Verified fact: f
  - Verified fact: o
  - Verified fact: r
  - Verified fact:  
  - Verified fact: t
  - Verified fact: h
  - Verified fact: r
  - Verified fact: i
  - Verified fact: l
  - Verified fact: l
  - Verified fact: e
  - Verified fact: r
  - Verified fact: s
  - Verified fact:  
  - Verified fact: a
  - Verified fact: n
  - Verified fact: d
  - Verified fact:  
  - Verified fact: a
  - Verified fact: c
  - Verified fact: t
  - Verified fact: i
  - Verified fact: o
  - Verified fact: n
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: u
  - Verified fact: p
  - Verified fact:  
  - Verified fact: t
  - Verified fact: o
  - Verified fact:  
  - Verified fact: 2
  - Verified fact: 0
  - Verified fact: :
  - Verified fact: 1
  - Verified fact:  
  - Verified fact: f
  - Verified fact: o
  - Verified fact: r
  - Verified fact:  
  - Verified fact: f
  - Verified fact: i
  - Verified fact: l
  - Verified fact: m
  - Verified fact:  
  - Verified fact: n
  - Verified fact: o
  - Verified fact: i
  - Verified fact: r
  - Verified fact: .
  - Verified fact:  
  - Verified fact: F
  - Verified fact: o
  - Verified fact: r
  - Verified fact:  
  - Verified fact: a
  - Verified fact:  
  - Verified fact: g
  - Verified fact: a
  - Verified fact: m
  - Verified fact: e
  - Verified fact: ,
  - Verified fact:  
  - Verified fact: b
  - Verified fact: e
  - Verified fact: g
  - Verified fact: i
  - Verified fact: n
  - Verified fact:  
  - Verified fact: n
  - Verified fact: e
  - Verified fact: a
  - Verified fact: r
  - Verified fact:  
  - Verified fact: 3
  - Verified fact: :
  - Verified fact: 1
  - Verified fact: .
