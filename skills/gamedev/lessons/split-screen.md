# Split-screen and couch co-op

Also called: split screen, splitscreen, couch co-op, local multiplayer, local co-op, drop-in drop-out, second player, dynamic split screen, Voronoi split screen, shared screen camera, PlayerInputManager, SubViewport, same screen multiplayer, same TV, two controllers, 2 player, side by side, play with a friend at home.

Two people, one television, and a game drawn twice. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/split-screen/

## Symptoms

- second player cannot join
- frame rate halves in split screen
- both controllers move the same character
- prompts show on the wrong half of the screen
- enemies only react to player one
- the interface is unreadable in split screen
- two people on one couch want to play at the same time
- add a second player on the same computer or television
- both players need their own camera
- let a friend pick up another controller and join

## Use it when

Use it when playing in the same room is part of why someone would choose your game: co-op campaigns, party games, racing, sandboxes. Keep one shared camera when the space is flat or small and the players fight the same things. Decide before levels are built, because level width, puzzle design and the performance budget all depend on it.

## Not when

Do not add split-screen to a game whose story, horror or puzzles depend on one viewpoint, or whose frame budget has no room for a second view and cannot be cut. Do not split a top-down game where one camera can frame everybody.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Whether to split at all: shared camera, fixed split or one that joins and divides
- Number of local players supported
- Per-view quality: render resolution, shadows, draw distance, particles, decoration
- Frame-rate target in split-screen, which may differ from single-player
- Split direction and field of view, which decide what each person can see
- How much HUD each view keeps and which menus take the whole screen
- Level layout: how far apart players may get

## Targets and checks

Capture frame time on the weakest target with one view and with the maximum number of views in the busiest scene, both cameras looking opposite ways, and compare CPU and GPU separately against the budget. Join, leave, unplug and replug each controller during play, in menus and during a cutscene: nobody else loses control. Read every HUD string at couch distance on the smallest viewport. Check that each prompt, rumble, damage flash and menu reaches only its owner. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First decide and write down: shared camera, fixed split or dynamic split, and the maximum number of local players. Replace every global reference to the player (camera, AI targets, triggers, pickups, audio, save, UI) with a list of local players. Joining: a press on an unclaimed device creates a player bound to that device; leaving or unplugging frees it without ending the game. Give each player a camera with its own viewport rectangle, HUD root, prompts and menu focus, and decide which menus pause everyone. When a viewport's aspect changes, set the field of view so the needed horizontal or vertical extent stays. Scale shadows, particles, draw distance and render resolution by view count through one quality preset. Keep a debug command that adds a second view driven by the same controller, so split-screen is tested daily.

- **Unity:** The Input System's PlayerInputManager joins players by button press or join action and, with Split-Screen on, resizes each PlayerInput's camera; its screen rectangle can keep an area back for shared UI. Restrict each player's UI with MultiplayerEventSystem and InputSystemUIInputModule.
- **Unreal:** UGameInstance::CreateLocalPlayer adds a local player. Project settings under Local Multiplayer (bUseSplitscreen and the two, three and four player layouts) set how the screen divides. Test with stat splitscreen where available and Unreal Insights.
- **Godot:** Use one SubViewport per player, each with its own camera, inside SubViewportContainers. SubViewports share the main World3D by default. Enable the audio listener on the SubViewport that should hear 3D sound, and route input per device yourself.

## Traps

Adding the second view at the end of production, when levels already use the whole frame budget. A global “the player” that every enemy, trigger and sound reads. One menu that pauses both people, or that either controller can steer. Shrinking the single-player interface until nobody can read it. One audio listener, so the second person hears the first one’s surroundings.

## In VR

Split-screen does not apply to a headset. A second local player uses the flat monitor with their own camera, which adds one more view to the headset's two: budget it as a third view and let it render at a lower rate.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Ready, Player 2: Traveller’s Tales And Co-Op](https://gameinformer.com/b/features/archive/2013/01/14/ready-player-2-traveller-39-s-tales-and-co-op) (Game Informer, 2013). The Lego developers on what one shared screen gave them, what it prevented and why they let the screen divide.
- [Optimizing Content for Splitscreen](https://docs.unrealengine.com/udk/Three/OptimizingForSplitscreen.html) (Daniel Wright (Epic Games), Unreal Development Kit). Where the second view costs, with the measured targets for a Gears of War 3 level on Xbox 360 and what was cut to reach them.
- [Split-screen and GameShare networking in Survival Kids](https://unity.com/blog/split-screen-and-gameshare-networking-in-survival-kids) (Andy Bastable (Unity), 2025). Retrofitting local players into a networked game: one input owner per console, private prompts, and a debug command for testing with one controller.
- [The making of Terraria for consoles, part 3: Split-screen & Menus](https://medium.com/@watsonwelch/terraria-on-console-10-years-later-part-3-split-screen-menus-033759c05977) (Watson Welch). Adding four-player split-screen late, and rebuilding an interface made for a mouse to fit a quarter of a television.
- [The Making Of Split Fiction: Behind-The-Scenes Of Character Design & Animation](https://80.lv/articles/the-making-of-split-fiction-behind-the-scenes-of-character-design-animation) (80 Level, with Hazelight, 2025). Hazelight’s artists on rendering everything twice and on the camera tricks a second viewpoint takes away.
- [A New Approach to Local Multiplayer / Splitscreen Perspective With Raytracing](https://ph3at.github.io/posts/Ray-Coop-Camera) (PH3, 2023). A tour of fixed, dynamic and unsplit screens, including the shared camera the author built for Ys VIII and Ys IX and where it fails.
- [Voronoi split screen notes](https://mattwoelk.github.io/voronoi_split_screen_notes) (Matt Woelk, 2016). Build the dividing line that turns with the two players and merges when they meet.
- [The Player Input Manager component](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.14/manual/PlayerInputManager.html) (Unity Technologies, Input System 1.14). Join behaviors, automatic split areas and per-player UI in one component.
- [Using Viewports](https://docs.godotengine.org/en/stable/tutorials/rendering/viewports.html) (Godot, stable). How extra views share one world, and why a second view needs its own listener and input setup.

Shipped games:

- **GoldenEye 007**: Rare's team spent about a year adding small movements, sounds and reactions, one layer on another, until the game seemed to listen to the player. [Classic Postmortem: GoldenEye 007](https://www.youtube.com/watch?v=Z1Fx18cppZk)
