# Physical light units, color temperature and exposure

Also called: lux, lumen, lumens, candela, nits, cd/m2, EV100, exposure value, physical camera, photometric units, physical light units, Use Physical Light Units, Light Units, Intensity Units, color temperature, Kelvin, white balance, sunny 16, f-stop, ISO, exposure triangle.

Give every light a real unit and the camera a real exposure. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/light-units/

## Symptoms

- the indoor scene is pitch black with the outdoor camera settings
- the sun is far too bright or the room lamps are invisible
- bloom covers everything or nothing after changing a light
- lights imported from another tool have the wrong brightness
- warm lights look white or the whole scene turns blue

## Use it when

Use physical units for realistic or mixed indoor and outdoor games, day and night, and any project that shares lighting rigs between levels or imports lights from Blender or from real references. Fixed exposure plus real units makes a rig reusable: a 500 lux room looks the same in every level. Do not convert a finished stylized game or a single-condition mobile game just for correctness: a handful of tuned intensities with a fixed exposure is simpler, and Godot's own docs warn that physical units do not by themselves make a project look better. Do not use physical units to rescue flat lighting. Use them when the problem is that lights do not agree with each other, bloom fires on the wrong things, or exposure collapses when the sun comes into view. If you keep arbitrary units, still write down the ratios (sun, sky, indoor lamp) and fix the exposure.

## Not when

Do not move a finished stylized or single-condition game to physical units only because it is more correct: a fixed exposure and a short table of ratios is simpler and less risky. Do not use physical units to fix flat or ugly lighting; they only make lights consistent. Check color maps, normal maps and tone mapping, then use the image-based lighting lesson for reflections and indirect fill. Skip auto exposure when brightness is gameplay (competitive shooters, puzzle games with fixed palettes) and use a fixed EV100. If you use an engine without physical units for the render pipeline (Unity URP), keep a table of relative intensities and do not invent lux.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- light intensity and its unit: whether values compare across light types
- exposure value: what reads as bright
- pre-exposure and buffer format: banding and clipping
- sky and emissive values: whether they agree with the lights
- attenuation window radius: cost against physical falloff
- bloom and eye adaptation: how intensity is perceived

## Shipping bar

What a shipped version does that a first working version leaves out: Lights are authored in physical units, the camera's exposure is set in EV100, pre-exposed values keep precision, results are checked against measurements and the Sunny 16 rule, and a debug view shows incident illuminance for lighting artists.

Signs of the first-try version, to look for in a render or a run:
- Intensities are unitless numbers tuned per scene
- A light that works by day is invisible or blinding by night
- Banding or clipping when real sun values are used
- Nobody can read how much light reaches a surface

From [Moving Frostbite to Physically Based Rendering 3.0](https://seblagarde.files.wordpress.com/2015/07/course_notes_moving_frostbite_to_pbr_v32.pdf).

## Targets and checks

Print EV100, the exposure scale and the luminance at screen center every frame. Use the worked example’s exposure scale of 1 / (1.2 × 2^EV100) with adaptation disabled. Check that a 0.18-albedo card facing a 100,000 lux sun at f/16, 1/100 s, ISO 100 (EV100 14.64) gives a linear pixel of 0.19 plus or minus 0.02 before the tone curve; the same card under 500 lux gives about 0.001, so use EV100 near 7.05 for a linear 0.18. EV100 8.5 applies to the 0.5-albedo wall. Change aperture by one stop: the pixel value must double or halve. Convert an 800 lm point light to candela (63.7 cd) and measure illuminance on a facing wall: 63.7 lux at 1 m and 15.9 lux at 2 m. For color temperature, 6500 K must output (1, 1, 1) within 0.02 and 2700 K must have R > G > B with B/R below 0.25. Log the maximum scene luminance after pre-exposure; it must stay below 65504 in half-float buffers. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Record incident lux, camera EV100 and linear gray-card output before display mapping. For exposure = 1 / (1.2 × 2^EV100), a perpendicular 18% Lambertian card under 100,000 lux at EV100 14.6 should read about 0.19. Disable adaptation for the test. Verify that raising EV100 by one halves the reading.

- **Unity:** HDRP: Light > Emission > Intensity. Directional lights are in lux only; Point and Spot in lumen, candela, lux or EV100; Area in lumen, nits or EV100. Light Appearance > Filter and Temperature adds a Kelvin Temperature. Exposure override modes: Fixed, Automatic, Automatic Histogram, Curve Mapping and Use Physical Camera, all in EV100. 1 Unity unit is 1 meter. URP has no physical units: Intensity is unitless (defaults 0.5 for Directional, 1 for Point, Spot and Area), no built-in HDRP Exposure override. The URP camera does have Physical Camera projection controls. Its lights also have Light Appearance > Filter and Temperature. In URP keep a written table of ratios and a fixed exposure.
- **Unreal:** Project Settings > Rendering > Default Settings > Light Units sets the default (Candelas); each Point, Spot and Rect light has Intensity Units Unitless, Candelas, Lumens, EV or Nits (units other than Unitless need Inverse Squared Falloff; Rect always uses it). Directional Light Intensity is in lux; Sky Light Intensity Scale multiplies pixel values in cd/m2; emissive materials are cd/m2 with Use Emissive for Static Lighting for baking. Light Use Temperature and Temperature (K, 6500 = D65). Post Process Volume > Exposure: Metering Mode Auto Exposure Histogram (default), Basic or Manual; Manual uses Apply Physical Camera Exposure with Aperture, Shutter Speed and ISO; Min and Max EV100 apply once Extend default luminance range in Auto Exposure settings is on. Epic's formula is Exposure = 1 / 2^(EV100 + compensation) without Frostbite's 1.2 factor, so compare EV differences between engines, not absolute values.
- **Godot:** Project Settings > Rendering > Lights And Shadows > Use Physical Light Units (enable Advanced, restart). Then Light3D gets light_intensity_lux (DirectionalLight3D) or light_intensity_lumens (OmniLight3D, SpotLight3D, AreaLight3D) and light_temperature in kelvin (6500 K is white); Environment gets background_intensity in nits (default 30000, roughly a midday sky). CameraAttributesPhysical: exposure_aperture 16, exposure_shutter_speed 100 (1/100 s), sensitivity in ISO, auto exposure min and max in EV100 (-8 and 10 by default; auto exposure needs Forward+). Physical camera units force depth of field. Without a CameraAttributes resource the editor viewport can look extremely bright. Godot treats the area outside a spot cone as a perfect absorber, so changing the cone angle does not change the brightness.

## Traps

Mixing physical-unit lights with arbitrary-unit ones in one scene, so one of them is invisible or blown out; convert the whole rig or none of it. Leaving the camera at the outdoor exposure indoors: with f/16, 1/100 s and ISO 100 a 500 lux office reads as black; set EV100 per area or enable auto exposure with sane limits. Setting bloom thresholds in raw luminance: bloom must run on exposed values, or after pre-exposure, otherwise a 1.0 threshold means nothing at 100,000 nits and everything at 0.5 nit. Overflowing half floats: the sun's disc is about a billion nits and half floats stop at 65504, so pre-expose the lights or clamp the sun. Treating Kelvin as an sRGB color. It is a chromaticity: convert to linear RGB, normalize so 6500 K is white, and multiply with the light color; do not also warm the camera white balance by the same amount. Spot light units differ by convention: with a reflector model the same lumens squeezed into a narrower cone are brighter, while with an absorber model (Godot, and one of Filament's two options) the cone size does not change brightness. Check which one your engine uses before moving a rig between engines.

