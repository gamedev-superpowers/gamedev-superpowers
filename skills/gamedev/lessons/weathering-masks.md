# Weathering: wear, dirt, wetness and snow

Also called: procedural wear, edge wear, cavity dirt, wet surfaces, wetness shader, puddles, rain wetness, snow accumulation, procedural snow, moss mask, smart material, smart mask, curvature mask, dirt mask, dynamic weather materials, material layering, world aligned blend, up vector blend, weathering, environmental storytelling.

Drive dirt, edge wear, rain and snow from a few masks instead of repainting every asset. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/weathering-masks/

## Symptoms

- dirt and wear need to appear on any asset without hand painting each one
- i want rain to make the world wet and leave puddles
- snow should cover only the tops of objects and not the undersides
- wet surfaces look like plastic or are too dark everywhere, even on metal
- the edges of my props look too clean and brand new
- props look generic
- weathering looks random

## Use it when

Use it for reusable assets in a world whose conditions change (rain, seasons, snow), for modular kits that should not look new and identical, and for props that need an aged look without a unique texture each. Pick the source of each mask: baked curvature and AO for edge wear and grime on static meshes, painted vertex colors for art direction, world-space normal and height for snow, dust and moss, and a height or vertex mask for puddles. If the weather is fixed in your game, bake it into the textures instead (Lagarde's Remember Me used ready-made wet textures because its rain was static: fit the feature to the game). Do not run an expensive runtime mask when a baked texture does the same job, and do not use world-up masks on objects that rotate freely and should look the same from any side.

## Not when

If the conditions do not change at runtime, bake the weathering into the textures (a Substance smart material or generator): it is cheaper, art-directable and exact. Do not use screen-space curvature for edge wear on low-poly assets; bake it. Do not run all four effects on every pixel of a mobile game: turn on only the ones that change (usually wetness or snow), and use a decal or a vertex color blend for the rest. If a prop is rotated at will and should look the same from every side, a world-up snow mask will put snow on the wrong face.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Porosity: how much the color darkens. Without it, metal and glazed surfaces darken too.
- Roughness when wet: what makes a surface read as wet. Darkening alone reads as dirt.
- What there is to reflect: a puddle with no probe or screen-space reflection looks like dark paint.
- Shelter: which up-facing surfaces stay dry or clear of snow.
- Mask source: baked curvature and AO for wear and grime, slope and height for rain and snow.
- Noise: how clean the edge of each mask is.

## Shipping bar

What a shipped version does that a first working version leaves out: Accumulation is computed from how far the surface normal, normal map included, faces up, a top-down depth map keeps it off everything under cover, its edges thin out and are broken by noise, and objects pick up the ground material where they meet it, so no model needs a second painted texture set.

Signs of the first-try version, to look for in a render or a run:
- Snow or dust lies under roofs and inside objects
- It ends in a clean line at a fixed angle
- Rocks and props sit on snowy ground with clean bases
- Changing the amount means swapping textures

From [Company of Heroes 2 Rendering Tech: The cold facts of recreating the hardest winter conditions of World War 2](https://www.slideshare.net/proyZ/daniel-barrero-coh2renderingtech).

## Targets and checks

Add one debug view per mask (edge wear, cavity, wet, pool, snow) in grayscale, and check each on a cube, a sphere and a rotated prop. Check that on an exposed horizontal patch at wet = 1 and porosity 1 the albedo is multiplied by 0.2 (Lagarde's chosen floor; his measured data spans 0.2 to 1.0), that a metal albedo does not change, and that puddle pixels have roughness near 0.02 and a flat normal. At snow = 1 the faces with dot(worldNormal, worldUp) below 0.5 must be unchanged, and a surface under a roof must stay clear. Compare GPU time with all effects on and with all at 0; the branch for amount 0 should cost close to nothing if you skip it. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

After the base material, sample curvature (0.5 flat), AO, height (0 low to 1 high) and object-space noise n in [0,1]. Wear painted metal with smoothstep(0.55, 0.75, curvature + (n − 0.5) × 0.3) × dirt. Blend toward the exposed metal’s color, roughness and metallic value. Darken cavities by (1 − AO)² × dirt. Compute upDot = saturate(dot(worldNormal, worldUp)) and exposed = 1 − shelter from a top-down depth test. Use localWet = wet × exposed. Set porosity = smoothstep(0.4, 0.8, roughness) × (1 − metallic), factor = lerp(1, 0.2, porosity). Multiply albedo by lerp(1, factor, localWet) and roughness by lerp(1, factor, 0.5 × localWet). Pool = saturate((0.6 × localWet − height) × 8) × upDot. Blend toward geometric normal and roughness 0.02 there. Blend the snow material by smoothstep(0.55, 0.85, upDot + (n − 0.5) × 0.1) × snow × exposed. Show each mask separately.

- **Unity:** Lit and Terrain Lit have no weathering inputs. Build it as a Shader Graph subgraph from the Normal Vector node (World space) and the Position node (World space) with a noise node. Use baked curvature and AO packed into a mask texture or vertex colors. Wet or dirty patches can also come from decals: URP DBuffer Surface Data Albedo Normal MAOS changes base color, normal, metallic, smoothness and occlusion, so a decal can darken and gloss a spot. For terrain the Shader Graph Terrain Shaders sample has an Altitude Mask and a Terrain Angle Mask (white on flat, black on steep) that drive snow and rock automatically.
- **Unreal:** In a material, take the Pixel Normal in world space and use its Z (Unreal is Z-up) for the up mask; Absolute World Position drives height. With Generate Mesh Distance Fields enabled, DistanceToNearestSurface gives distance and DistanceFieldGradient gives direction. Inspect which surface is nearest before deriving contact masks. The receiver can detect itself. Paint masks with mesh vertex color, or write wetness into a Runtime Virtual Texture over the landscape. Water over a base layer can be built with Substrate's vertical layering. Check whether an upgraded project uses Substrate. Landscape Layer Blend can drive the wet and snowy variants of a layer.
- **Godot:** StandardMaterial3D has no wetness or snow. In a spatial fragment shader, NORMAL is in view space; the world normal is (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz, and render_mode world_vertex_coords gives world-space vertex data in vertex(). Use that .y for the up mask. Decal nodes can carry wetness: set Albedo Mix to 0 for normal and ORM-only decals such as puddles and footprints. Terrain3D has an Auto Shader that picks textures by slope and height, and its world-normal blend adjustment lets a normal map shape an overlay.

## Traps

Darkening every surface the same amount, metals and smooth materials included; the darkening comes from water soaking into rough porous material, so scale it by porosity, skip metal, and work in linear color (Lagarde criticises games that apply one factor to every surface). Snow from the vertex normal only, which ignores normal-map detail (the CoH2 talk uses the pixel normal) and snows under roofs; add a shelter mask, for example a top-down depth map. Making snow a pure color swap: it also needs its own roughness, a flatter normal and a thinner edge, because real snow melts back from edges first. Estimating curvature from screen-space derivatives for edge wear, which changes with resolution and distance and fails at silhouettes; bake it for static meshes. Reusing baked AO on kit pieces placed in new spots, so grime shows in the wrong seams. Puddles with no reflections, which read as dark paint. Scratches in places nobody can reach. Rust on plastic.

## Variants

Where the mask comes from, from simplest to most dynamic.

- **Painted vertex or texture masks** (classic): Artists paint wear, dirt or puddle locations into vertex colors or a mask texture and the shader blends dry and weathered parameters. Cost: One extra channel; no runtime math beyond a lerp.. Good: Full art control, cheap, works on any hardware.. Watch out: Hand work for each asset and level; static..
- **Baked curvature and AO generators** (2010s): Bake curvature, AO, position and world-space normal maps from the mesh, then build wear and dirt masks from them with a generator or smart material, and bake the result into the texture set or keep the mask. Cost: Free at runtime if baked into the textures; one mask texture if kept.. Good: Accurate edges and cavities, art directable, the standard in tools.. Watch out: Tied to the mesh and its UVs; kit pieces reused in new places get wrong grime; static..
- **World-space normal and height masks** (2013): Compare the pixel normal with the world up vector for snow, dust and moss, add noise, optionally read a height map for puddles or a top-down depth for shelter. Cost: A dot product, a few noise samples and a lerp.. Good: Works on any mesh with no authoring and can change at runtime.. Watch out: Looks the same everywhere without noise; ignores shelter unless you add it; wrong on freely rotated props..
- **Distance-field contact masks** (2020s): Read the distance to the nearest surface from a global distance field to darken grime where objects meet the ground or each other. Cost: One global distance field lookup per pixel; needs the field generated.. Good: Works for any mesh and any placement, with no baking.. Watch out: Coarse, low resolution; only in engines that provide the distance field..
- **Accumulated state (rain simulation, RVT)** (2013): Keep a wetness or snow amount that rises and falls over time and per area, then apply the dry-to-wet blend with that amount. Cost: A global value costs nothing; a per-area texture costs one fetch and an update pass.. Good: Rain that builds up, puddles that dry slowly, snow that melts.. Watch out: Needs a design for state and storage; spatial resolution is limited..

## In VR

Wet and snowy looks depend on highlights and reflections that differ per eye, so check puddle reflections (probes or screen-space) in stereo; a screen-space-only puddle can look wrong in a headset. Keep mask noise attached to the surface in object space for moving props or world space for terrain so it does not swim between eyes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Water drop 3b - Physically based wet surfaces](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/) (Sébastien Lagarde, 2013). The key reading for wetness: why porous rough materials darken and smooth ones do not, the porosity factor lerp(1, 0.2, porosity), the roughness change, ignoring metals, and thin water layers and puddles. Numbers and code included.
- [Water drop 2b - Dynamic rain and its effects](https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/) (Sébastien Lagarde, 2013). Dry, wet, drenched and puddle regions; puddles painted in vertex color alpha or taken from the height map (black means low, water collects); flattening the normal as water gets deeper.
- [Water drop 1 - Observe rainy world](https://seblagarde.wordpress.com/2012/12/10/observe-rainy-world/) (Sébastien Lagarde (Dontnod), 2012). Photo reference of how real wet worlds look (reflections, water collecting in low spots, Fresnel on water layers). Look before you tune numbers.
- [Company of Heroes 2 Rendering Tech: The cold facts of recreating the hardest winter conditions of World War 2](https://www.slideshare.net/proyZ/daniel-barrero-coh2renderingtech) (Daniel Barrero (Relic Entertainment), 2013). Procedural snow on world objects from the up vector and the pixel normal (so normal maps count), how to control the amount, edge fading and virtual extrusion, and why painting snow into every texture does not scale.
- [Real-time Rendering of Accumulated Snow](https://ep.liu.se/ecp/013/007/ecp01307.pdf) (Per Ohlsson and Stefan Seipel, 2004). A shadow-map-like depth test from above decides how much snow a surface gets, modified by slope, so sheltered surfaces stay clear. The idea behind a shelter mask.
- [Metal Edge Wear generator](https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/effects/generators/metal-edge-wear) (Adobe (Substance 3D Painter), 2026). How a production tool builds an edge wear mask: baked curvature, ambient occlusion, position and world-space normal, plus grunge noise. Copy the inputs and the parameters (Curvature Weight, AO masking, contrast).
- [Mask Editor generator](https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/effects/generators/mask-editor) (Adobe (Substance 3D Painter), 2026). A general mask builder that combines textures, AO, curvature, world-space normal, position gradient and thickness. A good map of which baked inputs a weathering mask can use.
- [Utility Material Expressions (Distance Field nodes)](https://dev.epicgames.com/documentation/en-us/unreal-engine/utility-material-expressions-in-unreal-engine) (Epic Games, 2026). DistanceToNearestSurface and DistanceFieldGradient, which sample distance and direction in the global distance field (they need Generate Mesh Distance Fields in the project settings).
- [Spatial shaders](https://docs.godotengine.org/en/stable/tutorials/shaders/shader_reference/spatial_shader.html) (Godot Engine contributors). NORMAL, INV_VIEW_MATRIX and the world_vertex_coords render mode, which is what you need to get a world-space up mask in a Godot shader.
- [Imaginative Realism](https://openlibrary.org/works/OL14935263W) (James Gurney, 2009). Making invented places feel lived in.
- [The Art of Journey](https://www.gdcvault.com/play/1017799/) (Matt Nava, 2013). A world told by its surfaces and ruins.
- [Art Direction Bootcamp: Building Worlds Through Shape Language](https://www.gdcvault.com/play/1025897) (Patrick Faulwetter, GDC 2019). Materials and shapes as signs of a culture.

Shipped games:

- **Company of Heroes 2**: Relic builds the mask in the shader. Surfaces whose normal points up collect snow, and a top-down depth map limits it to the topmost surface, so nothing gets snow under a roof. Filtering that map and adding noise thins the snow toward the edges. [Company of Heroes 2 Rendering Tech: The cold facts of recreating the hardest winter conditions of World War 2](https://www.slideshare.net/proyZ/daniel-barrero-coh2renderingtech)
- **Sea of Thieves**: Write a few art rules early (painted surfaces without fine noise, a world that never stops moving, nothing that looks new) and hold every new material and object against them. [Visual Adventures on Sea of Thieves](https://www.youtube.com/watch?v=BzppoQTG3m0)
