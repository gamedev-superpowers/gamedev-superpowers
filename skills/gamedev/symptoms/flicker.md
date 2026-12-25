# Flicker, shimmer and noise

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Stop the camera. If it goes away, the cause is sampling: edges, textures or shadows. If it stays, look for overlapping surfaces or noisy lighting.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Origins

- Sprites flicker when many share a row; Make it flicker like an NES game: [NES tiles and the missing ninth sprite](../lessons/tiles-and-sprites.md)
- Road shimmers at the horizon: [Mode 7 and the road to the horizon](../lessons/mode-7.md)

## Engines that changed games

- The next room flickers when I walk through the door: [Build and the view through a door](../lessons/build-portals.md)
- Frame rate drops when a light flickers; A muzzle flash stalls the frame: [Quake II: from surface cache to GPU lightmaps](../lessons/quake2-hardware-lightmaps.md)

## Game feel

- muzzle flash and tracers are not on the barrel: [First-person weapons](../lessons/weapon-viewmodels.md)
- the menu is frozen or crawling during slow-mo: [Slow motion](../lessons/slow-motion.md)
- the rope flickers on corners: [Grappling hooks and ropes](../lessons/grappling-hooks-and-ropes.md)

## HUDs and menus

- players think the edge flash means they were hit: [Objective markers](../lessons/objective-markers.md)
- tooltips flash when moving across the inventory: [Tooltips](../lessons/tooltips.md)
- loading screen flashes for a split second: [Loading screens](../lessons/loading-screens.md)

## Composition

- noisy design: [Big, medium, small](../lessons/big-medium-small.md)

## Style and finish

- texture is too noisy: [Texture that helps](../lessons/texture-and-detail.md)

## Visual foundations

- noisy texture: [Areas of rest and detail density](../lessons/areas-of-rest-and-detail-density.md)
- level looks noisy: [Color and value hierarchy](../lessons/color-value-hierarchy.md)

## 2D game art

- Pixel art shimmers: [Integer pixel scaling](../lessons/pixel-scaling.md)
- pixel art shimmers while camera moves: [Sub-pixel animation](../lessons/subpixel-animation.md)

## Retro hardware tricks

- dither pattern swims or shimmers when the camera moves: [Dithering: ordered, error diffusion and blue noise](../lessons/ordered-dithering.md)

## 3D modeling

- Shadows on the face flicker or look blotchy: [A 2D look from 3D: Guilty Gear Xrd](../lessons/xrd-2d-look-3d.md)

## Math you can see

- snapping flickers between two edges: [Closest point](../lessons/closest-point.md)

## Collisions & queries

- my GJK loops forever or flickers when shapes just touch: [GJK and EPA](../lessons/gjk-epa.md)

## Gameplay systems

- the view flickers between two cameras: [Camera selection and blending](../lessons/camera-system.md)
- the prompt flickers between two objects: [Interaction prompts](../lessons/interaction-prompts.md)
- button prompts flicker between keyboard and controller: [Menus with a controller](../lessons/controller-menus.md)

## AI & navigation

- the ai flickers between two actions: [Sense, think, act](../lessons/sense-think-act.md)

## 3D graphics

- stripes or moiré on lit surfaces (shadow acne); shadow edges shimmer when the camera turns: [Shadow maps](../lessons/shadow-maps.md)
- jagged, crawling edges when the camera moves; thin wires and fences flicker; foliage shimmers: [Anti-aliasing](../lessons/anti-aliasing.md)
- objects flicker in front of and behind each other when i turn the camera; jagged shimmering edges on foliage: [Transparency and draw order](../lessons/transparency-and-draw-order.md)
- two surfaces flicker where they overlap; decals or coplanar faces flicker in stripes; road markings or signs shimmer against the surface behind them; distant geometry shimmers when the camera moves; flicker gets worse far from the camera: [Z-fighting](../lessons/z-fighting.md)
- blurry or noisy seams at triangle borders after moving shading to a compute pass: [The visibility buffer](../lessons/visibility-buffer.md)

## Textures & materials

- distant textures sparkle or shimmer; moire patterns on fences or tiles: [Mipmaps](../lessons/mipmaps.md)
- shimmering text edges on world-space UI as it moves: [Signed distance fields](../lessons/signed-distance-fields.md)
- terrain pages flash old data: [Virtual texturing](../lessons/virtual-texturing.md)
- grain or sparkle on textured surfaces that was not there with ordinary sampling; textures look noisy while the camera moves but clean when still; cutout foliage flickers after a sampling change: [Stochastic texture filtering](../lessons/stochastic-texture-filtering.md)
- textures shimmer when decoded in the shader: [Neural texture compression](../lessons/neural-texture-compression.md)