## In VR

Use the same exposure for both eyes and avoid auto exposure that pumps when the player looks at a window: in a headset, sudden full-view brightness changes are uncomfortable. Pre-expose lights on standalone headsets so everything can run in half precision, and remember that the display is much dimmer than the sun, so the exposure for outdoors must map the bright range into the display's limits without crushing interiors.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Moving Frostbite to Physically Based Rendering 3.0](https://seblagarde.files.wordpress.com/2015/07/course_notes_moving_frostbite_to_pbr_v32.pdf) (Sébastien Lagarde, Charles de Rousiers (EA Frostbite), 2014). Section 4.3 (light units, EV as a unit, the unit per light type), the photometric background, the color temperature table and section 5.1 (physically based camera, exposure and why lighting is pre-exposed in a float16 buffer). The best single source for the whole lesson.
- [Physically Based Rendering in Filament](https://google.github.io/filament/Filament.md.html) (Romain Guy, Mathias Agopian (Google), 2018). The unit table, point and spot conversions, Krystek's Kelvin formula, EV100 and exposure formulas, pre-exposed lights and the sun and sky illuminance table measured with a light meter.
- [Physical Light Units (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/Physical-Light-Units.html) (Unity Technologies, 2025). HDRP's units (candela, lumen, lux, nits, EV100), 1 Unity unit = 1 meter and a table of typical values for sun, sky, rooms and lamps.
- [Using Physical Lighting Units in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-physical-lighting-units-in-unreal-engine) (Epic Games, 2026). Units per light type, the Light Units project default (candelas), the conversions between unitless and physical values, and tips for the white-screen problem.
- [Auto Exposure in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/auto-exposure-in-unreal-engine) (Epic Games, 2026). Metering modes, the manual exposure formulas (EV100 from aperture, shutter and ISO), Min and Max EV100, histogram percentages and the project setting that extends the luminance range.
- [Physical light and camera units](https://docs.godotengine.org/en/stable/tutorials/3d/physical_light_and_camera_units.html) (Godot Engine contributors, 2026). The clearest worked setup of the four steps (project setting, camera, environment, lights) with default values, typical lux and lumen numbers and the trade-offs of using physical units.

Shipped games:

- **Far Cry 5**: Find the cause instead of darkening the sun. Real values show it: a full moon is barely brighter than a 500-lumen bulb 100 m away. Ubisoft made the moon brighter, and used local tone mapping driven by average sky and bounced light to tame the gap between interiors and outdoors. [The Challenges of Rendering an Open World in Far Cry 5](https://advances.realtimerendering.com/s2018/The%20Challenges%20of%20Rendering%20an%20Open%20World%20in%20Far%20Cry%205%20(With%20Notes).pdf)
