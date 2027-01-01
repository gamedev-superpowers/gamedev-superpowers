# More than color, more than sound

Also called: color blindness, color vision deficiency, redundant coding, colorblind mode, visual sound cue, damage indicator, color alone, deuteranopia, protanopia, CVD, accessibility.

Give every important message a second way in. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/more-than-one-cue/

## Symptoms

- colorblind players can't tell teams apart
- I didn't see the enemy warning
- players with sound off miss the cue
- a red and green puzzle is impossible for some players
- the colorblind mode doesn't help
- color-blind players cannot tell teams apart

## Use it when

Wherever missing the signal costs the player something: team and enemy markers, health states, damage direction, puzzle states, item rarity, cooldowns, stealth detection, threats off screen. Decoration needs nothing.

## Not when

Do not treat a full-screen filter as the fix. Do not add a second cue that only exists in an accessibility mode when it would help everyone.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- second visual channel: shape, icon, pattern or label
- lightness difference: whether two hues still differ without hue
- size at play distance: whether the second cue can be seen
- position and motion: recognizing a signal without looking straight at it
- on-screen indicator for sounds: type and direction without hearing
- rumble: a channel that needs neither eyes nor ears
- player-chosen colors: fitting one person's vision
- correction filter: shifts the whole image, adds no new channel

## Shipping bar

What a shipped version does that a first working version leaves out: Awareness and damage indicators that point at the source, vibration cues in combat, distinct audio cues for traversal and combat with a glossary, colorblind palettes for the HUD, adjustable HUD colors and a high contrast view that colors allies, enemies and items.

Signs of the first-try version, to look for in a render or a run:
- A global filter is the only color support
- With the sound off there is no way to know where an attack came from
- Markers that differ by hue only

From [The Last of Us Part II: Accessibility features detailed](https://blog.playstation.com/2020/06/09/the-last-of-us-part-ii-accessibility-features-detailed).

## Targets and checks

Render each screen through a color vision simulation, such as the matrices of Machado and others at severity 1.0 for the three types, and in grayscale: every pair of states must stay distinct. Then play with audio muted and write down every event you learned about too late or not at all. Repeat with rumble off, and report every message that disappears in any of the runs.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List every signal the game relies on (teams, states, rarity, warnings, cooldowns, objectives) with the channels that carry it now. Give each one a channel besides color (shape, icon, pattern, label, position or motion) and besides sound (an on-screen indicator with type and direction). Use rumble as an extra, never as the only one. Where color stays the main cue, let players choose the colors or ship presets. Keep 3:1 contrast for icons and control states against what is next to them. Separate paired colors by brightness as well as hue.

- **Unity:** Change the sprite or material pattern together with the color from one data asset per state, so the two cannot drift apart. For rumble call SetMotorSpeeds on Gamepad.current and allow for no gamepad.
- **Unreal:** The Set Color Vision Deficiency Type node takes a type and a severity and can simulate or correct: use it to review your screens. Add rumble with a Force Feedback effect next to the sound.
- **Godot:** Keep icon and color in one Resource per state so they change together. Use Input.start_joy_vibration for rumble, and Camera3D.unproject_position with is_position_in_frustum to place an arrow toward a source off screen.

## Traps

A second cue so small or so alike that it disappears at play distance. Two hues of the same lightness, which merge for more people than a light and a dark one. A grayed-out button with nothing else to say it is off. Stereo sound as the only hint of where a threat is. Judging from a color blindness simulator and never asking a colorblind player. Swapping red and green for red and orange and calling it done. A color-blind mode hidden in a menu, while the default is unreadable.

## In VR

Pair spatial audio with a visible marker kept well inside the view and, where the source has a side, a pulse in that hand's controller.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [XBOX Accessibility Guideline 103](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-103-additional-cues) (Microsoft). The rule of a second channel for color, sight and sound, shown on shipped games.
- [Understanding Success Criterion 1.4.1: Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) (W3C). When a difference in lightness is enough and when color needs a real partner.
- [Understanding Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) (W3C). The contrast icons, control states and other graphics need to be seen at all.
- [Color Universal Design](https://jfly.uni-koeln.de/color/) (Masataka Okabe and Kei Ito). How colors look with each deficiency, a palette that survives them and why shapes and patterns should carry the same message.
- [A Physiologically-based Model for Simulation of Color Vision Deficiency](https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html) (Gustavo Machado, Manuel Oliveira and Leandro Fernandes, 2009). Ready-made matrices by type and severity, to test screenshots in a script.
- [Color Blindness](https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/color-blindness) (National Eye Institute). What the deficiencies are and how common they are.
- [The Last of Us Part II: Accessibility features detailed](https://blog.playstation.com/2020/06/09/the-last-of-us-part-ii-accessibility-features-detailed) (Naughty Dog, 2020). Indicators, vibration and audio cues and color options working together in one game.
- [Game Accessibility: Practical Visual Fixes from EA's 'Madden NFL' Franchise](https://www.gdcvault.com/play/1024114/Game-Accessibility-Practical-Visual-Fixes) (Karen Stevens, 2017). Color blindness support added to a yearly franchise without changing game assets. The public page has only the summary.
- [Set Color Vision Deficiency Type](https://dev.epicgames.com/documentation/en-us/unreal-engine/BlueprintAPI/Widget/Accessibility/SetColorVisionDeficiencyType) (Epic Games). The engine node for simulating and correcting color vision deficiencies.
- [Ensure no essential information is conveyed by a fixed colour alone](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/) (Game Accessibility Guidelines). How common red and green confusion is, why free color choice beats presets, and why whole-screen filters are a blunt tool.
- [Ensure no essential information is conveyed by sounds alone](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-sounds-alone/) (Game Accessibility Guidelines). The same rule for sound, with the mute test.
- [ColorBrewer](https://colorbrewer2.org/) (Cynthia Brewer and Mark Harrower). Map palettes with a color-blind safe filter.
- [Fundamentals of Data Visualization](https://clauswilke.com/dataviz/) (Claus O. Wilke, 2019). A practical chapter on color pitfalls in charts.
