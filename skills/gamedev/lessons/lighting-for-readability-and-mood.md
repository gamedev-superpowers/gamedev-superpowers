# Lighting for readability and mood

Also called: key light, fill light, rim light, bounce light, motivated light, three-point lighting, light pass.

Light the shape and the route first, then the feeling. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/lighting-for-readability-and-mood/

## Symptoms

- characters sink into the background
- scene looks flat
- players miss the way forward in a dark area
- enemies turn into black shapes in corners
- every light competes and nothing leads

## Use it when

When characters sink into backgrounds, when players miss the route in a dark level, when a scene has the right assets and still feels flat, and during blockout, before final materials, when the shapes light makes are easiest to judge on gray.

## Not when

Horror and stealth may want targets that are hard to see; keep the route and the fairness cues readable even then. Do not add a shadow-casting light for every accent: it costs frame time. Flat, unlit styles get their separation from value and outline instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Key direction and strength: what gives forms their light and shadow sides.
- Fill and ambient level: how much survives in shadow, and how flat it gets.
- Rim or back light: separates figures from any backdrop.
- Brightness and temperature ranking: which place or thing leads.
- Albedo: dark textures swallow light, and no light setup fixes that.
- Exposure, bloom and grading: they come after the lights and can undo them.
- Character shading: clamps, ramps and fresnel when scene lights cannot be trusted.

## Shipping bar

What a shipped version does that a first working version leaves out: Characters stay readable wherever they stand: the light they receive is clamped between a minimum and maximum set per area, an edge highlight separates them from the background, and distant characters are brightened and given a larger edge. The lighting also holds up on the lowest graphics settings, so nothing gameplay depends on comes from an effect a player can turn off.

Signs of the first-try version, to look for in a render or a run:
- A character turns into a black shape in a corner.
- One flat ambient value: no light side and no shadow side.
- A character that reads up close disappears at range.
- Readability that vanishes when shadows or other settings are lowered.

From [VALORANT Shaders and Gameplay Clarity](https://technology.riotgames.com/news/valorant-shaders-and-gameplay-clarity).

## Targets and checks

Capture each gameplay space in grayscale from the game camera: the light and shadow sides of characters differ, and they stand apart from what is behind them in every corner. Walk each critical path both ways. Repeat with the darkest and lightest character skins and outfits. Ask a new player to point to the way forward on entering each space. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Light on gray materials in passes: global key and ambient, then the route (rank exits and the critical path by brightness or temperature), then gameplay (cover, enemies, hazards), then mood. Keep one dominant key direction per space, set fill so shadow sides keep readable detail, and give characters a rim or back light plus a floor and ceiling on how dark and bright they can get. Motivate strong lights with a visible source. Test with the free camera: each read that gameplay depends on must survive every approach direction. Change lights before changing material or PBR values.

- **Unity:** Use one Directional Light as the key, Spot and Point Lights for the route, and ambient or baked light as fill. Keep character-only rim lights on their own Rendering Layer. Indirect Multiplier scales how much a light bounces.
- **Unreal:** Use Directional, Spot and Rect Lights with Static, Stationary or Movable mobility according to whether they change. Lighting Channels let a rim light hit characters and not the set.
- **Godot:** Use DirectionalLight3D for the key and OmniLight3D or SpotLight3D for the route, set ambient light on the Environment, and limit a rim light to characters with light_cull_mask.

## Traps

Raising ambient until shadows disappear, which removes the shape you wanted. Rim light on everything, so nothing stands out. Tuning on pale skin only, so that characters with dark skin lose their faces. Very dark albedo that no light can lift. Judging in the editor view instead of through the game camera with its post effects.

## In VR

Change exposure gently, and judge dark areas and rim lights in the headset, not on the mirror window.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Level Design Book: Lighting](https://book.leveldesignbook.com/process/lighting) (The Level Design Book). Light types, three-point lighting, motivated light and a four-pass way to light a level for play.
- [GDC 2018: How To Light A Level, slides and transcript](https://www.blog.radiator.debacle.us/2018/03/gdc-2018-how-to-light-level-slides-and.html) (Robert Yang, 2018). Why three-point lighting breaks when the player holds the camera, and how to light routes and encounters anyway.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). Warm-to-cool shading, rim highlights and ambient light chosen to keep characters readable and grounded.
- [VALORANT Shaders and Gameplay Clarity](https://technology.riotgames.com/news/valorant-shaders-and-gameplay-clarity) (Brandon Wang, Riot Games). One directional light, stylized shading, clamps per area and edge light in a competitive game.
- [Digital Lighting and Rendering](https://www.3drender.com/light/) (Jeremy Birn, book). Key, fill, bounce and rim light in depth, and composing a frame with light.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010, Light and form). A painter's account of how light models a form.
