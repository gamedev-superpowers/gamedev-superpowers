# A moving highlight

Also called: specular highlight, roughness, metallic workflow, PBR.

Tell a polished surface from a matte one by moving a lamp. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/surface-finish/

## Symptoms

- paint looks too polished
- highlights spread too far
- everything looks like shiny plastic
- a matte prop has a bright glare spot

## Use it when

On every surface that light moves across, because roughness is what tells wet from dry and polished from worn. Set it before the fine detail. In flat, unlit or pixel styles leave it out, and draw a highlight by hand where the material has to be read.

## Not when

Use a simpler unlit material when the artwork must stay constant under changing light.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Roughness: how wide and how dim the highlight is.
- How the roughness texture is imported: read as sRGB, 0.5 becomes 0.21 and matte paint turns glossy.
- Metallic: tints the highlight with the base color and removes the diffuse color. Halfway values look like neither.
- What there is to reflect: with no sky or probe, polished surfaces look flat whatever the roughness.
- Lamp size, bloom and exposure: each widens or blows out the same highlight without the material changing.

## Shipping bar

What a shipped version does that a first working version leaves out: Materials are authored as base color, roughness and metallic instead of a painted specular intensity, nonmetals share one fixed reflectance of 4 percent, metallic is 0 or 1 with layer masks describing the transitions, small crevices get their own cavity map, and prefiltered environment reflections give every finish something to show.

Signs of the first-try version, to look for in a render or a run:
- Metallic sits at middle values across whole surfaces
- Paint and plastic have different reflection strengths set by hand
- Glossy objects look black or flat for lack of an environment
- One roughness value covers an entire object
- Crevices shine as brightly as raised parts

From [Real Shading in Unreal Engine 4](https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf).

## Targets and checks

At fixed metallic and exposure, set roughness to 0.1, 0.3, 0.5, 0.7 and 0.9: the highlight must get wider and dimmer at every step. Set metallic to 1 and check that the highlight takes the base color and the diffuse color disappears. Print one roughness texel in the shader and compare it with the value in the image file. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Fix a surface’s finish with roughness before touching its color. Give the material separate base color, roughness and metallic inputs. Use metallic 0 for paint, plastic, wood and stone and 1 for bare metal, not values between. Start roughness at 0.2 for polished, 0.5 for satin and 0.8 for matte, then tune by eye. Import roughness textures as linear data, never sRGB. Give the scene a sky or reflection probe, because a polished surface with nothing to reflect looks flat or black. Judge the result with one lamp moving across it, at a fixed exposure, next to a neutral sphere of the same roughness.

- **Unity:** URP and HDRP Lit use Smoothness, which is one minus roughness. Invert a roughness texture before packing it: URP reads smoothness from the alpha of the metallic or base map, HDRP from the alpha of the Mask Map.
- **Unreal:** Drive Roughness (0 mirror, 1 matte) and Metallic from separate inputs of the material and leave Specular at 0.5. Turn sRGB off on roughness and packed textures (the Masks compression setting does this).
- **Godot:** StandardMaterial3D: roughness (default 1.0) and metallic (default 0.0) are separate, and each takes a texture plus a channel (roughness_texture_channel). ORMMaterial3D reads both from one packed texture.

## In VR

Inspect tiny specular highlights in motion at eye resolution.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Background: Physics and Math of Shading](https://blog.selfshadow.com/publications/s2013-shading-course/hoffman/s2013_pbs_physics_math_notes.pdf) (Naty Hoffman, 2013). The clearest explanation of what Fresnel, microfacets and the BRDF terms mean physically, written for people who will implement them. Read it before the papers.
- [Physically-Based Shading at Disney](https://blog.selfshadow.com/publications/s2012-shading-course/burley/s2012_pbs_disney_brdf_notes_v3.pdf) (Brent Burley (Walt Disney Animation Studios), 2012). Source of alpha = roughness squared (a more even slider and better interpolation), the specular parameter that maps 0 to 1 onto F0 0 to 0.08, and the artist-first parameter set.
- [Real Shading in Unreal Engine 4](https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf) (Brian Karis (Epic Games), 2013). A shipped game's decisions one by one: GGX, Schlick-Smith with k = alpha/2, Schlick Fresnel with a Spherical Gaussian power, and the warning that the roughness remap for G is for analytic lights only.
- [Physically Based Rendering in Filament](https://google.github.io/filament/Filament.md.html) (Romain Guy, Mathias Agopian (Google), 2018). The best single page on the whole model: GGX, height-correlated Smith, Schlick, the roughness remap, the F0 and reflectance mapping, the white furnace test and multi-scatter compensation, all with copyable GLSL. Read sections on the specular BRDF and energy loss first.
- [Physically-based lighting in Call of Duty: Black Ops](https://advances.realtimerendering.com/s2011/Lazarov-Physically-Based-Lighting-in-Black-Ops%20(Siggraph%202011%20Advances%20in%20Real-Time%20Rendering%20Course).pptx) (Dimitar Lazarov, 2011). Why gloss maps mattered so much in Black Ops, and how the bumps lost in the mips are put into the gloss.

Shipped games:

- **Call of Duty: Black Ops**: Treyarch measures the variance of the normal map when textures are built and folds it into the authored gloss, so a surface gets rougher as its bumps disappear into the mips. This solved most of their specular intensity problems and tends to reduce specular aliasing. [Physically-based lighting in Call of Duty: Black Ops](https://advances.realtimerendering.com/s2011/Lazarov-Physically-Based-Lighting-in-Black-Ops%20(Siggraph%202011%20Advances%20in%20Real-Time%20Rendering%20Course).pptx)
