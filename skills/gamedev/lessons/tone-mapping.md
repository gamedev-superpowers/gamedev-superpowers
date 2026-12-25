# Tone mapping and exposure

Also called: ACES, AgX, Reinhard, Filmic, Khronos PBR Neutral, auto exposure, eye adaptation, Hable, Uncharted 2 tonemap, tonemapper, HDR to LDR, middle gray.

Squeeze a huge range of light into what a screen can show. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tone-mapping/

## Symptoms

- bright areas are blown out to flat white
- the image looks washed out and gray
- bright blue or red lights change color when they get brighter
- the scene is too dark or too bright when the player walks from inside to outside
- colors in the engine do not match the texture painted in the art tool

## Use it when

Every game that renders in HDR needs a tone mapper, even if it is only the engine default. Pick the curve for the look you want: a filmic or ACES-style curve for contrast and a cinematic feel, a neutral curve (Khronos PBR Neutral) when colors must stay true to the art, such as stylized games, product viewers and character customization, and AgX when bright colored lights must fade to white without changing hue. Add auto exposure when the scene range is large, such as day and night, interiors and exteriors, or a dark cave next to sunlight, and keep a fixed exposure when the brightness of the image is part of readability, such as competitive games and flat stylized looks. Do not use tone mapping to repair wrong light intensities; first make the lights physically sensible, then set exposure, then choose the curve.

## Not when

Do not switch tone mapper to hide lights that are far too bright or dim; fix light units and exposure first. Do not add auto exposure to a game where the player must read the same brightness everywhere (competitive shooters, puzzle games with fixed palettes); use fixed exposure and a neutral curve. If your colors must match concept art or UI swatches exactly, use None or Neutral instead of an ACES-style curve, and apply the tone mapper to the 3D view only.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Light intensities: a lamp ten times too bright clips under every curve.
- Exposure: too dark or too bright is this first, and the curve second.
- Metering range: a bright sky or one lamp can drag the average.
- Adaptation speed: slow reads as lag, fast reads as flicker.
- Curve: contrast, and how bright colors fade.
- Color space: a missing or a double sRGB encode looks like a bad curve.
- Grading: contrast and saturation on top of the curve.
- Local exposure: dark rooms with bright windows.

## Shipping bar

What a shipped version does that a first working version leaves out: Exposure comes mainly from the light arriving at surfaces, falling back to on-screen luminance only for very bright sources so dark materials are not brightened, and large ranges such as interior against sky are compressed locally with an edge-preserving filter before the tone curve, which is tuned so skies keep their color.

Signs of the first-try version, to look for in a render or a run:
- Exposure jumps when a dark or white object fills the view
- Interiors are black while the window is correct, or the sky burns out
- Skies turn gray or pale after tone mapping
- Artists darken albedo to fight the exposure

