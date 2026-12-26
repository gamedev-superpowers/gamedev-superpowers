# Blur, smearing and ghosting

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Is it one texture, the interface, or the whole image? One texture points to import settings. The whole image points to resolution, anti-aliasing or upscaling, above all if it only shows in motion.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## HUDs and menus

- fog of war has jagged or blocky edges: [Maps and minimaps](../lessons/maps-and-minimaps.md)

## Color

- dark fringe in blur: [Mixing paint, mixing light](../lessons/mixing-color.md)

## Style and finish

- photo is too dark or blurry: [Exposure, depth of field and blur](../lessons/photographic-exposure.md)

## Sprites and pixel art

- CRT filter blurs everything: [CRT blending and composite video](../lessons/crt-blending.md)

## 3D modeling

- texture is stretched or blurry on some faces: [UV mapping](../lessons/uv-mapping.md)
- one prop sharp, the next one blurry: [Texel density](../lessons/texel-density.md)
- black spots or smears in the bake: [Baking normal maps](../lessons/normal-map-baking.md)

## Effects

- the texture scrolls on my phone but looks blocky: [Scrolling textures](../lessons/scrolling-textures.md)
- sword trail looks jagged or polygonal; trail looks fine in the editor but blocky in the build; trail texture slides or swims; trail stretches when the swing slows down; trail disappears all at once; trail reach does not match the hitbox: [Trails and ribbons](../lessons/trails-and-ribbons.md)
- motion vectors make the texture smear and wobble; flipbook frames are blurry up close: [Flipbooks and motion vectors](../lessons/flipbooks-and-motion-vectors.md)
- the distortion shader makes everything behind it blurry; distortion smears pixels from the edge of the screen: [Distortion and heat haze](../lessons/distortion-and-heat-haze.md)

## Gameplay systems

- the ghost blocks its own placement: [Building placement](../lessons/building-placement.md)

## Procedural generation

- my cracks and cells look blurry: [Voronoi diagrams and Worley noise](../lessons/voronoi-and-worley.md)

## Tools and pipeline

- players want kill cams or ghosts: [Replay systems](../lessons/replay-systems.md)

## Physics

- falling sand stretches out into a trail: [Falling sand](../lessons/falling-sand.md)

## How 3D is drawn

- effect trails one frame behind the hand: [Coordinate spaces](../lessons/coordinate-spaces.md)
- image is blurry or ghosts behind moving objects: [Anti-aliasing](../lessons/anti-aliasing.md)
- blurry or noisy seams at triangle borders after moving shading to a compute pass: [The visibility buffer](../lessons/visibility-buffer.md)

## Textures

- pixel art looks blurry; textures look blocky up close; floors smear at grazing angles: [Texture filtering](../lessons/texture-filtering.md)
- UI looks blurry (mips on by mistake): [Mipmaps](../lessons/mipmaps.md)
- blurry textures for a moment after a camera cut or teleport; textures stay blurry and never sharpen: [Texture streaming](../lessons/texture-streaming.md)
- text looks blurry or blocky when the camera gets close: [Signed distance fields](../lessons/signed-distance-fields.md)
- blurry squares sharpen one by one: [Virtual texturing](../lessons/virtual-texturing.md)
- surfaces seen at grazing angles look blurrier than with block compression: [Neural texture compression](../lessons/neural-texture-compression.md)

## Materials and surfaces

- terrain texture transitions look like a blurry cross-fade; grass to dirt blend looks smeared and fake: [Height-based material blending](../lessons/height-blending.md)
- bright halo around a character's silhouette or ears after the skin blur: [Subsurface scattering and translucency](../lessons/subsurface-scattering.md)

## Lights and shadows

- blocky, jagged shadow edges: [Shadow maps](../lessons/shadow-maps.md)
- shadows look equally blurry at every height: [Contact-hardening shadows](../lessons/soft-shadows.md)
- shadows go blocky, missing or corrupt in heavy views with many lights: [Virtual shadow maps](../lessons/virtual-shadow-maps.md)

