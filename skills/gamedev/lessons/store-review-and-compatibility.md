# Store review and compatibility

Also called: certification, compatibility review, lotcheck, Xbox Requirements, Steam Deck Verified, pre-launch report, safe area, clean install.

Fail your own review before the store does. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/store-review-and-compatibility/

## Symptoms

- my game was rejected in store review
- what does Steam Deck Verified need
- the game works on my machine but not for players
- how do I check my game before submitting
- controller stops working after reconnecting

## Use it when

Read the rules of every store you target before you design menus, saves and input, then run the checks on each release candidate. Apple reviews every update, so for an app they come back each time. A web game on your own site has no review, but the same list still finds what players will hit. Some console documents sit behind a developer agreement, so take the current list from your platform's own pages.

## Not when

Do not state a rule you did not read, and do not promise that passing your checks means approval. Do not submit, publish or edit a store page yourself; the person does that. Do not add platform features the target store does not ask for.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Target stores: each has its own list, so the targets decide the work
- Controller support: menu navigation, prompts and reconnecting are cheap early and slow to retrofit
- Text and layout: font sizes and anchors decide handhelds and TVs
- Defaults: the first launch must run well with nothing changed
- Interruptions: suspend, focus, disconnect and network loss
- Packaging: redistributables and release settings decide whether it starts at all
- Store page: every feature and language listed must exist in the build

## Shipping bar

What a shipped version does that a first working version leaves out: The installed build survives the platform's own failure list: entering and leaving every menu quickly, random input on every screen, suspending in every menu and mode, and an install from the store rather than a side-loaded copy.

Signs of the first-try version, to look for in a render or a run:
- Only ever launched from the editor or the build folder
- Keyboard prompts shown while a pad is in use
- Input is dead after a controller reconnects
- The game keeps running while another app has focus

From [Top failing test cases](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/console-topfailingtestcases).

## Targets and checks

Install the packaged build on a clean machine or a new user account through the channel players use. With only a controller, reach every menu and finish the first level. Unplug it mid-play and plug it back: input works again without a restart. Change every setting, restart and confirm each held. At the smallest target resolution capture every screen and measure the smallest letter; on Steam Deck it must be at least 9 px tall at 1280x800.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Find out which stores and platforms the game targets and read their current public rules before writing a checklist; do not work from memory, and name any rules behind a developer agreement that you cannot read. Turn each rule that applies into a check with steps and a pass condition, split into what a script can assert and what a person must do on hardware. Build what is missing: full controller navigation, prompts that follow the device last used, taking over with a new controller after a disconnect, pause on focus loss or suspend, UI inside the safe area, a quit option on desktop, settings and saves that persist across restarts and updates, and a message when the network drops. Run the checks on a packaged release build installed the way a player gets it, and report each as pass, fail or not tested.

- **Unity:** Watch InputSystem.onDeviceChange for InputDeviceChange.Disconnected and Reconnected and switch prompts to the device last used. Lay out UI inside Screen.safeArea, pause from OnApplicationPause and OnApplicationFocus, and test a player build, not Play mode.
- **Unreal:** Wrap menus and HUD in a Safe Zone widget, handle controller loss through IPlatformInputDeviceMapper's OnInputDeviceConnectionChange and backgrounding through FCoreDelegates::ApplicationWillDeactivateDelegate, and test a build packaged with RunUAT BuildCookRun, not Play In Editor.
- **Godot:** Listen to Input.joy_connection_changed, pause on NOTIFICATION_APPLICATION_FOCUS_OUT and, on Android and iOS, NOTIFICATION_APPLICATION_PAUSED, place UI with DisplayServer.get_display_safe_area(), and test an exported release build.

## Traps

Testing only from the editor or the build folder, never from a clean install through the store. Reading the rules for the first time in release week. Showing keyboard prompts while a controller is in use. Listing a feature or a language on the store page that the build does not fully support. Shrinking menu text until it fits and never reading it on the smallest screen. Shipping a placeholder screen or an image that names a competing platform.

## In VR

Each VR store has its own technical rules; read the current ones for the store you target. Check the headset taken off and put back on, a lost controller, recentering and a seated player.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Review Process](https://partner.steamgames.com/doc/store/review_process) (Valve). What Steam reviewers do with a build and a store page, and the common reasons they send one back.
- [Steam Deck and Steam Machine Compatibility Review](https://partner.steamgames.com/doc/steamdeck/compat) (Valve). Testable rules for controller support, glyphs, text size and default frame rate.
- [Certification tested Xbox requirements for Xbox games](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/certification-requirements) (Microsoft, 2026). Public test steps with pass and fail examples; the archived copy, so check the current one.
- [Top failing test cases](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/console-topfailingtestcases) (Microsoft, 2026). Which certification checks fail most, on console and PC, and how to try for them yourself.
- [App Review](https://developer.apple.com/distribute/app-review/) (Apple, 2026). Review times and the problems that stop most submissions.
- [Use a pre-launch report to identify issues](https://support.google.com/googleplay/android-developer/answer/9842757?hl=en) (Google, 2026). Google Play's automatic run on test devices, and the game loop a game needs to get one.
- [Getting your game ready for Steam Deck and Steam Machine](https://partner.steamgames.com/doc/steamdeck/recommendations) (Valve, 2026). Advice past the pass mark: mixed input, graphics settings per device, offline play and aspect ratios.
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (Apple, 2026). The rules for iPhone, iPad, Mac and other Apple stores; section 2.1 covers completeness and crashes.