## Materials & surfaces

- my decal flickers or z-fights with the wall: [Decals](../lessons/decals.md)
- specular highlights sparkle or crawl on glossy normal-mapped surfaces: [Microfacet BRDF: GGX, Fresnel and energy](../lessons/microfacet-brdf.md)

## Lighting & ray tracing

- bright sparkles in rough reflections when the sky has a sun: [Image-based lighting](../lessons/image-based-lighting.md)
- bright lamps disappear or flicker in dense areas when the camera turns: [Clustered shading](../lessons/clustered-shading.md)
- ray-traced shadows look noisy or speckled; acne or dark speckles on surfaces with RT shadows: [Real-time ray tracing](../lessons/ray-tracing.md)
- image is grainy and only clears up when the camera stops; bright single-pixel fireflies sparkle; scenes with many lights are much noisier than scenes with one: [Path tracing](../lessons/path-tracing.md)
- noisy halos appear around objects as they move (disocclusion); blotchy, crawling patterns on flat walls: [Ray tracing denoisers](../lessons/denoising.md)

## Shaders & post-processing

- bright pixels flicker or sparkle with bloom on: [HDR rendering and bloom](../lessons/hdr-bloom.md)
- turning up sharpness makes noise and shimmer worse: [Sharpening after TAA](../lessons/contrast-adaptive-sharpening.md)
- toon shadow edges are jagged or noisy on a character's face; toon bands shimmer when the light moves: [Toon and cel shading](../lessons/toon-shading.md)
- focus pumps or flickers when the camera moves: [Depth of field and bokeh](../lessons/depth-of-field.md)
- raymarched scene is slow or noisy at the edges: [Raymarching signed distance fields](../lessons/raymarching-sdf.md)

## Effects

- the bolt flickers like TV static: [Lightning and beams](../lessons/lightning-and-beams.md)
- the edges crawl and shimmer: [Dissolve and burn](../lessons/dissolve-and-burn.md)
- parts of the dome flicker in front of each other when the camera turns: [Energy shields](../lessons/energy-shields.md)
- one clip flickers into another at the end: [Vertex animation textures](../lessons/vertex-animation-textures.md)
- heat shimmer is invisible on a phone screen: [Distortion and heat haze](../lessons/distortion-and-heat-haze.md)
- scan lines shimmer and make moire at a distance; the flicker hurts to look at: [Holograms and glitches](../lessons/holograms-and-glitches.md)
- a thin flickering line appears where the UVs wrap: [Scrolling textures](../lessons/scrolling-textures.md)

## Environment rendering

- volumetric fog shows visible slices or flickers: [Volumetric fog and light shafts](../lessons/volumetric-fog.md)
- shadows flicker or crawl while the sun moves: [Day and night cycle](../lessons/day-night-cycle.md)
- clouds shimmer or leave ghost trails when the camera turns: [Volumetric clouds](../lessons/volumetric-clouds.md)

## Performance

- LODs flicker at a threshold distance: [Level of detail](../lessons/level-of-detail.md)
- a flash or black frame when walking through a portal; distant geometry seen through a portal flickers: [Portal rendering](../lessons/portal-rendering.md)
- thin lines and wires flicker or crawl with temporal AA on: [Temporal reprojection and motion vectors](../lessons/temporal-reprojection.md)
- textures are blurry or sparkle along triangle edges after moving shading to compute: [Visibility buffer material resolve](../lessons/visibility-buffer-materials.md)

## GPU programming

- GPU particle count flickers or stalls the frame: [GPU particles](../lessons/gpu-particles.md)
- compute queue work flickers or corrupts on one vendor: [Async compute](../lessons/async-compute.md)

## VR

- blocky or shimmering pixels at the edge of the headset view: [Foveated rendering](../lessons/foveated-rendering.md)

## Accessibility & localization

- subtitles flash by too fast: [Subtitles and captions](../lessons/subtitles-and-captions.md)
- the screen flashes a lot; add a reduce flashing option: [Flashing and photosensitivity](../lessons/photosensitivity.md)

## Selling games in the age of AI

- should I block AI crawlers on our site: [Found by AI search](../lessons/found-by-ai-search.md)