From [Real-Time Samurai Cinema: Lighting, Atmosphere, and Tonemapping in Ghost of Tsushima](https://advances.realtimerendering.com/s2021/jpatry_advances2021.pdf).

## Targets and checks

Render a linear gray ramp from 0 to 16 plus patches at 0.18, 1 and 16, and log the output of each curve: Reinhard gives about 0.15, 0.5 and 0.94, the Narkowicz ACES fit about 0.27, 0.80 and 1.0, and Neutral about 0.14, 0.87 and 1.0, all monotonic. Render a blue patch (0.02, 0.05, 1.0) multiplied by 1, 4 and 16 and read its HSV hue in the sRGB output: the ACES fit moves it from about 230 to 204 degrees, toward cyan, while Neutral stays within 6 degrees. Do not use pure (0, 0, 1): it never shifts. For auto exposure, step a constant scene's brightness by 8x and log the exposure value per frame: it should reach 90 percent of its target in 1 to 2 seconds with no oscillation, and stay within 1 percent frame to frame in a still scene. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add a tone mapping pass as the last step of lighting, before color grading and the sRGB encode. Inputs: the linear HDR buffer, a scalar exposure and a mode switch. Implement five curves in one shader and clamp the result: clamp, Reinhard, Hable (A=0.15, B=0.50, C=0.10, D=0.20, E=0.02, F=0.30, white 11.2) the ACES fit (a=2.51, b=0.03, c=2.43, d=0.59, e=0.14) and Khronos PBR Neutral (copy the GLSL sample from its repository). Compute exposure as 0.18 / average luminance, with the average taken from a log-luminance histogram of 64 bins that ignores the darkest and brightest 5 percent, clamped to a sane range, and smooth it with adapted += (target - adapted) * (1 - exp(-dt * 1.5)). Add a split-screen debug view that compares two curves and prints the exposure value.

- **Unity:** URP: add a Tonemapping override to a Volume with Mode None, Neutral, ACES or, from Unity 6.7, AgX (Neutral keeps colors closest to the textures). In the URP Asset, Grading Mode High Dynamic Range grades before tonemapping and Low Dynamic Range after. URP has no automatic exposure: use Post Exposure in Color Adjustments, the fixed Exposure override of Unity 6.7, or write a histogram pass. HDRP: Tonemapping modes None, Neutral, ACES, Custom (Toe and Shoulder strength, length and angle, Gamma) and External (a lookup texture), plus an Exposure override with Fixed, Automatic, Automatic Histogram, Curve Mapping and Use Physical Camera.
- **Unreal:** Post Process Volume: Film Slope, Toe, Shoulder, Black Clip and White Clip are the filmic tonemapper (defaults 0.88, 0.55, 0.26, 0, 0.04). Tone Curve Amount, Blue Correction and Expand Gamut tune the ACES-style behavior; set Tone Curve Amount and Expand Gamut to 0 to turn the curve off. Exposure: Metering Mode Auto Exposure Histogram (default), Auto Exposure Basic or Manual, Min and Max Brightness (EV100 when Extend Default Luminance Range is on), Exposure Compensation, Speed Up and Speed Down, Low Percent and High Percent for the histogram. Lens > Local Exposure (Bilateral or Fusion) can lift shadows and compress highlights.
- **Godot:** WorldEnvironment > Environment > Tonemap: tonemap_mode Linear, Reinhard, Filmic, ACES or AgX (AgX arrived in 4.4), tonemap_exposure (1.0) and tonemap_white (1.0; the docs suggest at least 6.0 for photoreal looks; AgX uses tonemap_agx_white instead). Auto exposure lives on CameraAttributes: auto_exposure_enabled, auto_exposure_scale (0.4) and auto_exposure_speed (0.5), with min and max sensitivity on CameraAttributesPractical or min and max exposure value on CameraAttributesPhysical. Auto exposure needs Forward+. The Compatibility renderer applies the curve while it draws each object and keeps no HDR buffer.

## Traps

Tone mapping and then gamma-encoding twice, or tone mapping a buffer that is already sRGB. Averaging the whole frame including the sky and one bright light, so exposure collapses when the sun enters the view; use a histogram or a center-weighted average and clamp the range. Adapting at one speed in both directions without thought; many games adapt faster to brighter scenes than to darker ones. Authoring a color grading LUT with one tone mapper and then switching to another. Expecting a curve to rescue lights that are 10 times too bright; fix the units. Letting bright saturated blues and oranges shift in hue and calling it the art style.

## Variants

Common curves, oldest first, then the exposure stages that feed them.

- **Reinhard** (2002): x / (1 + x) on each channel or on luminance; never clips. Cost: One divide.. Good: Trivial, smooth highlight roll-off.. Watch out: Flat contrast and grayed color, and the white point never quite reaches 1..
- **Hable filmic (Uncharted 2)** (2010): A rational curve with a toe, a linear middle and a shoulder, normalized by a white point. Cost: A few multiplies per channel.. Good: Deeper darks and a pleasing highlight shoulder; shipped in a AAA game.. Watch out: Six constants to tune by eye; per-channel hue shifts..
- **ACES fit** (2016): A five-constant curve fitted to the ACES reference rendering and output transform. Cost: A few multiplies per channel.. Good: Contrasty, cinematic, and available everywhere.. Watch out: Hue shifts on bright saturated colors; luminance-only fits oversaturate..
- **AgX** (2023): A display transform that works in a wide gamut with a sigmoid and keeps hue closer as colors approach white. Cost: A matrix, a curve and a matrix; or a small LUT.. Good: Bright colors fade to white with little hue shift; the default in Blender, an option in Godot and URP.. Watch out: Lower saturation and contrast than ACES unless you add a look..
- **Khronos PBR Neutral** (2024): Subtract a small offset, then compress only values above a start point and desaturate a little. Cost: A few operations.. Good: Keeps base colors almost exactly, so product and stylized colors survive.. Watch out: Less cinematic; the highlight compression is simple..
- **Eye adaptation (histogram auto exposure)** (2010s →): Build a log-luminance histogram of the frame in a compute pass (64 bins in Unreal), ignore the darkest and brightest slices, average the rest, and move the exposure toward that target over time. Cost: low; one compute pass and a tiny buffer. Good: robust to small bright lights and dark corners that fool a plain average; clamps and speeds are easy to expose to artists. Watch out: averages the whole frame, so small important areas can be too dark or too bright; slow adaptation reads as lag.
- **Local exposure** (2016 →): Let exposure vary across the image instead of using one value: lift dark regions and hold back bright ones, guided by a blurred luminance map. Unreal's Local Exposure adds artist controls for highlights and shadows on top of the global exposure. Cost: low to medium; a blurred luminance map and one full-screen pass. Good: a dark room and a bright window both stay readable in the same frame, without a flat curve. Watch out: halos around strong edges and a flat, HDR-photo look if pushed; one more setting to keep consistent with the art direction.

## In VR

Give both eyes the same exposure value; different adaptation per eye is uncomfortable. Adapt slowly and avoid sudden full-view brightness jumps, which are more jarring in a headset than on a monitor. On standalone headsets prefer a cheap fixed curve baked into the shader or a fixed exposure over a histogram pass.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Filmic Tonemapping Operators](http://filmicworlds.com/blog/filmic-tonemapping-operators/) (John Hable, 2010). The clearest introduction, with the Uncharted 2 curve and its constants (A=0.15 to F=0.30, white point 11.2, exposure bias 2) and a Reinhard comparison in shader code.
- [ACES Filmic Tone Mapping Curve](https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/) (Krzysztof Narkowicz, 2016). The five-constant ACES fit used in many engines, its error, and the warning that a luminance-only fit over-saturates brights. Pre-exposure so that 1.0 lands near 0.8.
- [Uncharted 2: HDR Lighting](https://gdcvault.com/play/1012351/Uncharted-2-HDR) (John Hable (Naughty Dog), 2010). The shipped-game context for the filmic curve: linear lighting, why clipping and Reinhard disappoint, and how the curve ties to the look of the game.
- [Khronos PBR Neutral Tone Mapper](https://github.com/KhronosGroup/ToneMapping/tree/main/PBR_Neutral) (Khronos Group, 2024). A short specification and GLSL sample: a small offset, then compression only above 0.76 with a little desaturation, so base colors survive. Built for product and e-commerce rendering.
- [AgX](https://github.com/sobotka/AgX) (Troy Sobotka, 2023). The OpenColorIO configuration and LUTs for AgX, the display transform that replaced Filmic as Blender's default in 4.0 and was added to Godot in 4.4. Designed to keep hue stable as colors go to white.
- [Automatic Exposure](https://knarkowicz.wordpress.com/2016/01/09/automatic-exposure/) (Krzysztof Narkowicz, 2016). Key-value exposure, a histogram that skips the darkest and brightest pixels, and exposure compensation, with the numbers he used.
- [Automatic Exposure Using a Luminance Histogram](https://bruop.github.io/exposure/) (Bruno Opsenica, 2019). A full compute-shader implementation: a 256-bin log2 histogram, the EV100 formulas, and time-smoothed adaptation.
- [Color Grading and the Filmic Tonemapper](https://dev.epicgames.com/documentation/en-us/unreal-engine/color-grading-and-the-filmic-tonemapper-in-unreal-engine) (Epic Games, 2025). Unreal's Slope, Toe, Shoulder, Black Clip and White Clip, plus Blue Correction and Expand Gamut, which exist because the ACES color space turns electric blues violet.
- [Tonemapping in URP](https://docs.unity.com/en-us/engine/6000.0/manual/post-processing-and-full-screen-effects/urp/effect-list/tonemapping) (Unity Technologies, 2025). The three modes in Unity 6 URP: None, Neutral and ACES, plus the HDR output options.
- [Environment and post-processing](https://docs.godotengine.org/en/stable/tutorials/3d/environment_and_post_processing.html) (Godot Engine). Godot's Linear, Reinhard, Filmic, ACES and AgX options with the trade-offs of each, and where exposure and white point live.
- [Real-Time Samurai Cinema: Lighting, Atmosphere, and Tonemapping in Ghost of Tsushima](https://advances.realtimerendering.com/s2021/jpatry_advances2021.pdf) (Jasmin Patry, 2021). A shipped game's exposure, local tone mapping and tone mapping color space, each with the problem it fixed.

Shipped games:

- **DOOM (2016)**: A pass-by-pass breakdown of one PC frame: clustered forward lighting with two thin G-buffers, a cached shadow atlas, streamed texture tiles, and reflections and TAA that reuse the previous frame. [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/)
- **INSIDE**: A small team got a filmic look in Unity with temporal AA, dithering against banding, and careful fog and lighting tricks. [Low Complexity, High Fidelity - INSIDE Rendering](https://www.gdcvault.com/play/1023002/Low-Complexity-High-Fidelity-INSIDE)
