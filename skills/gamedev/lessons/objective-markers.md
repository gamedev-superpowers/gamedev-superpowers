# Objective markers

Also called: objective marker, quest marker, waypoint, compass bar, off-screen indicator, edge arrow, POI marker, screen clamp, navigation marker, threat indicator.

Point the way without becoming the only thing anyone looks at. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/objective-markers/

## Symptoms

- players don't know where to go next
- my off screen arrow points the wrong way
- marker shows up when the target is behind the camera
- players stare at the waypoint instead of the world
- the screen is full of icons
- players think the edge flash means they were hit
- players walk into walls following the marker
- players can't find an objective on another floor

## Use it when

Use a marker when the player knows what to do and not where: a teammate who is down, a dropped item, an exit in a place that looks the same everywhere. If finding the way is the game, as in a puzzle house or a search for a hidden ruin, an exact marker solves it for them. Landmarks, light and a path painted into the world can also carry direction with no interface at all.

## Not when

Do not mark everything that can be visited or picked up. Do not put an exact marker on something the player is meant to search for. Do not use an edge flash for position. Do not let a marker sit over an enemy's attack or the object itself at close range.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- visibility rule: always, on request or after a stall sets how much players look at the world
- precision: exact point, rough area or direction sets how much searching is left
- screen margin: whether arrows are seen or cut off
- distance readout: whether the player can judge the trip before starting
- near fade: whether the marker hides what it marks
- shape and color per meaning: whether threats, goals and allies read apart
- marker count: whether the one that matters stands out
- height cue: whether floors cause wasted walking

## Shipping bar

What a shipped version does that a first working version leaves out: God of War replaced an edge flash that players read as damage with arrows circling the character, separates incoming attacks from idle enemies, and keeps the idle ones quiet.

Signs of the first-try version, to look for in a render or a run:
- The arrow flips when the target goes behind the camera
- Every marker has the same look
- Markers cannot be turned off

From [Evolving Combat in 'God of War' for a New Perspective](https://www.youtube.com/watch?v=hE5tWF-Ou2k).

## Targets and checks

Put a target directly behind, above, below and just past each side of the view and check the arrow in every case, on a 16:9 screen and a wide one. Play a level with markers hidden and note where testers get lost. With markers on, ask testers afterward to describe two places they passed. Show a mid-fight clip and ask what each indicator means. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Treat a marker as a view of one goal, never as part of the goal logic. Each frame, take the target into camera space. If it is in front and inside the screen margins, draw the marker on it. Otherwise place an arrow on an inset rectangle along the camera-space direction and rotate it that way, with an explicit fallback for straight behind. Fade the marker out near the goal, show height where floors matter, and give distance only if it changes a decision. Give incoming threats, goals and idle information different shapes and colors, and keep edge glows for damage. Cap the number of markers, keep them inside the safe area, and add settings for hiding them or showing them on request.

- **Unity:** Camera.WorldToViewportPoint gives x and y from 0 to 1, with z as distance from the camera, negative behind it. Use camera.transform.InverseTransformPoint for the arrow direction, place a RectTransform on a screen space canvas and clamp inside Screen.safeArea.
- **Unreal:** Project World Location to Widget Position accounts for the UMG scale when the target is visible. For the arrow, take the target in camera space with Inverse Transform Location (X forward, Y right, Z up) and do not rely on a projection for points behind.
- **Godot:** Camera3D.unproject_position gives the screen point. Check is_position_behind first, and use camera.to_local for the arrow direction, where forward is -Z. Draw the Control on a CanvasLayer.

## Traps

A straight-line marker to a target on the other side of a wall, so players walk into the wall. An arrow that points to the wrong side when the target is behind the camera. A marker that covers the thing it marks. No sign of whether the target is above or below. An edge glow that reads as damage. Six meanings with one shape. No way to turn markers off.

## In VR

There is no screen edge to clamp to. Put the goal marker at its depth in the world, and show things behind with a short arrow near the center of view or around the hands.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Evolving Combat in 'God of War' for a New Perspective](https://www.youtube.com/watch?v=hE5tWF-Ou2k) (Mihir Sheth (Santa Monica Studio), 2019, Minutes 19 to 21). The team shows the off-screen indicators they tried and the one they kept.
- [No More Wrong Turns](https://gamedeveloper.com/design/no-more-wrong-turns) (Nerurkar, The marker and compass parts). Sorts markers, compasses and maps with examples from shipped games.
- [Letting go of quest-obsession, and soaking in the world of Fallout 4](https://gamedeveloper.com/business/letting-go-of-quest-obsession-and-soaking-in-the-world-of-fallout-4) (Kris Graft). A first-hand account of how an open world reads once the markers are off.
- [Positioning On-Screen Indicators to Point to Off-Screen Targets](https://code.tutsplus.com/positioning-on-screen-indicators-to-point-to-off-screen-targets--gamedev-6644t) (Envato Tuts+). Works through the math that puts an arrow on the screen edge and turns it.
- [The Level Design Book: Wayfinding](https://book.leveldesignbook.com/process/blockout/wayfinding) (The Level Design Book). Direction without interface, ordered from a faint nudge to a sure one.
- [Xbox Accessibility Guideline 109](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109) (Microsoft). Why optional waypoints help players who lose track of where they were going.
- [Assassin's Creed Odyssey Guided, Exploration modes detailed](https://stevivor.com/news/assassins-creed-odyssey-guided-exploration-modes-detailed) (Stevivor). One game with markers on and off as two modes, and a writer who preferred them on.
- [Open-world D&D game Warlock doesn't have AAA-standard waypoints](https://www.gamesradar.com/games/open-world/open-world-d-and-d-game-warlock-doesnt-have-aaa-standard-waypoints-because-the-devs-want-players-to-feel-that-when-they-found-things-it-was-based-on-their-actions/) (GamesRadar+, quoting Dominic Guay). A general manager explains what their team thinks players lose by following a waypoint.

Shipped games:

- **God of War Ragnarök**: Santa Monica rebuilt most of the UI code, set a minimum body font size, built dynamic layouts for text scaling and translation, moved icons into one custom font and reworked menus where playtests showed players lost. ['God of War Ragnarök': Building the UI for a AAA Sequel](https://www.youtube.com/watch?v=C5gfkeFXDq8)
