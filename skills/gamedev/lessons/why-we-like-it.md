# Why we like what we like

Also called: processing fluency, inverted U, complexity.

Easy to read, with something left to find. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/why-we-like-it/

## Symptoms

- forgettable
- generic looking

## Use it when

When something is clean and forgettable, or rich and tiring: world maps, key art, hubs, menus and every place where players spend a long time. Warnings and signs only need to be easy. A maze or a junk shop may be hard to take in, because that is the point of it.

## Not when

Signage and warnings need only the first.

## Targets and checks

A blurred view names the subject; a full view shows at least one secondary discovery.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Check two things separately: does the main structure read in under one second, and is there secondary detail that appears only on closer inspection. Fix the first before adding the second.

- **Unity:** Check the far read with a small RenderTexture and the near read with detail that only appears at LOD0 or through a detail map.
- **Unreal:** Check the far read with a low screen percentage, and add the near read with detail textures and decals that fade out with distance.
- **Godot:** Check the far read in a small SubViewport, and add near detail with a detail texture on StandardMaterial3D or Decal nodes with distance fade.

## Traps

Taking "simple" for "empty". Spreading trees, rocks and crates evenly over a level, so that no place looks like a place. Adding detail to a picture whose big shapes are unclear. Making every part new at once, so that there is nothing familiar to hold on to.

## In VR

Players can lean in, so near detail pays off within arm’s reach. Keep the wide view simple, since it surrounds them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Processing Fluency and Aesthetic Pleasure](https://pages.ucsd.edu/~pwinkielman/reber-schwarz-winkielman-beauty-PSPR-2004.pdf) (Reber, Schwarz and Winkielman, 2004). The case that ease of processing is what beauty feels like.
- [Level Design: Readability](https://blendogames.com/news/post/2026-06-xx-leveldesign_readability/) (Brendon Chung, Blendo Games, 2026). How a level stays easy to keep in your head, from the maker of Skin Deep.
- [Berlyne Revisited](https://pmc.ncbi.nlm.nih.gov/articles/PMC5095118) (Marin et al., 2016). A careful test of the "medium complexity is best" idea, with mixed results.
- [The role of visual complexity and prototypicality regarding first impression of websites](https://research.google.com/pubs/archive/38315.pdf) (Tuch et al., 2012). Low complexity and familiar layouts won the first glance on websites.
