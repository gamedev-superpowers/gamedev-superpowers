# Multiple-scattering energy compensation

Also called: multiple scattering, energy compensation, Kulla-Conty, white furnace test, directional albedo, energy preservation, average Fresnel, microfacet, GGX.

Give a rough metal back the light it loses, with one extra lobe built from a small table. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/multiscatter-energy/

## Symptoms

- rough metal looks darker than polished metal
- roughness slider on a metal also changes its brightness
- rough gold or copper looks pale after I fixed the darkening
- artists raise base color on rough metals to compensate

## Use it when

Use it when rough metals, or any rough specular lobe, render darker than polished ones in a white furnace test, and you can spare two lookups shared across lights at a shading point and a third for each incident direction. It gets the angle dependence and the color of tinted metals right, which a single scale factor does not. If you cannot afford the lookups, the cheaper rescale in the microfacet lesson multiplies the existing lobe using a single lookup. Skip it for cloth, hair and skin, which use other lobes, and for stylised looks where a ramp is easier to direct. On a dielectric the effect is small because F0 is small, so it matters mostly for metals and rough, strong specular.

## Not when

Do not add it to cloth, hair or skin lobes, or to stylised looks where highlights are drawn. Do not index a separate table per anisotropy axis. Do not demand that a tinted metal reads 100 percent in a furnace, since Fresnel absorption is real. Do not reuse tables baked with a different D or V.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The tables E(mu, roughness) and Eavg(roughness): baked with the same D and visibility terms as the shader, or the lobe returns the wrong amount.
- The Fresnel factor on the added lobe: it decides the colour and brightness of tinted metals.
- Full added lobe (two directional lookups plus the average) or a per-channel scale of the existing lobe (one lookup, shared with image-based lighting).
- Where it applies: analytic lights, image-based lighting or both. Applied to one only, the two disagree on rough metals.

## Shipping bar

What a shipped version does that a first working version leaves out: Imageworks adds a compensation lobe built from a 32 by 32 table of directional albedo and a 32-entry average, and multiplies it by a factor made from the average Fresnel, so a tinted metal keeps its colour across the roughness range with slightly more saturation.

Signs of the first-try version, to look for in a render or a run:
- A rough white metal reads far below 1 in a white furnace: the talk puts the missing energy close to 60% at roughness 1
- Rough gold looks dull next to polished gold

Measured cost: The 32 by 32 table is about 4 KB as floats, plus the 32-entry average, and the lookups for each light or probe sample.

