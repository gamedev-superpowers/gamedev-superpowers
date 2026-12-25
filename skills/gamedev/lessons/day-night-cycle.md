# Day and night cycle

Also called: day night cycle, time of day, dynamic time of day, sun position, solar angle, moonlight, dusk, dawn, shadow crawling, shadow shimmer, sky light, ambient probes, auto exposure, dynamic sky.

Move the sun, then fix everything that assumed it stood still. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/day-night-cycle/

## Symptoms

- shadows flicker or crawl while the sun moves
- nights are pitch black or look like grey day
- interiors stay bright at night
- my day night cycle drops the frame rate
- sunset and sunrise look muddy
- reflections show the wrong time of day
- the lighting pops when the time changes

## Use it when

Add a cycle when time changes something the player does: danger, who is where, what is open, what can be seen. If it is only atmosphere, two or three fixed lighting setups that change between areas or missions give better pictures for far less work.

## Not when

Do not add a cycle to a level-based game whose art is composed for one light. Do not use physically dark nights where the player must fight or navigate. Do not rely on auto exposure alone across the range from noon to moonlight.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Day length: how fast light and shadows move.
- Sun path tilt: how high noon is and how long shadows are.
- Curves for color, intensity and exposure: the look at each hour.
- Shadow update step and cascade setup: crawl against cost.
- Indirect light method: baked key frames, amortized probes or ray tracing.
- Night design: moon brightness, lamps, what is allowed to hide.
- What the clock drives in play: enemies, schedules, shops.

## Shipping bar

What a shipped version does that a first working version leaves out: Indirect light and reflections follow the sun, updates are spread over frames or blended between key frames, nights stay readable and no transition pops.

Signs of the first-try version, to look for in a render or a run:
- a bright room with a black window
- shadows swimming along the ground
- a sudden jump in ambient light at dusk

Measured cost: Ghost of Tsushima updates one tetrahedral probe mesh of about 5,000 probes per frame in async compute, and projects the sky into spherical harmonics in about 60 microseconds (2021, PS4).

From [Real-Time Samurai Cinema: Lighting, Atmosphere, and Tonemapping in Ghost of Tsushima](https://advances.realtimerendering.com/s2021/jpatry_advances2021.pdf).

## Targets and checks

Add a debug slider for the time and capture the same viewpoints, indoors and out, every two hours. Play a full cycle at ten times speed and watch for pops in light, shadows, reflections and fog. Film one shadow edge for a minute at normal speed to see crawl or steps. Record GPU time on frames where shadows or probes update, not only the average. At the darkest hour check that enemies, paths and pickups are visible on a dim screen. Sleep or fast-travel across hours, save and reload. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First ask what time must change in play, how long a day lasts, whether the player can wait or sleep through it, and what lighting is baked today. Keep one game clock as the only source of truth and derive sun and moon direction, their color and intensity, sky, ambient and reflection lighting, fog and exposure from it through curves an artist can edit. Use one shadow-casting directional light at a time, fade its intensity to zero before it crosses the horizon, and clamp its lowest angle for shadows so they do not stretch across the whole map. Update shadow direction in small steps and measure the cost of each step. For indirect light use a few baked key frames blended by time, or live probes updated a few per frame; interiors need it most. Set a target exposure per time of day with tight auto-exposure limits, and design night for reading enemies and paths. Save the clock, and make everything that depends on it correct after a jump.

- **Unity:** Rotate the Directional Light from the game clock. In HDRP use the Physically Based Sky and light intensities in lux; refresh Reflection Probes with RenderProbe using time slicing, and blend baked lighting scenarios of Adaptive Probe Volumes if baked.
- **Unreal:** Drive the DirectionalLight with SkyAtmosphere and a SkyLight set to real-time capture; the Sun Position Calculator plugin gives real angles. With Virtual Shadow Maps any light rotation invalidates its cached pages, so measure shadow cost with the sun moving.
- **Godot:** Rotate the DirectionalLight3D and set a second one for the moon or swap them. ProceduralSkyMaterial or PhysicalSkyMaterial follow the light; set the Sky process mode to Incremental for slow changes or Realtime for fast ones, and drive Environment exposure with curves.

## Traps

Turning the sun below the horizon while it still lights the ground from underneath. Lighting the sun and moon at once with two sets of shadows. Leaving exposure automatic, so night is brightened back into a dull day. Tuning every effect and lamp at noon. Making a day so short that shadows visibly sweep.

## In VR

Low sun in the eyes and fast exposure swings are uncomfortable in a headset. Adapt slowly and cap the brightness of the sun disk and bloom.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Challenges of Rendering an Open World in Far Cry 5](https://www.advances.realtimerendering.com/s2018/The%20Challenges%20of%20Rendering%20an%20Open%20World%20in%20Far%20Cry%205%20(With%20Notes).pdf) (Stephen McAuley (Ubisoft Montreal), 2018). A physically based day in a shipped open world: baked key frames, the moon, exposure and why night was the hard part.
- [Real-Time Samurai Cinema: Lighting, Atmosphere, and Tonemapping in Ghost of Tsushima](https://advances.realtimerendering.com/s2021/jpatry_advances2021.pdf) (Jasmin Patry, 2021). Continuous time of day with weather: how probes are kept up to date, exposure and making night read as night.
- [Ray tracing the world of Assassin's Creed Shadows](https://advances.realtimerendering.com/s2025/content/Advances%202025%20-%20Raytracing%20the%20world%20of%20Assassin's%20Creed%20Shadows.pdf) (Melino Conte, Luc Leblanc (Ubisoft Montreal), 2025). Why baked key frames stop scaling with seasons and weather, and what replaced them.
- [Virtual Shadow Maps in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/virtual-shadow-maps-in-unreal-engine) (Epic Games). What a rotating light invalidates and how to look at the cost.
- [Virtual Shadow Maps](https://graphics-programming.org/blog/virtual-shadow-maps) (Graphics Programming Discord (from GPU Zen 3), 2024). Cached shadows and time of day, with the idea of stepping the sun's rotation.
- [Virtual Shadow Maps in Fortnite Battle Royale Chapter 4](https://www.unrealengine.com/tech-blog/virtual-shadow-maps-in-fortnite-battle-royale-chapter-4) (Andrew Lauritzen and Ola Olsson (Epic Games), 2023). A shipped game whose sun shadows could not be cached well enough, and what it traded to fit them in the budget.
- [General Solar Position Calculations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) (NOAA Global Monitoring Division, 2026). The formulas for the sun's real height and direction from date, time and place.
- [Daylight cycle](https://minecraft.wiki/w/Daylight_cycle) (Minecraft Wiki, 2026). A 20-minute day tied to rules: when monsters spawn and when players can sleep.

Shipped games:

- **Ghost of Tsushima**: Capture albedo, normals and depth cubes offline, then relight one probe a frame in async compute. Far shadow maps could not shadow interiors, so the depth cube is traced for occlusion with 4×4 filtering, which the talk calls crude but cheap. [Real-Time Samurai Cinema: Lighting, Atmosphere, and Tonemapping in Ghost of Tsushima](https://advances.realtimerendering.com/s2021/jpatry_advances2021.pdf)
