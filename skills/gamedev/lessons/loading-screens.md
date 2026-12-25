# Loading screens

Also called: loading bar, progress indicator, level streaming, hidden loading screen, loading tunnel, elevator loading screen, loading tips, press any button to continue, boot screen.

Show that the game is alive, hide what you can, and hand control back when the player is ready. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/loading-screens/

## Symptoms

- loading bar stuck at 90 percent
- progress bar jumps back to zero
- game looks frozen while loading
- loading screen flashes for a split second
- the tips disappear before I can read them
- no sound until I click in the browser
- how do I hide the loading screen
- players quit during the first load

## Use it when

Wherever the game cannot have the next thing ready in time: the first start, a level change, fast travel, a retry after death. Try to remove the wait first, by loading less or loading earlier. A retry that takes under a second needs a fade and nothing else. Do not build a tunnel or an elevator into a level until you have measured the load on your slowest target.

## Not when

Do not add a loading screen, minimum time or tip to a load under a second. Do not hide a long load in a corridor the player has to walk again and again when streaming earlier or loading less would remove it. Do not fake a percentage you cannot measure: show a looping animation and a stage name instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- load size: the only thing that shortens every wait
- when the load starts: earlier hides more of it
- main thread stalls: whether anything can move at all
- stage weights: whether the bar tracks the time that is left
- order of stages: a slow last stage reads as a hang
- minimum display time: flicker against wasted seconds
- button to continue: time to read against one more press
- what covers the wait: screen, corridor, lift or cutscene
- skip: whether a ready level is held back by a sequence
- storage speed of the target: the same build waits differently
- first download size on the web: how many stay to play

## Shipping bar

What a shipped version does that a first working version leaves out: Mass Effect Legendary Edition lets the player skip the rest of the elevator talk as soon as the level behind it has loaded.

Signs of the first-try version, to look for in a render or a run:
- The bar stops just short of full
- A still picture with no sign of life
- The player waits for an animation after the data is ready

From [Mass Effect Legendary Edition Changes Iconic Elevator Sequences](https://gameinformer.com/2021/02/03/mass-effect-legendary-edition-changes-iconic-elevator-sequences).

## Targets and checks

Time each load on the slowest target and on a fast one. Record the screen and check that something moves in every second, that the bar never goes back and that it does not rest near the end. Read each tip aloud before the screen can close. For Xbox, stay under two minutes without a sign of progress and three minutes with one. Test a load that fails: there is a message and a way out. In a browser, open a fresh tab and check the picture appears before any click and sound starts after one. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Load the next level in the background and keep the game drawing. Change screens through one function: fade out, start the load, and if it ends within 1 s fade straight in. Otherwise show a screen with a moving element and one bar across all stages, weighting each stage by its measured time, never moving backwards and reaching full only when control returns. Keep it up at least 1.5 s so it cannot flash. If it shows a tip or story of more than one line, wait for a button when the load ends; otherwise continue by itself. On the web, draw the first picture before loading sound and start audio on the first click or key. Start the load early behind a door, lift or corridor only where a measurement shows it is needed, and let the player move on as soon as the data is in.

- **Unity:** SceneManager.LoadSceneAsync returns an AsyncOperation. With allowSceneActivation false, progress stops at 0.9 and isDone stays false until you set it true, so divide by 0.9 for the bar, and note that other queued operations wait behind it. AudioClip's Load In Background keeps a large clip from stalling the main thread.
- **Unreal:** Fill an FLoadingScreenAttributes and pass it to IGameMoviePlayer::SetupLoadingScreen (MoviePlayer module). It takes a Slate widget or movies, with MinimumLoadingScreenDisplayTime, bAutoCompleteWhenLoadingCompletes, bWaitForManualStop and bMoviesAreSkippable.
- **Godot:** ResourceLoader.load_threaded_request, then poll load_threaded_get_status with a progress array and call load_threaded_get when it reports loaded; calling get early blocks. In web exports, ask for a click or key before expecting sound.

## Traps

A bar that sits at 99 percent. A bar that restarts for each stage. An animation that freezes because the main thread is busy. A spinner that flashes for a tenth of a second. A tip that disappears before it can be read. The same three tips on every death. Waiting for a button when there is nothing to read. Unskippable logos on every start. An elevator ride that lasts longer than the load it hides. Music that the browser silently blocks because it started before any click.

## In VR

Never let the picture freeze or stick to the head: use the engine's or platform's loading layer so head tracking keeps updating, over a calm static room. Do not move the camera to stage a tunnel or a lift.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The secret art of the video game loading screen, and why they won't be going away anytime soon](https://www.gamesradar.com/the-secret-art-of-the-video-game-loading-screen-and-why-they-wont-be-going-away-anytime-soon) (GamesRadar+). Developers of Jak and Daxter, American Wasteland and Spec Ops explain what they did with the wait.
- [Progress Indicators Make a Slow System Less Insufferable](https://www.nngroup.com/articles/progress-indicators/) (Nielsen Norman Group). Which kind of indicator suits which length of wait.
- [XR-001 Title Integrity](https://learn.microsoft.com/en-us/gaming/gdk/_content/gc/policies/xr/xr001) (Microsoft). The hard limits a console game is failed on.
- [Mass Effect Legendary Edition Changes Iconic Elevator Sequences](https://gameinformer.com/2021/02/03/mass-effect-legendary-edition-changes-iconic-elevator-sequences) (Game Informer, with Kevin Meek and Mac Walters, 2021). How a studio went back to its most famous hidden load.
- [Outriders developers explain why a tiny cutscene plays every time you open a door](https://www.pcgamer.com/uk/outriders-developers-explain-why-a-tiny-cutscene-plays-every-time-you-open-a-door) (PC Gamer). The cost of covering a load with a clip the player sits through every time.
- [Fixing Your Game's Perceived Slowness with Elevators](https://gamedeveloper.com/design/fixing-your-game-s-perceived-slowness-with-elevators) (Kongregate developer blog). A catalog of things to do with a wait you cannot shorten.
- [Autoplay policy in Chrome](https://developer.chrome.com/blog/autoplay) (Chrome for Developers). Why a web game is silent until the first click.
- [AsyncOperation.allowSceneActivation](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/AsyncOperation-allowSceneActivation.html) (Unity Technologies, docs). Explains the bar that stops at 0.9.
