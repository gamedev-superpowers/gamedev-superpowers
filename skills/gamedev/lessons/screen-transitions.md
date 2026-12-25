# Screen transitions

Also called: screen transition, scene transition, screen wipe, iris wipe, battle transition, battle swirl, gradient wipe, transition shader, masked loading, hidden loading screen.

Cover the screen, change the world behind it, and uncover. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/screen-transitions/

## Symptoms

- the old level is visible for a frame during my fade
- the screen stays black forever
- my loading progress stops at 90 percent
- the transition freezes when the game is paused
- button presses get lost during the fade
- the player takes damage while the screen is black
- the iris circle is an oval
- the reveal skips and pops after loading
- transitions feel slow after an hour of play
- two transitions run on top of each other

## Use it when

When the world has to change in a way that would look broken in the open: a new level, a battle, a jump in time, a respawn far away. A wipe or iris points somewhere, so use it when there is something to point at. A plain fade is enough for most menus. Skip the transition where players repeat an action constantly, like a quick retry after death. To remove one object rather than the whole screen, see dissolve and burn.

## Not when

Do not add one where the change can simply happen, such as a fast retry or a tab in a menu used all the time. Do not flash or strobe the screen. Do not use a long, showy transition for anything that happens many times an hour.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- duration of cover and reveal: ceremony against waiting
- mask picture: wipe, iris, swirl or pattern
- edge softness: crisp cut-out against soft fade
- color: black hides best, white is harsh and risky
- direction and center: where the eye is led
- easing: snap against drift
- when control returns: lost presses and stickiness
- minimum hold: a flicker on fast machines
- when the load starts: how long the hold lasts
- sound: whether the cover feels like an event
- what the first revealed frame shows: orientation in the new place

## Targets and checks

Record the screen and step through it: no frame may show a half-built scene. Run it on the slowest target. Press every button in each state. Pause halfway. Ask for two at once, then trigger them back to back and count: no more than three changes from dark to bright in any second. Make the load fail and check that the player can still get out. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build one transition overlay, drawn above the game and the HUD, that owns a progress value and a grayscale mask. It has three states: cover, hold, reveal. Swap scenes only at full cover, and stay in hold until the new scene is loaded and has drawn a frame. Start with 0.33 s each for cover and reveal, up to 1 s for a battle intro, and less for doors used constantly. Run on unscaled time with the step capped at 1/30 s. Stop game actions while covered. Keep the last button press and apply it when the reveal starts. Ignore or queue a second request. Give the hold a timeout that leads to a usable error screen. Use one dark color and no flashes, and never let covers and reveals add up to more than three flashes a second.

- **Unity:** SceneManager.LoadSceneAsync with allowSceneActivation false until covered; progress stops at 0.9, so wait for that and not for isDone. Other async operations, such as UnloadSceneAsync, wait in line until you allow the activation. An overlay Canvas with a UI material, kept with DontDestroyOnLoad, driven by Time.unscaledDeltaTime.
- **Unreal:** A Widget Blueprint put on screen with Add to Viewport, showing a material whose domain is User Interface, with progress as a scalar parameter. Keep the persistent level and swap what is under the cover with Load Stream Level: leave Should Block on Load off, and start the reveal after its Completed pin fires.
- **Godot:** An autoload with a CanvasLayer above the HUD and a ColorRect using a canvas_item shader, process_mode set to Always so a pause does not stop it. ResourceLoader.load_threaded_request, then poll load_threaded_get_status and call load_threaded_get only when it reports THREAD_LOAD_LOADED, because an early call blocks.

## Traps

Lifting the cover after a fixed time, so a slow machine shows a half-built level. Advancing by the raw frame time, so the long frame after a load finishes the reveal in one step. A transition that stops when the game is paused. An iris drawn in screen coordinates from 0 to 1, which makes an oval. Letting enemies act while the player cannot see. Two transitions fighting when a second one is asked for. Dropping the press made just before control returned. Opening a battle with white flashes, which can trigger seizures: let the shape and the sound do the work.

## In VR

A wipe stuck to the screen has no sensible depth in a headset. Fade both eyes to a plain dark color, and keep head tracking and a stable picture running during the load.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [GTA V - Graphics Study - Part 2: LOD and Reflections](https://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study-part-2/) (Adrian Courrèges, 2015, Level of Detail). How the camera move at a character switch gives streaming the seconds it needs.
- [Shaders Case Study: Pokémon Battle Transitions, Part II](https://guilhermesimoes.github.io/blog/shaders-case-study-pokemon-battles-part-2) (Guilherme Simões, 2020). Why one shader and a set of gray pictures covers almost any wipe, with many mask shapes.
- [Former Retro Studios Developer Shared Metroid Prime Trivia](https://siliconera.com/?p=939578) (Siliconera, 2022). Zoid Kirsch on the doors of Metroid Prime and the loading they hide.
- [Crafting Destruction: The Evolution of the Dead Space User Interface](https://www.youtube.com/watch?v=pXGWJRV1Zoc) (Dino Ignacio (Visceral Games), 2013, Minutes 5 to 7). Loading screens and save points turned into doors, trams and other things that belong in the world.
- [AsyncOperation.allowSceneActivation](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/AsyncOperation-allowSceneActivation.html) (Unity Technologies, docs). How to hold a loaded scene until the screen is covered, and why the progress value stops short.
- [Background loading](https://docs.godotengine.org/en/stable/tutorials/io/background_loading.html) (Godot Engine, 2026). Loading on another thread while the transition keeps moving, and the call that can block.
- [Xbox Accessibility Guideline 118](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118) (Microsoft, docs, Luminance flash failure). What counts as a flash, before anyone designs a battle intro around one.
