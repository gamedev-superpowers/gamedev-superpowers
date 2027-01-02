# How we recognize materials

Also called: roughness, metalness, Fresnel, specular, PBR.

The color of the shine says metal, its size says smooth. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/reading-materials/

## Symptoms

- metal looks like plastic
- everything looks like the same material

## Use it when

When gold looks like plastic, or when everything in an inventory seems made of one material. Stylized work can paint highlights as shapes and still keep the tint rule.

## Not when

Stylized work may paint highlights as shapes; keep the tint rule.

## Targets and checks

Highlight hue equals light hue on dielectrics and base hue on metals. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Set roughness and metalness before albedo detail. For metals: diffuse 0, specular tinted by base color. For dielectrics: specular F0 about 0.04, untinted. Include Fresnel.

- **Unity:** In the Lit shader set Metallic to 0 or 1 and choose Smoothness before any detail. Place a reflection probe, or metal has nothing to reflect.
- **Unreal:** Set Metallic to 0 or 1 and choose Roughness before any detail. Leave Specular at 0.5, and check that a Reflection Capture or Lumen covers the place.
- **Godot:** Set metallic to 0 or 1 and choose roughness before any detail. Add a ReflectionProbe, or metal has nothing to reflect.

## Traps

White highlights on gold or copper. The same soft gradient on every object. Scratches and dirt added to a material whose highlight is still wrong.

## In VR

Highlights differ between the eyes and shimmer on rough detail. Raise roughness with distance, and check polished metal in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Physically Based: material values database](https://physicallybased.info/) (Anton Palmqvist). Measured values for real materials.
- [Physically Based Rendering in Filament](https://google.github.io/filament/Filament.md.html) (Romain Guy, Mathias Agopian (Google), 2018). How a renderer models this, in readable docs.
- [Fresnel equations](https://en.wikipedia.org/wiki/Fresnel_equations) (Wikipedia). Why glancing angles turn into mirrors.
- [How to Render](https://openlibrary.org/works/OL24341734W) (Scott Robertson and Thomas Bertling, 2014). Rendering matte, gloss and chrome by hand.
