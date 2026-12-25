# Phone heat and battery

Also called: thermal throttling, phone overheating, battery drain, sustained performance, ADPF, thermal headroom, thermal state, Adaptive Performance, frame rate cap, 30 or 60 fps, slows down after a few minutes.

A phone has no fan, so what you can do for one minute is not what you can do for twenty. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/mobile-heat-and-battery/

## Symptoms

- the game runs well at first and slows down after several minutes
- frame rate swings up and down on a hot phone
- players say the phone gets very hot
- the battery drains fast, even in menus
- performance tests pass but long sessions stutter

## Use it when

Any 3D phone game, any game with long sessions, and any game where players complain about heat or battery. A quiet puzzle game may only need a low frame cap. Adaptive quality is worth building once you have measured that the game throttles; without that, a lower fixed target is simpler.

## Not when

Do not judge heat from the editor, a simulator, a phone on a charger or a short run. Do not let quality oscillate: require a long cool period before raising it. Do not lower a setting that hides gameplay, such as view distance that removes enemies or landmarks. Do not quote battery hours from one device as a promise.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- target frame rate: work per second, the largest single switch
- render resolution: GPU load, often the biggest heat source
- menu, pause and idle rendering rate: free savings
- shadows, effects and draw distance: each to be measured, not assumed
- CPU work per frame and thread wakeups: heat that resolution does not touch
- frame pacing: steady presentation, so no power is spent on frames shown unevenly
- adaptation step size and hysteresis: invisible changes against oscillation
- player options: 30 or 60, quality, and adaptation off

## Shipping bar

What a shipped version does that a first working version leaves out: The game reads the thermal signal, lowers small settings of its own before the system throttles, has a frame rate floor, and lets the player switch the behavior off.

Signs of the first-try version, to look for in a render or a run:
- Frame time logs that stop after a couple of minutes
- A frame rate that falls and recovers in a cycle
- Menus that draw at full rate and warm the phone

Measured cost: In NCSoft's Lineage W test on a Pixel 6, 60 fps fell to 32 by the fourth minute without adaptation; with its own quality settings under the ADPF plugin it held 60.

From [NCSoft Lineage W improves sustained performance and prevents thermal throttling by using ADPF](https://developer.android.com/stories/games/lineagew-adpf).

## Targets and checks

Repeat the same long route on the same phone from a cool start, at the same brightness and room temperature, before and after. Plot frame time and thermal reading over the whole run and compare the minute the first drop appears, the lowest sustained rate and the share of time at target. Record battery percentage used over the run. Watch the picture while the adapter steps, and test with it switched off. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Measure sustained performance before changing anything: a release build on a physical mid-range phone, unplugged, for at least 20 to 30 minutes of the heaviest play, logging frame time and the platform's thermal reading every second. If it throttles, first remove waste (uncapped frame rate, full-rate menus and pause, background work), then choose a target the device can hold, often a player option of 30 or 60. Only then add adaptation: read Android thermal headroom or status, or the iOS thermal state, step down small separate settings with hysteresis, starting with the one your own measurements show matters most (often render resolution), keep a floor such as 30 fps, and step up slowly. Drive the game's own quality settings, not an engine's generic preset, and give players a way to turn adaptation off. Report which figures came from a device and which from the editor.

- **Unity:** Application.targetFrameRate (30 by default on Android and iOS when vSyncCount is 0 and it is -1), OnDemandRendering.renderFrameInterval for menus, Adaptive Performance package with its Android provider and scalers, PlayerSettings.adjustIOSFPSUsingThermalState.
- **Unreal:** t.MaxFPS or the frame rate limit; Device Profiles for tiers; the Android ADPF plugin with scalability settings, replaced by your own settings where the defaults do not fit the content.
- **Godot:** Engine.max_fps to cap, OS.low_processor_usage_mode for static screens, Viewport.scaling_3d_scale for render resolution. Godot has no built-in thermal reading, so use a plugin or native code for one.

## Traps

Testing for two minutes, plugged in, on the newest phone. Leaving menus and loading screens rendering as fast as the game. Uncapping the frame rate to look good on a 120 Hz screen. Dropping a whole quality preset at once, so the picture jumps. Scaling up again the moment it cools, which makes the oscillation yourself. Trusting an engine's generic scaling, which can cut view distance until buildings vanish.

## In VR

Standalone headsets heat the same way and a missed frame is felt at once: pick a sustainable refresh rate and fixed quality with headroom, and use the headset vendor's performance tools.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Thermal API](https://developer.android.com/games/optimize/adpf/thermal) (Android Developers). What throttling is, how to read thermal headroom and why the load must drop below what the device can sustain.
- [NCSoft Lineage W improves sustained performance and prevents thermal throttling by using ADPF](https://developer.android.com/stories/games/lineagew-adpf) (Android Developers, with NCSoft). A measured 30-minute test: the drop without adaptation, what engine defaults did and what the game's own settings did.
- [Netmarble Games: Optimizing Performance with ADPF](https://developer.android.com/stories/games/netmarble-got-adpf) (Android Developers, with Netmarble). Which setting mattered most for heat in one shipped RPG, and the frame rate floor they chose.
- [Kakao Games increased FPS stability to 96% through Android Adaptability](https://developer.android.com/stories/games/kakaogames-adaptability) (Android Developers, with Kakao Games). The throttle-recover-throttle cycle, and a six-step sequence that delayed it.
- [Best practices for ADPF](https://developer.android.com/games/optimize/adpf/best-practices-adpf) (Android Developers). Small separate steps, a player off switch, long test sessions and a case where generic scaling hid buildings.
- [Respond to Thermal State Changes](https://developer.apple.com/library/mac/documentation/Performance/Conceptual/power_efficiency_guidelines_osx/RespondToThermalStateChanges.html) (Apple (archived guide)). Apple's four thermal states and what an app should cut in each. Written for OS X; the state names match on iOS.
- [Application.targetFrameRate](https://docs.unity3d.com/ScriptReference/Application-targetFrameRate.html) (Unity Scripting API). How caps behave on phones, including the 30 fps default.
- [Frame Pacing library](https://developer.android.com/games/sdk/frame-pacing) (Android Developers). Even frame delivery on Android, which also saves battery.
