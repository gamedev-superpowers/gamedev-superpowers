# Wrong brightness, color or lighting

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Check the color space first, because it skews every other lighting setting. Then turn off one light feature at a time until the fault goes away.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Engines that changed games

- A moving light leaves a bright patch behind: [Quake and the cost of lighting a wall](../lessons/quake-surface-cache.md)
- A glow stays on the wall after the light is gone: [Quake II: from surface cache to GPU lightmaps](../lessons/quake2-hardware-lightmaps.md)

## Game feel

- the weapon glows in dark rooms: [First-person weapons](../lessons/weapon-viewmodels.md)
- I lose my crosshair against bright walls and snow: [Crosshairs](../lessons/crosshairs.md)

## Light and dark

- light does not glow: [Value is relative](../lessons/relative-value.md)

## Color

- colors look random: [Proportion: 60, 30, 10](../lessons/color-proportion.md)
- dark fringe in blur: [Mixing paint, mixing light](../lessons/mixing-color.md)
- yellow is too bright: [Why HSL lies to you](../lessons/perceptual-color-spaces.md)

## Painting light

- lighting looks amateur: [Key, fill and rim](../lessons/key-to-fill-ratio.md)

## Style and finish

- photo is too dark or blurry: [Exposure, depth of field and blur](../lessons/photographic-exposure.md)

## Type and interface

- UI colors look random; dark mode looks bad: [Color systems for interfaces](../lessons/interface-color.md)

## Visual foundations

- players miss the way forward in a dark area: [Lighting for readability and mood](../lessons/lighting-for-readability-and-mood.md)

## 2D game art

- colors look flat: [Palette ramps and hue shifting](../lessons/palette-ramps.md)

## Retro hardware tricks

- gradients show visible bands in fog, sky or dark scenes: [Dithering: ordered, error diffusion and blue noise](../lessons/ordered-dithering.md)

## 3D modeling

- bumps look inverted: [Baking normal maps](../lessons/normal-map-baking.md)

## Cars and driving

- car reflections look wobbly: [Modeling a car body](../lessons/car-body-modeling.md)

## 3D graphics

- lighting looks faceted or inverted: [Normals](../lessons/normals.md)
- dark or white fringe around the edges of cutout textures: [Transparency and draw order](../lessons/transparency-and-draw-order.md)
- bright or dark diagonal line across a transparent quad: [Rasterization and barycentric coordinates](../lessons/rasterization.md)

## Textures & materials

- colors look washed out or too dark; lighting looks harsh with dark midtones and blown highlights; overlapping lights make a bright ring; normal maps look wrong (imported as sRGB); colors look different from the mockup: [Gamma and linear color](../lessons/gamma-linear.md)
- materials look different under each light: [PBR maps](../lessons/pbr-maps.md)
- bumps look inverted; lighting looks wrong after baking: [Normal map](../lessons/normal-map.md)
- lighting on terrain is flat or faceted along the triangle grid: [Height maps](../lessons/height-maps.md)

## Materials & surfaces

- a matte prop has a bright glare spot: [A moving highlight](../lessons/surface-finish.md)
- wet surfaces look like plastic or are too dark everywhere, even on metal: [Weathering: wear, dirt, wetness and snow](../lessons/weathering-masks.md)
- the terrain shows a grid of bright and dark blobs: [Hiding texture tiling](../lessons/anti-tiling.md)
- ears and fingers do not glow when lit from behind; bright halo around a character's silhouette or ears after the skin blur: [Subsurface scattering and translucency](../lessons/subsurface-scattering.md)
- rough metal looks dark and muddy next to polished metal: [Microfacet BRDF: GGX, Fresnel and energy](../lessons/microfacet-brdf.md)
- rough metal looks darker than polished metal; roughness slider on a metal also changes its brightness; rough gold or copper looks pale after I fixed the darkening: [Multiple-scattering energy compensation](../lessons/multiscatter-energy.md)
- velvet or cloth looks like hard plastic with no glow at the edges; adding a coat or sheen layer makes the material brighter than the original: [Clear coat, sheen, anisotropy and thin film](../lessons/material-lobes.md)