## Bounced light and ray tracing

- blocky or blurry shadows that vary from wall to wall: [Lightmaps (baked lighting)](../lessons/lightmaps.md)
- frame time is fine but the denoised image is blurry or smeared: [Path tracing](../lessons/path-tracing.md)
- ghost trails behind moving characters in reflections or GI; textures look smeared on surfaces with ray-traced lighting: [Ray tracing denoisers](../lessons/denoising.md)
- denoised shadows are blurred into a soft smear; the denoiser over-blurs or leaves noise depending on the area: [Temporal denoising with SVGF](../lessons/svgf-denoising.md)

## Shaders and post-processing

- fine textures, wires and text look smeared; turning up sharpness makes noise and shimmer worse: [Sharpening after TAA](../lessons/contrast-adaptive-sharpening.md)
- players complain the image looks blurry or broken at the edges: [Lens effects: chromatic aberration, vignette and grain](../lessons/lens-effects.md)
- sharp character has a blurry halo around it: [Depth of field and bokeh](../lessons/depth-of-field.md)
- motion blur stops at the edge of moving objects; the whole screen smears for one frame after a camera cut; characters blur when they walk on the spot; the weapon or HUD is blurred: [Motion blur](../lessons/motion-blur.md)

## Outdoor worlds

- foliage smears or ghosts with temporal anti-aliasing: [Foliage wind animation](../lessons/foliage-wind.md)
- trails slide or jump when the player moves; snow trails look flat or cannot be seen; trails disappear behind the player: [Deformable snow and mud](../lessons/deformable-snow.md)
- i want the player to leave a trail in the grass: [Grass rendering and interaction](../lessons/grass-rendering.md)
- texture gets stretched and smeared when i distort it with a flow map: [Flow maps](../lessons/flow-maps.md)
- clouds shimmer or leave ghost trails when the camera turns: [Volumetric clouds](../lessons/volumetric-clouds.md)

## A faster frame

- image sharpness pumps up and down; textures look blurrier at lower resolution; UI text blurry after lowering resolution: [Render scale and dynamic resolution](../lessons/render-scale.md)
- ghost trails behind moving characters, particles or foliage; the whole image smears when i turn the camera; objects moved by a vertex shader leave a blurry streak: [Temporal reprojection and motion vectors](../lessons/temporal-reprojection.md)
- image blurry after lowering resolution; ghosting or smearing behind moving objects or particles; textures look blurrier with upscaling on; trails after a camera cut: [Upscaling: spatial and temporal](../lessons/upscaling.md)
- HUD text smears or ghosts with frame generation on; one blurry frame after every camera cut: [Frame generation](../lessons/frame-generation.md)
- lowering resolution blurs edges too much: [Variable rate shading](../lessons/variable-rate-shading.md)

## Big scenes

- textures are blurry or sparkle along triangle edges after moving shading to compute: [Visibility buffer material resolve](../lessons/visibility-buffer-materials.md)

## VR

- VR text is blurry or hard to read: [UI in VR](../lessons/vr-ui.md)
- blocky or shimmering pixels at the edge of the headset view: [Foveated rendering](../lessons/foveated-rendering.md)
- black or smeared edges at the side of the view during fast turns: [Reprojection and missed frames](../lessons/reprojection.md)
- text in the headset gets blurry when the scene is busy: [Hidden-area mesh and adaptive quality](../lessons/vr-stereo-tricks.md)

## Social media and community

- the clip looks blurry or tiny on a phone: [Posts that show the game](../lessons/posts-that-show-the-game.md)

## The first games and machines

- Sprites leave trails on a scrolling background: [Smooth scrolling on EGA PCs](../lessons/ega-smooth-scrolling.md)

## Engines that changed games

- The picture smears where a wall is missing: [Inside the DOOM renderer](../lessons/doom-renderer.md)
