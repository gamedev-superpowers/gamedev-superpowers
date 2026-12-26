# Looks off, flat, fake or unreadable

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Desaturate the frame to grayscale first to check figure-ground separation, value grouping and silhouettes. Then switch off textures and inspect plain gray shapes: if it still reads poorly, fix shape language or lighting; if it reads cleanly, fix materials, palette ramps or texel density.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Genres

- the track is hard to read at high speed: [Arcade racers](../lessons/arcade-racers.md)

## Story and dialogue

- interface feels pasted on top of the world: [Diegetic and non-diegetic cues](../lessons/diegetic-and-non-diegetic.md)
- moral choices feel fake: [Ludonarrative alignment](../lessons/ludonarrative-alignment.md)
- ending feels flat: [Narrative pacing and framing](../lessons/narrative-pacing-and-framing.md)

## Moving a character

- hands float above or inside the edge: [Ledge grabs and climbing](../lessons/ledge-grabs-and-climbing.md)

## Aiming and shooting

- the gun looks pasted on top of the game: [First-person weapons](../lessons/weapon-viewmodels.md)

## HUDs and menus

- the health bar feels flat and lifeless: [Health bars](../lessons/health-bars.md)

## Light and dark

- objects look flat: [Local value and light](../lessons/local-value.md)
- Exit blends into scenery; looks flat; character blends into the background: [Value grouping](../lessons/value-grouping.md)
- pasted on look: [Hard, soft and lost edges](../lessons/edges.md)

## Color

- flat neutral design: [Warm and cool](../lessons/color-temperature.md)
- palette looks flat: [Building a palette](../lessons/palette-building.md)

## Painting light

- shading looks flat; looks like plastic: [The anatomy of shading](../lessons/anatomy-of-shading.md)
- looks fake: [Cast and contact shadows](../lessons/cast-shadows.md)
- texture looks flat: [Where the light comes from](../lessons/light-direction.md)
- render looks flat: [Key, fill and rim](../lessons/key-to-fill-ratio.md)
- looks pasted in: [Bounce light and color bleeding](../lessons/bounce-light.md)
- metal looks like plastic: [How we recognize materials](../lessons/reading-materials.md)
- scene looks flat: [Lighting for readability and mood](../lessons/lighting-for-readability-and-mood.md)

## Composition

- flat design: [Visual hierarchy](../lessons/visual-hierarchy.md)
- scene looks flat: [Foreground, midground, background](../lessons/depth-layers.md)
- the scene looks flat; flat depth: [Tangents and depth clarity](../lessons/tangents-and-depth-clarity.md)
- procedural placement looks fake: [Rhythm and variation](../lessons/rhythm-and-variation.md)

## Drawing and form

- lineart looks flat: [Line quality](../lessons/line-quality.md)
- drawing looks flat: [Build from simple solids](../lessons/build-from-primitives.md)
- clothes look flat: [Cross-contours](../lessons/cross-contours.md)
- pose looks flat: [Foreshortening and overlap](../lessons/foreshortening.md)

## Characters and figures

- Character pose is hard to read: [Silhouette readability](../lessons/silhouette-readability.md)
- clothes look fake: [Folds and drapery](../lessons/drapery.md)

## Type and interface

- text is hard to read: [Line length and line spacing](../lessons/line-length-and-leading.md)

## Sprites and pixel art

- Background looks flat: [Parallax layers](../lessons/parallax-layers.md)
- sprites look flat; colors look flat; grass looks like plastic: [Palette ramps and hue shifting](../lessons/palette-ramps.md)
- texture memory is dominated by repeated or flat areas: [Tiles, deduplication and tile budgets](../lessons/tile-reuse.md)
- fixed-camera game looks flat or too expensive to render: [Pre-rendered views and impostors](../lessons/prerendered-views.md)

## 3D modeling

- Round mesh looks faceted; Smooth shading still has angular outline: [Flat and smooth shading](../lessons/flat-smooth-shading.md)
- Hard edges look razor sharp; Prop corners never catch highlights; 3D model looks fake: [Beveled edges](../lessons/beveled-edges.md)
- characters are hard to read from a top-down camera: [Scale, proportion and consistency](../lessons/scale-proportion-and-consistency.md)

## Effects

- effects look uniform and fake: [Particle system](../lessons/particle-system.md)
- smoke looks flat and gray: [Explosions, fire and smoke](../lessons/explosions-fire-and-smoke.md)

## Sound and music

- VR audio feels flat: [HRTF and spatial audio](../lessons/hrtf-spatial-audio.md)

## Math you can see

- back side of my characters is flat black: [Dot product](../lessons/dot-product.md)

## Gameplay systems

- the fog edges look like stair steps: [Fog of war](../lessons/fog-of-war-and-line-of-sight.md)

## Procedural generation

- trees all look the same or are copy pasted: [L-systems](../lessons/l-systems.md)
- noise terrain looks fake and lumpy: [Hydraulic erosion](../lessons/hydraulic-erosion.md)

## Collisions

- my character gets stuck on flat ground: [Tile collision](../lessons/tile-collisions.md)
- The player sticks to a flat wall while moving diagonally: [Kinematic character movement](../lessons/kinematic-controller.md)

## Physics

