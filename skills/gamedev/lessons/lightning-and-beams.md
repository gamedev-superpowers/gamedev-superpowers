# Lightning and beams

Also called: lightning bolt effect, electricity VFX, chain lightning, laser beam, beam effect, midpoint displacement, beam renderer, tesla arc, electric arc.

Jag it at several sizes, strike it again and again, and light the room. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/lightning-and-beams/

## Symptoms

- lightning looks like a straight laser
- lightning looks like a zigzag drawing
- the bolt flickers like TV static
- the beam vanishes from some angles
- bright dots at the joints of the line
- lightning does not light the room
- the beam goes through walls
- chain lightning looks disconnected from its targets

## Use it when

Generate bolts when the ends move or are not known in advance: chain lightning, a tesla coil, a tether between two players. For one fixed thunderbolt in a cutscene, a painted flipbook gives an artist more control. A laser or healing beam needs no jagging at all, only width, a scrolling texture and good ends.

## Not when

Do not jag a laser, a healing beam or a tow cable; they read by being smooth. Do not replace the shape on every frame. Do not use full-screen white flashes for strikes that repeat.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- push size: calm thread or violent arc
- rounds: how fine the crackle is
- branch count and brightness: richness against a clear target
- re-strike interval: nervous against noisy
- core and glow width: heat and thickness
- facing method: whether it survives every angle
- light and marks: whether it belongs to the scene
- bloom and color: perceived energy
- sound: the crack that sells the strike

## Targets and checks

Freeze a frame and check that big bends and small kinks are both visible and that only the trunk reaches the target. Orbit the camera, including looking down the beam. Sweep the target behind a wall and confirm the bolt stops at it. Capture one second: no more than three flashes of 10 percent brightness or more may cover a fifth of the screen. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Generate the bolt between two world points with midpoint displacement: 4 to 6 rounds, a push starting at 10 to 20 percent of the length and halving each round, perpendicular to the segment and to the view. Add branches at some of the first splits, about 0.7 of the half they leave, within 30 degrees and half as bright. Draw camera-facing strips with a thin hot core and a wider soft glow, additive, joined at shared vertices. Make a new bolt every 4 to 10 frames at 60 fps, cross-fade with the previous one and jitter points slightly in between. Raycast to find the end, put a flash and a mark there, and add a light there that varies by less than 10 percent, because re-strikes come faster than three a second and a room that flashes with them is unsafe. Add a reduced-flash setting. Tune from these values.

- **Unity:** Line Renderer fed with SetPositions, Alignment set to View, a widthCurve and an additive material; one renderer per branch or one generated mesh. Add a Light at the impact.
- **Unreal:** Niagara beam emitter (Beam Emitter Setup, Spawn Beam and Beam Width modules) with Jitter Position and Update Beam for crackle, a Ribbon Renderer, and a Light Renderer for the ends.
- **Godot:** Build the strip in an ImmediateMesh or ArrayMesh at each re-strike, with an unshaded additive material; in 2D use Line2D. An OmniLight3D or PointLight2D at the hit.

## Traps

One jag at a single size. A brand new shape on every frame, which reads as noise. Branches as bright as the trunk. Glow sprites overlapping at the joints and showing as a string of bright dots. A bolt that lights nothing and leaves no mark. A beam that carries on through a wall because nobody traced where it should end.

## In VR

A camera-facing strip computed for one point between the eyes must be shared by both, or the bolt splits. Keep bright strikes out of the near field and prefer crossed strips up close.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Lightning Bolts](https://www.drilian.com/posts/2009.02.25-lightning-bolts/) (JoshJers' Ramblings, 2009). The whole recipe in one short page: displacement, branches, joints and how to animate two bolts.
- [tr_surface.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/renderer/tr_surface.c) (id Software, 1999, DoRailCore and RB_SurfaceLightningBolt). How a shipped shooter gave a beam width from every angle with a few quads.
- [Quake III Arena source: cg_weapons.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/cgame/cg_weapons.c) (id Software, 2005, CG_LightningBolt and CG_AddPlayerWeapon). Tracing the beam to what it hits, the impact flare and the flickering light.
- [How to Generate Shockingly Good 2D Lightning Effects](https://code.tutsplus.com/how-to-generate-shockingly-good-2d-lightning-effects--gamedev-2681t) (Envato Tuts+, tutorial). A step-by-step 2D version with glowing segments, additive blending and branches.
- [Physically Based Animation and Rendering of Lightning](https://gamma.cs.unc.edu/LIGHTNING/lightning.pdf) (Theodore Kim, Ming C. Lin, 2004). Where the branching shape comes from, for anyone who wants it to grow the way real arcs do.
- [Rendering Lo-fi Lightning](https://gamedeveloper.com/programming/rendering-lo-fi-lightning) (Game Developer blog, blog post). A cheaper take on the physical model that makes a bolt grow cell by cell toward its target.
- [How to create a beam effect in Niagara](https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-create-a-beam-effect-in-niagara-for-unreal-engine) (Epic Games, docs). The beam modules and the jitter that makes a smooth beam crackle.
- [LineRenderer](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/LineRenderer.html) (Unity Technologies, 2026). Positions, width curve and camera alignment for a line drawn from code.
