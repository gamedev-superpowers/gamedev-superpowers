# Handheld PCs

Also called: Steam Deck, Deck Verified, handheld PC, ROG Ally, SteamOS, Proton, controller glyphs, on-screen keyboard, suspend and resume, 1280x800, small text on handheld.

Your desktop game, held in two hands, on a battery. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/handheld-pcs/

## Symptoms

- text is too small to read on Steam Deck
- keyboard or mouse prompts show while playing with the controller
- a text field cannot be filled in without a keyboard
- the battery drains very fast in a light game
- the game loses connection or breaks after sleep and wake
- the game got Playable instead of Verified

## Use it when

From the start of any PC game with a controller-friendly genre, and before a release if your interface was designed for a monitor at arm's length. A game that needs a mouse and dense windows can still be Playable with a good default layout; decide whether the badge is worth redesigning for.

## Not when

Do not promise a Verified badge; Valve decides it. Do not hard-code a separate Deck build or lock settings by device name. Do not rely on touch for anything required, since other handhelds and docked play may not have it. Do not spend weeks here for a mouse-driven strategy game without asking whether a Playable rating is acceptable.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- text size and UI scale: the usual reason a finished game falls short
- full controller path with text entry: whether it can be played at all
- default graphics preset: the first impression and the badge
- frame rate cap: battery life and heat against smoothness
- render resolution and upscaling: GPU time on a fixed small screen
- cloud saves without device settings: moving between desk and handheld
- suspend and network recovery: players stop by pressing the power button
- launchers, anti-cheat and video codecs: things that can stop it running under Proton

## Shipping bar

What a shipped version does that a first working version leaves out: Everything is reachable with the built-in controls by default, prompts match them, text is readable at arm's length with a size setting, the default preset holds a playable rate, and single-player content works offline.

Signs of the first-try version, to look for in a render or a run:
- Menu text that was only checked on a monitor
- Keyboard icons in a tutorial while a stick is moving the character
- A launcher that needs a mouse or the touchscreen

Measured cost: Valve's pass marks on Deck are 30 fps at 800p with default settings and no character shorter than 9 pixels at 1280x800, with 12 recommended.

From [Steam Deck and Steam Machine Compatibility Review](https://partner.steamgames.com/doc/steamdeck/compat).

## Targets and checks

At 1280x800 with keyboard and mouse unplugged, walk every screen and take screenshots; measure the smallest character in pixels. Trace one new-user run from install through first save with no network. On hardware, record frame time and the system's power readout in the worst scene at default settings, then suspend for several minutes and resume during play, a load and an online session. Report anything only tested in a window as untested on the device. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before changing code, establish which handhelds matter and read their current review rules, because they change. Make the whole game playable with a gamepad with no setting changed, including launcher, menus and text entry through the platform's on-screen keyboard. Choose prompt glyphs from the device last used, not from hardware detection alone, since a handheld can be docked with another pad. Read text size as rendered glyph pixels at 1280x800, keep every character at 9 px or more and aim for 12, and offer a text scale that reflows. Ship a default preset that holds at least 30 fps at 800p in the heaviest scene, add a frame rate cap option, and leave all graphics options available. Keep graphics and resolution settings per device and out of cloud-synced saves; sync progress. Save on suspend-safe boundaries and assume the network has dropped on wake. Say which checks need the physical device.

- **Unity:** Input System control schemes report the device last used, for swapping glyphs. Canvas Scaler with Scale With Screen Size, plus your own text scale. Application.targetFrameRate with vSyncCount 0 for a cap.
- **Unreal:** Common UI follows the current input type for prompts. Scale text with a DPI curve and a user setting; t.MaxFPS or the frame rate limit in Game User Settings caps frames.
- **Godot:** Handle InputEventJoypadButton and InputEventKey to know the last device. Set stretch mode and content_scale_factor for UI scale, and Engine.max_fps for a cap.

## Traps

Treating a launch on the device as support. Shrinking the whole interface with the resolution instead of scaling text on its own. Showing keyboard prompts when a controller was the last thing touched. Syncing resolution and graphics settings through cloud saves, so the handheld inherits the desktop's. Locking options because the game detected a Deck, which stops players tuning and fails when it is docked to a TV. Assuming the network is still there after sleep.

## In VR

Does not apply: a handheld PC review does not cover headsets, and Valve's Deck report treats VR titles as a poor fit.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Steam Deck and Steam Machine Compatibility Review](https://partner.steamgames.com/doc/steamdeck/compat) (Valve). The checklist itself, with the input, text, performance and launcher rules.
- [Getting your game ready for Steam Deck and Steam Machine](https://partner.steamgames.com/doc/steamdeck/recommendations) (Valve, 2026). What Valve asks beyond the badge: mixed input, per-device graphics settings, cloud saves, offline play.
- [Steam Deck FAQ](https://partner.steamgames.com/doc/steamdeck/faq) (Valve). On frame limits for battery life, and what suspend does to the network.
- [Steam Deck tech specs](https://steamdeck.com/en/tech/deck) (Valve, 2022). Screen, controls and battery of the reference handheld.
- [Planning for Steam Deck Verification](https://blendogames.com/news/post/2026-02-19-steamdeckverification/) (Brendon Chung (Blendo Games), 2026). A developer on the decisions that are hard to retrofit: text size, button glyphs and full gamepad support.
- [Star Vortex's Newest Patch Increases UI Scale and Is Now Steam Deck Verified](https://steamdeckhq.com/news/star-vortex-steam-deck-verified/) (SteamDeckHQ, 2025). A shipped game's text fix, and the interface rework it forced.
- [Introducing Handheld Compatibility](https://developer.microsoft.com/en-us/games/articles/2025/08/introducing-handheld-compatibility/) (Xbox, 2025). What Microsoft looks at on Windows handhelds.
- [Simplifying XBOX Requirements: 24 Requirements, One Reference for Console and PC](https://developer.microsoft.com/en-us/games/articles/2026/12/simplifying-xbox-requirements/) (Xbox, 2026). States that the handheld check is optional and apart from certification.
