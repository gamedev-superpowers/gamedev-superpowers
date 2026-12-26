# Maps and minimaps

Also called: minimap, mini-map, fog of war, world map, compass, waypoint, objective marker, radar, north up, rotating map, wayfinding, exploration.

Whatever the little map answers, players stop asking the world. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/maps-and-minimaps/

## Symptoms

- players stare at the minimap instead of the world
- the minimap is a clutter of icons
- players get lost even with a map
- fog of war has jagged or blocky edges
- the map rotation confuses players
- rendering the minimap costs too much frame time

## Use it when

Use a minimap when the player must act on things off screen right now: enemies, allies, a lane, a ship around you. For a slow journey to a known place, a compass strip, a marker in the world or a map you open may be enough. Leave the minimap out when finding the way is the game, and test that players can manage before you do.

## Not when

Do not add a minimap by habit to a linear level or a single-screen game. Do not mark every collectible from the start in a game about exploring. Do not render the whole 3D scene twice for a top-down picture that never changes.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- which things get an icon at all, and when
- zoom and range: how far ahead the player can plan
- north-up or heading-up: overview against steering
- fog of war: rewards scouting and hides information
- compass strip, world markers or environmental cues instead of a map
- landmarks visible from far away: less need for any map
- opening a full map on demand instead of an always-on corner
- objective markers: exact position or a search area

## Targets and checks

Record a few minutes of play and count how long the eyes or camera stay on the route indicator versus the world, or ask the tester afterwards to sketch the area. Ask players to point to a named place with the map closed. Check the map with color blindness simulation, at television distance and on the smallest screen. Count icons on screen in the busiest spot. Time the minimap's draw and vision update. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before drawing a map, write down the questions it must answer (where am I, where is the goal, what threatens me, where have I not been) and show only that. Choose per question between a minimap, a compass strip, a world marker and a full-screen map. Keep map data separate from drawing: a registry of markers (position, type, priority, floor, visibility rule), filtered and capped each frame, with important types on top and off-range targets clamped to the rim with an arrow. Offer north-up and heading-up if the game has both navigation and overview needs; heading-up follows the camera, and icons stay upright. For fog of war store per-cell state (unseen, seen, visible) on a grid coarser than the level art, update vision at a fixed low rate, smooth only the rendering, and save the seen bits. Draw the minimap from simple geometry or a baked image instead of rendering the scene a second time each frame. In competitive multiplayer the server must not send hidden positions. Ask the user whether exploration or efficiency matters more before adding a route line.

- **Unity:** For a live view, a second Camera rendering to a RenderTexture shown in a RawImage, with a culling mask that draws only map layers; for icons, a UI layer positioned from a marker registry. Fog as a small Texture2D updated from the grid and sampled by the map shader.
- **Unreal:** SceneCaptureComponent2D writing to a TextureRenderTarget2D, with capture every frame turned off for static terrain; UMG widgets for markers; a render target or dynamic texture for fog.
- **Godot:** A SubViewport with its own Camera2D or Camera3D shown through a SubViewportContainer or a ViewportTexture; markers as Control nodes; fog as an ImageTexture updated from the grid.

## Traps

So many icons that none stands out. Showing through fog where enemies are, or sending the client data it should not have in a competitive game. Turning the map with the character while the camera looks elsewhere. Telling icons apart by color only. No marker for above or below in a game with floors. A minimap too small to read on a television or a handheld.

## In VR

A minimap stuck to the view is hard to read and tiring. Put the map on something the player holds or wears, or in the world, and let them raise it when they want it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Exploration in 'Ghost of Tsushima': Letting the Island Guide You](https://www.youtube.com/watch?v=b5rUPBWgwuw) (Parker Hamilton (Sucker Punch), 2021, From 20:38, the compass, the map experiment and the guiding wind). Why a shipped open world removed its compass, what failed first and what the replacement cost.
- [A Story of Fog and War](https://www.riotgames.com/en/news/story-fog-and-war) (Riot Games, 2016). How League of Legends smoothed a coarse visibility grid without paying for a finer one.
- [Map Usage in Virtual Environments: Orientation Issues](https://people.csail.mit.edu/mtsezgin/1.pdf) (Rudolph P. Darken, Helsin Cevik, 1999). North-up against forward-up maps, measured on different search tasks.
- [Rethinking the Mini-map: A Navigational Aid to Support Spatial Learning in Urban Game Environments](https://cs.brown.edu/~nkhan6/docs/khan_rahman_ijhci17.pdf) (Numair Khan, Anis Rahman, 2017). What a minimap with a highlighted route takes away, and an alternative built on landmarks.
- ['Diablo': A Classic Game Postmortem](https://www.youtube.com/watch?v=VscdPA6sUkc) (David Brevik, 2016, From 44:47, the automap debate). A shipped game's choice between a parchment map screen and an overlay that keeps the player moving.
- [Far Cry 5 and Assassin's Creed: Origins are both dumping the mini-map](https://www.pcgamer.com/far-cry-5-and-assassins-creed-origins-are-both-dumping-the-mini-map) (PC Gamer, 2017). Two large games that moved points of interest from a corner map into tools the player raises.
- [SubViewport](https://docs.godotengine.org/en/stable/classes/class_subviewport.html) (Godot Engine contributors, 2026). A second view rendered to a texture, the engine route to a live minimap.