- A hanging sign swings through its angular stop: [Joints and limits](../lessons/physics-joints.md)
- my jelly collapses flat and does not come back: [Soft bodies and volume](../lessons/soft-bodies.md)

## Cars and driving

- drifting feels fake: [Tire grip and slides](../lessons/tire-grip.md)
- car looks like plastic; the doors look painted on; the generated car looks fake: [Modeling a car body](../lessons/car-body-modeling.md)

## How 3D is drawn

- lighting looks faceted or inverted: [Normals](../lessons/normals.md)
- trees made of quads look flat or turn edge-on: [Billboarding](../lessons/billboarding.md)

## Textures

- surface looks like wet plastic: [Normal map](../lessons/normal-map.md)
- terrain looks like stair steps or terraces up close; lighting on terrain is flat or faceted along the triangle grid; bricks and cobbles look painted on at grazing angles; parallax surfaces swim or flatten when seen edge-on: [Height maps](../lessons/height-maps.md)

## Materials and surfaces

- everything looks like shiny plastic: [A moving highlight](../lessons/surface-finish.md)
- decals look flat and ignore lighting and the normal map: [Decals](../lessons/decals.md)
- wet surfaces look like plastic or are too dark everywhere, even on metal: [Weathering: wear, dirt, wetness and snow](../lessons/weathering-masks.md)
- metal looks like plastic: [PBR maps](../lessons/pbr-maps.md)
- triplanar normals look flat or lit from the wrong side: [Triplanar mapping](../lessons/triplanar-mapping.md)
- grass to dirt blend looks smeared and fake: [Height-based material blending](../lessons/height-blending.md)
- skin looks like plastic or wax; leaves and grass look opaque and flat against the sun; skin looks like plastic: [Subsurface scattering and translucency](../lessons/subsurface-scattering.md)
- metal and plastic look like the same material: [Microfacet BRDF: GGX, Fresnel and energy](../lessons/microfacet-brdf.md)
- car paint looks like flat colored plastic with no depth; velvet or cloth looks like hard plastic with no glow at the edges: [Clear coat, sheen, anisotropy and thin film](../lessons/material-lobes.md)
- eyes look flat from the side; the iris looks painted on the surface of the eye: [Cornea, iris and catchlights](../lessons/eye-shading.md)
- hair looks like plastic: [Hair and fiber scattering](../lessons/hair-shading.md)

## Lights and shadows

- shadows float away from objects (peter-panning): [Shadow maps](../lessons/shadow-maps.md)
- metal and plastic look fake under point lights: [Area lights and light shapes](../lessons/area-lights.md)
- objects look like they float above the ground: [Ambient occlusion](../lessons/ambient-occlusion.md)
- indoor lighting looks flat and dull even with several lights; metal looks black or flat gray; the character looks pasted on and does not match the environment: [Image-based lighting](../lessons/image-based-lighting.md)

## Bounced light and ray tracing

- lighting looks flat and shadows are filled with one ambient color; characters look pasted on top of a nicely baked level: [Global illumination](../lessons/global-illumination.md)
- moving characters receive flat ambient light: [Light probes and spherical harmonics](../lessons/light-probes.md)

## Shaders and post-processing

- the game looks flat and gray compared with screenshots from the engine; lights clip to flat white blobs: [The post-processing stack](../lessons/post-stack.md)
- bright areas are blown out to flat white: [Tone mapping and exposure](../lessons/tone-mapping.md)

## Outdoor worlds

- rain looks like flat gray lines; puddles have no ripples or the ripples look fake: [Rain, snow and wet weather](../lessons/weather-effects.md)
- snow trails look flat or cannot be seen: [Deformable snow and mud](../lessons/deformable-snow.md)
- my grass looks flat and fake from the ground: [Grass rendering and interaction](../lessons/grass-rendering.md)
- water looks like a flat blue transparent plane: [Water shading: depth, refraction, foam and caustics](../lessons/water-shading.md)
- distant trees look like flat cardboard cutouts: [Vegetation impostors](../lessons/vegetation-impostors.md)
- the sky looks flat or painted and does not change with the time of day: [Sky and atmospheric scattering](../lessons/atmospheric-scattering.md)
- water looks flat or like a scrolling texture: [Ocean waves: Gerstner and FFT](../lessons/ocean-waves.md)
- clouds look like flat cards or a painted skybox: [Volumetric clouds](../lessons/volumetric-clouds.md)
- clouds fall apart or look flat when the player flies into them: [Voxel clouds: Nubis³](../lessons/nubis-cubed.md)

## VR

- VR text is blurry or hard to read: [UI in VR](../lessons/vr-ui.md)

## Accessibility and translation

- players say the font is hard to read; text is hard to read: [Text people can read](../lessons/readable-text.md)
- subtitles are hard to read: [Subtitles and captions](../lessons/subtitles-and-captions.md)

## The first games and machines

- A rotated track still looks like a flat map: [Mode 7 and the road to the horizon](../lessons/mode-7.md)
- A floor or road in a 2D game looks flat: [Line and column scroll on the Mega Drive](../lessons/line-and-column-scroll.md)

## Engines that changed games

- Curved walls look faceted up close: [Quake III shader scripts and Bézier patches](../lessons/quake3-shaders-patches.md)