From [Revisiting Physically Based Shading at Imageworks](https://blog.selfshadow.com/publications/s2017-shading-course/imageworks/s2017_pbs_imageworks_slides_v2.pdf).

## Targets and checks

Run three checks. White furnace: base color 1, metallic 1, spheres at roughness 0, 0.25, 0.5, 0.75 and 1 in a uniform white environment with tone mapping off; each sphere's mean should be within 3 percent of 1.0 (a starting threshold), and without the lobe the roughness 1 sphere should read well below 1. Identity: for roughness 0.1, 0.5 and 1 and for several view cosines, integrate the added lobe over the light hemisphere on a grid finer than the table and compare with 1 - E(mu); with Fresnel = 1 they should agree within about 2 percent. Tinted metal: render gold-like f0 with and without the Fresnel factor and confirm the factor reduces brightness, keeps the colour close to the single-bounce colour with at most slight extra saturation, and that no channel exceeds the single-bounce value plus (1 - E). Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First render the furnace spheres with the material you have. If the rough white metal already matches the room, stop: the engine compensates. Otherwise add Kulla-Conty multiple-scattering compensation to your GGX specular lobe. Offline, integrate the single-scatter lobe with Fresnel = 1 using the same D and Smith visibility as the shader: E[roughness][mu] on a 32 x 32 grid (4 KB as floats) and Eavg[roughness] = 2 * integral of E * mu dmu on 32 entries. At runtime, per light or per probe sample: Eo = E(NoV), Ei = E(NoL), Ea = Eavg. Favg = f0 + (1 - f0) / 21 for Schlick Fresnel. Fms = Favg^2 * Ea / (1 - Favg * (1 - Ea)). Add fms = Fms * (1 - Eo) * (1 - Ei) / (pi * max(1 - Ea, 1e-4)) to D * V * F, then multiply by NoL. Index E by cosine and roughness and Eavg by roughness alone. Reuse those tables as an approximation for anisotropic surfaces. Add a debug view of the white furnace and a view of 1 - E.

- **Unity:** HDRP Lit already compensates by rescaling its specular lobe (LIT_USE_GGX_ENERGY_COMPENSATION in Lit.hlsl), so never add this lobe on top of it. For URP Lit, render the furnace spheres to see. A custom Shader Graph function or HDRP custom lighting needs the two tables as a 2D texture and a 1D texture, baked offline with the same BRDF.
- **Unreal:** Project Settings > Rendering has Enable Energy Conservation on Material, which its description limits to the Path Tracer. Render the furnace spheres in the renderer you ship to see what you have. A custom shading path needs the two tables as texture assets.
- **Godot:** Forward+ rescales specular for multiple scattering since 4.5, so never add this lobe to a StandardMaterial3D there. Mobile and Compatibility do not. In a custom spatial shader, sample the two tables as textures in light().

## Traps

Baking E with a different distribution or visibility term from the one in the shader, so the added lobe returns more or less than is missing. Leaving the Fresnel factor off, which makes tinted metals pale and too bright. Using the first version of the factor from the slides without checking it against a reference, since the appendix says it comes out too bright. Expecting a tinted metal to read 100 percent in a furnace: absorption is real there, so the target is the single-bounce curve plus the lobe, not the room. A table too coarse near grazing angles at low roughness, where E changes fastest: check that the lobe's integrated reflectance matches 1 − E at several angles. Building a separate table for each anisotropic axis: the talk reuses one indexed by roughness.

## In VR

Share the tables between eyes. Evaluate Eo and Ea once per shading point, then Ei per incident direction. Measure the extra work in stereo.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Revisiting Physically Based Shading at Imageworks](https://blog.selfshadow.com/publications/s2017-shading-course/imageworks/s2017_pbs_imageworks_slides_v2.pdf) (Christopher Kulla, Alejandro Conty (Sony Pictures Imageworks), 2017). The source for this lesson: the furnace loss, the (1 − E) lobe and why its albedo is exact, the 32 by 32 table, the average-Fresnel factor and the appendix correction.
  - Verified fact: Precompute E(mu, roughness) on a 32x32 LUT and Eavg(roughness) = 2 * integral_0^1 E(mu) * mu dmu on a 32-entry 1D table using the exact same D and V terms as the shader.
  - Verified fact: Uncolored compensation lobe: f_ms(wo, wi) = (1 - E(mu_o)) * (1 - E(mu_i)) / (pi * max(1 - Eavg, 1e-4)), whose directional albedo is identically 1 - E(mu).
  - Verified fact: Average Fresnel for Schlick: F_avg = F0 + (1 - F0) / 21; multi-scatter color term F_ms = (F_avg^2 * Eavg) / (1 - F_avg * (1 - Eavg)).
- [Practical multiple scattering compensation for microfacet models](https://blog.selfshadow.com/publications/turquin/ms_comp_final.pdf) (Emmanuel Turquin (Industrial Light & Magic), 2019). A cheaper compensation to compare against, with furnace tests and a comparison with Kulla-Conty and a stochastic reference.
- [Physically Based Rendering in Filament](https://google.github.io/filament/Filament.md.html) (Romain Guy, Mathias Agopian (Google), 2018). Shows the cheaper lobe rescaling approximation in a shipping renderer, with copyable GLSL for the lookup.
  - Verified fact: Filament applies the compensation as a per-channel scale of the specular lobe, energyCompensation = 1.0 + f0 * (1.0 / dfg.y - 1.0), where dfg.y is the lobe's integral with Fresnel = 1, read from the same DFG table used for image-based lighting.
