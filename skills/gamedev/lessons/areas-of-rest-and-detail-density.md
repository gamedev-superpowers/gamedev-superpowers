# Areas of rest and detail density

Also called: areas of rest, detail density, visual noise, clutter, clustering, 70/30 rule, readability, rest area.

Detail stands out only when something next to it stays quiet. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/areas-of-rest-and-detail-density/

## Symptoms

- level looks too busy
- players cannot see enemies against the walls
- art pass made the level harder to read
- everything looks equally important
- player loses their own character
- too much detail
- noisy texture
- overwhelming

## Use it when

When players lose enemies, pickups or their own character against the scenery, when an art pass has made a readable blockout confusing, and when a screenshot turns to noise at thumbnail size.

## Not when

Games about searching clutter (hidden object, prop hunt, escape rooms) want busy spaces. Rest is not blankness: keep a readable material, gentle gradients and enough landmarks to navigate by. Treat the 70/30 split as a starting point, not a target to measure to the percent.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Texture contrast: the loudest source of noise on large surfaces.
- Normal and roughness detail: noise that often shows only once lights and camera move.
- Prop count and grouping: a cluster reads as one thing, an even scatter as many.
- Background value range: close values calm a surface without removing its detail.
- Distance: simpler far assets and fog lower noise where nothing is played.
- Lighting: shadow patterns and many small lights add clutter of their own.
- The subject: rim light or value contrast, when the background cannot change.

## Targets and checks

Screenshot ten gameplay positions with characters in place. Compute edge density on a 16 by 9 grid with one fixed threshold; tiles around characters, pickups and doorways should be quieter than the median of the frame. Shrink each shot to thumbnail width: player, threats and exit must still be findable. Time testers finding a target before and after. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before adding decoration, list the large surfaces and mark each as rest or detail. Keep walls and floors behind characters, pickups and routes low in texture contrast and close in value. Put detail in clusters at landmarks, edges and places the player inspects up close: one large element with a few smaller ones, not an even scatter. Lower normal-map strength and roughness variation on rest surfaces as well as color contrast. Judge from gameplay camera height and distance, in motion, with characters present.

- **Unity:** Give rest surfaces their own materials with less Base Map contrast, weaker normal maps and steadier smoothness. Review values with a Volume whose Color Adjustments saturation is at -100.
- **Unreal:** Give rest surfaces material variants with weaker normal and roughness detail, calm the far field with Exponential Height Fog, and check values with a Post Process Material that outputs luminance.
- **Godot:** Give rest surfaces their own StandardMaterial3D with less albedo contrast and weaker normal maps, use Environment fog to calm the distance, and set adjustment_saturation to 0 for a value check.

## Traps

Adding detail evenly because each surface looks empty up close in the editor. Calming the color while normal maps and shadow patterns still sparkle. Clearing so much that no landmark or material is left. Putting the busiest decal or bush behind a doorway, a pickup or the line of fire. Finishing every area to the same degree. Hiding a weak design under texture.

## In VR

Keep rest surfaces calmer than on a monitor if fine high-contrast detail shimmers, and judge it in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Environment Design: Modularity, Color & Composition](https://80.lv/articles/environment-design-modularity-color-composition/) (Felix Leyendecker, 80 Level, interview). A shipped-shooter environment artist on the 70/30 rule, calm surfaces and how lighting changes what needs detail.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). How a whole game held texture and geometric detail back so that characters stay readable.
- [Environment Art](https://book.leveldesignbook.com/process/env-art) (The Level Design Book, online book). Why an art pass can make a level illegible, and what clustering, value and plain walls do about it.
- [Environment Done Right: Geometry, Space, Light!](https://80.lv/articles/environment-done-right-geometry-space-light/) (Jihoon Kim, 80 Level, interview). Broad clean spaces around the characters, value ratios and checking a scene with a squint.
- [VALORANT Shaders and Gameplay Clarity](https://technology.riotgames.com/news/valorant-shaders-and-gameplay-clarity) (Brandon Wang, Riot Games). A competitive game that keeps environment shading simple and gives the extra treatment to characters.
- [Measuring visual clutter](https://doi.org/10.1167/7.2.17) (Ruth Rosenholtz, Yuanzhen Li, Lisa Nakano, 2007). Ways to put a number on clutter, checked against how fast people find things.
- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve). "Areas of rest" in Valve's own words.
- [League of Legends VFX Style Guide](https://web.archive.org/web/20220215003607/https://nexus.leagueoflegends.com/wp-content/uploads/2017/10/VFX_Styleguide_final_public_hidpjqwx7lqyx0pjj3ss.pdf) (Riot Games, 2017). Keeping effects readable by limiting noise.
- [How to Reduce Visual Confusion in Your Game](https://gamedeveloper.com/design/how-to-reduce-visual-confusion-in-your-game) (Game Developer). What clutter does to players.

Shipped games:

- **Firewatch**: Break the reference into color layers, silhouettes and story details, then rebuild each with a system artists can tune: a sky built from chosen colors, fog colored by a texture strip, and trees that puff up with distance. [The Art of Firewatch](https://www.youtube.com/watch?v=SdxQ3HlhTE8)
- **Mirror's Edge Catalyst**: Agree on a few keywords and concrete references, strip detail until only what has a purpose remains, settle the big shapes while the level is simple, and let color point the way. [Mirror's Edge Catalyst: Evolving and Creating a Style](https://www.youtube.com/watch?v=0N2-6ZTl5bs)
- **Forza Motorsport 7**: Turn 10 ranked screen areas by where drivers look, put detail on corners and a few key views, kept texture values in a realistic range and dropped objects the track camera never saw or that were only a few pixels wide. [Art Direct for 100 MPH: Balancing Visuals with Performance for Forza Motorsport](https://www.youtube.com/watch?v=COqSiGFnK50)
