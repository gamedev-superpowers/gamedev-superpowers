# Settings menus

Also called: options menu, graphics settings, revert timer, resolution confirmation, quality presets, first launch setup, accessibility settings, safe mode.

Make the common things easy to find, and never let a setting lock the player out. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/settings-menus/

## Symptoms

- black screen after changing the resolution
- game opens off screen after I unplugged a monitor
- my settings reset every time I start the game
- players cannot find the subtitle option
- the intro plays before you can turn subtitles on
- volume slider does nothing until I press apply
- which graphics options should my game have
- preset still says High after I changed shadows

## Use it when

Any game that other people will run on screens and hardware you have never seen, PC above all. On consoles and phones, hide what the system already decides, such as resolution, and keep sound, controls, language, subtitles and accessibility. A game jam entry can live with a volume slider and a way out.

## Not when

Do not add a row because the engine has a variable for it. Do not ask for confirmation on harmless changes. Do not turn the first launch into a long form: a few questions, then the game.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- defaults: what most players end up playing with
- live or confirmed: whether a change can be judged while adjusting, or can strand the player
- revert countdown: long enough to read the box, short enough to wait out blind
- first launch screen: whether the opening can be read and heard
- grouping and order: how fast the common things are found
- presets: how many players never need the detail rows
- platform filtering: rows that do nothing on a console or a phone
- system preferences read at start: choices the player has already made once
- storage: whether choices survive a restart and an update
- launch argument or safe key: the way back when the saved mode is bad
- a line of help per option: whether the player can guess what it costs

## Shipping bar

What a shipped version does that a first working version leaves out: The Last of Us Part II offers presets for vision, hearing and motor needs that set options across several menus, and every one of those options can still be changed afterwards.

Signs of the first-try version, to look for in a render or a run:
- Every change waits for an Apply button
- Settings exist only in the main menu
- A new resolution is saved the moment it is picked

From [The Last of Us Part II: Accessibility features detailed](https://blog.playstation.com/2020/06/09/the-last-of-us-part-ii-accessibility-features-detailed).

## Targets and checks

Pick a mode and do not answer: the old picture returns by itself. Kill the process during the countdown and restart: the old mode loads. Unplug the monitor the game was on, then start it. Change every option, restart and compare. On a fresh profile, check that the first spoken line can already have subtitles. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Describe settings as data: key, type, default, range, whether a change applies live or needs confirmation, and which platforms show it. Apply volume, brightness, sensitivity, text size and subtitles on every change. For resolution, window mode and monitor, apply, then show Keep and Revert with Revert focused, and revert after 15 s of real time or on Back. Store a video mode only after Keep, fall back to the primary monitor at start when the saved one is gone, and accept a launch argument that forces a small window. Reach the same screen from the title menu and the pause menu. On first launch, before any cinematic, ask for language, subtitles and volume, prefilled from the system where the platform tells. Give graphics one overall preset plus single rows, and show Custom when they differ.

- **Unity:** Screen.SetResolution with a FullScreenMode takes effect at the end of the frame. Screen.resolutions lists the full-screen sizes of the monitor the window is on; exclusive full screen should use only those. Screen.MoveMainWindowTo changes the monitor and can take several frames. QualitySettings.SetQualityLevel switches presets and can be slow when anti-aliasing differs. Desktop builds accept -screen-fullscreen 0 with -screen-width and -screen-height as a way back.
- **Unreal:** UGameUserSettings: SetScreenResolution and ApplyResolutionSettings to try a mode, then ConfirmVideoMode and SaveSettings, or RevertVideoMode and apply again. ApplySettings also saves to disk, so do not use it for the trial. SetOverallScalabilityLevel drives presets and GetOverallScalabilityLevel returns -1 for custom.
- **Godot:** DisplayServer.window_set_mode and window_set_size change the window, and full screen sets the borderless flag, so clear it when going back to a window; content_scale_factor on the root Window sets interface size. Store choices with ConfigFile in user://. The command line accepts --windowed and --resolution WxH.

## Traps

A resolution change with no timed way back. Saving the new mode before the player has kept it, so a restart loads the broken one. Keep as the default button, so one blind press locks it in. Volume that only changes after Apply. Back throwing changes away without a word. Subtitles reachable only after the first cutscene. Settings forgotten between sessions. Reset to defaults wiping key bindings without asking. Rows that do nothing on this platform.

## In VR

Put settings on a panel in the world and let comfort options such as turning style and vignette be changed with the headset on. There is no resolution list to offer: expose render scale.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Last of Us Part II: Accessibility features detailed](https://blog.playstation.com/2020/06/09/the-last-of-us-part-ii-accessibility-features-detailed) (Naughty Dog, 2020). The full option list of a shipped game, with its presets, to copy the structure from.
- [Subtitles Are Changing, Don't Be Left Behind](https://www.youtube.com/watch?v=fVFgSkZtCio) (Ian Hamilton, 2019, Minutes 10 to 11). Why subtitle settings must be reachable before the first line of the opening.
- [Accessibility at Ubisoft: Making Games For Everyone](https://news.ubisoft.com/en-us/article/349923/Accessibility-at-Ubisoft-Making-Games-For-Everyone) (Ubisoft, with David Tisserand, 2019). A publisher's own numbers on who turns subtitles on.
- [Nearly All Assassin's Creed Odyssey Players Use Subtitles](https://www.newsledge.com/?p=10001751) (News Ledge). Figures Ubisoft shared for games where subtitles start on or off.
- [Naughty Dog Blazes the Trail for Accessible Storytelling](https://sonyinteractive.com/en/news/blog/naughty-dog-blazes-the-trail-for-accessible-storytelling/) (Sony Interactive Entertainment). Which options players of The Last of Us Part II used most.
- [Xbox Accessibility Guideline 112: UI navigation](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112) (Microsoft, 2026). Ways to make sure a player can reach the settings from the very first launch.
- [UGameUserSettings](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/UGameUserSettings) (Epic Games). An engine's own calls for confirming, reverting, presets and hardware benchmarks.
- [Screen.SetResolution](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Screen.SetResolution.html) (Unity Technologies, 2026). What happens when the mode you ask for does not exist, and when the change lands.
- [How to restore display settings in Windows 11](https://www.technobezz.com/how-to-restore-display-settings-in-windows-11) (Technobezz). The keep or revert countdown that PC players already know.
- [Create better game settings options (handy checklist)](https://gamedeveloper.com/design/create-better-game-settings-options-handy-checklist-) (Dragon Slumber). A list to walk through at the start of production and again before release.