## Lighting & ray tracing

- lighting looks flat and shadows are filled with one ambient color; light leaks through walls into a dark room; turning a light off leaves a glow that fades over a second: [Global illumination](../lessons/global-illumination.md)
- a window or tube light should reflect as a rectangle or a line; a bigger light changes the brightness of the whole room; emissive mesh glows but lights nothing around it: [Area lights and light shapes](../lessons/area-lights.md)
- the sun is far too bright or the room lamps are invisible; lights imported from another tool have the wrong brightness: [Physical light units, color temperature and exposure](../lessons/light-units.md)
- dark lines or light leaks along mesh seams and corners; moving characters look too bright or too dark against the level: [Lightmaps (baked lighting)](../lessons/lightmaps.md)
- dark halos around characters against the sky or distant walls; corner darkening appears and disappears as the camera turns; sunlit surfaces look dirty: [Ambient occlusion](../lessons/ambient-occlusion.md)
- reflections in puddles disappear when looking down; reflections cut off at the edge of the screen; indoor floors reflect the bright sky: [Reflections](../lessons/reflections.md)
- indoor lighting looks flat and dull even with several lights; interiors glow with outdoor sky light; bright sparkles in rough reflections when the sky has a sun; the sun makes everything too bright because it is counted twice: [Image-based lighting](../lessons/image-based-lighting.md)
- bright lamps disappear or flicker in dense areas when the camera turns: [Clustered shading](../lessons/clustered-shading.md)
- rectangle lights leave dark patches on surfaces right next to them; bright area lights show rings or banding on smooth floors; a custom rect light does not match the brightness of point lights: [Area lights with linearly transformed cosines](../lessons/ltc-area-lights.md)
- small bright lights are lost in noise: [Path tracing](../lessons/path-tracing.md)
- reservoir reuse changes brightness: [ReSTIR for many lights](../lessons/restir.md)
- a light switches off but the room fades to dark over a second: [Ray tracing denoisers](../lessons/denoising.md)

## Shaders & post-processing

- the UI glows or has grain on it: [The post-processing stack](../lessons/post-stack.md)
- bright lights and the sun do not glow; bloom makes the whole image washed out or foggy; bright pixels flicker or sparkle with bloom on; lights look the same brightness as white walls: [HDR rendering and bloom](../lessons/hdr-bloom.md)
- bright areas are blown out to flat white; the image looks washed out and gray; bright blue or red lights change color when they get brighter; the scene is too dark or too bright when the player walks from inside to outside: [Tone mapping and exposure](../lessons/tone-mapping.md)
- lut makes dark areas band: [Color grading with LUTs](../lessons/color-grading.md)
- sharpening makes bright and dark rims around edges: [Sharpening after TAA](../lessons/contrast-adaptive-sharpening.md)
- banding in dark gradients: [Lens effects: chromatic aberration, vignette and grain](../lessons/lens-effects.md)
- bokeh highlights are dull grey instead of bright discs: [Depth of field and bokeh](../lessons/depth-of-field.md)
- reflections disappear when looking down; reflections cut off at the screen edge; black holes in floor reflections; reflections stretch into vertical streaks: [Screen-space reflections](../lessons/screen-space-reflections.md)

## Effects

- bright dots at the joints of the line: [Lightning and beams](../lessons/lightning-and-beams.md)
- the glowing edge is visible before the effect starts: [Dissolve and burn](../lessons/dissolve-and-burn.md)

## Environment rendering

- i want a planet seen from space with a glowing atmosphere: [Sky and atmospheric scattering](../lessons/atmospheric-scattering.md)
- interiors stay bright at night; reflections show the wrong time of day: [Day and night cycle](../lessons/day-night-cycle.md)
- clouds look like smoke or cotton wool, dark in the middle: [Volumetric clouds](../lessons/volumetric-clouds.md)

## VR

- dark rim or black halo at the edge of the headset view after adding bloom: [Hidden-area mesh and adaptive quality](../lessons/vr-stereo-tricks.md)
