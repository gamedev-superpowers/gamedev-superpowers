# Scaling interfaces

Also called: UI scaling, HUD scale, resolution independent UI, anchors and pivots, canvas scaler, DPI scaling, TV safe zone, title safe area, notch, integer scaling.

One layout for many screens, and text that is still readable on the smallest one. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/scaling-interfaces/

## Symptoms

- UI is tiny on my phone
- the HUD is cut off on the TV
- buttons move off screen on ultrawide
- health bar is hidden behind the notch
- pixel art UI looks uneven
- text is too small on Steam Deck
- interface is huge at 4K
- menu overlaps when UI scale is raised

## Use it when

From the first HUD, in any game that runs in a resizable window, on more than one device or on a television. Do it before the art is final, because a panel painted for one shape is expensive to stretch. A game locked to one device, such as a single handheld, can lay out for that screen and add only a size setting.

## Not when

Do not stretch one desktop layout onto a phone when it needs different grouping or fewer things per screen: make a second layout from the same data. Do not use physical-size scaling where the device reports its density wrongly and you have no fallback.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- reference resolution: what one interface unit means
- scale rule: which screen side decides the size
- anchors: where extra space goes
- safe area: what gets cut off
- viewing distance and screen size: whether a correct layout can be read
- size setting: who can read it
- containers that wrap or scroll: whether text can grow
- font and weight: how small text can be and stay clear
- number of things on screen: the fix when nothing fits
- integer scale: even pixels against unused border
- separate layout per device class: fit against upkeep

## Shipping bar

What a shipped version does that a first working version leaves out: Hearthstone's phone version rearranges the board and the collection for the small screen and keeps the same game and progress as the other platforms.

Signs of the first-try version, to look for in a render or a run:
- One desktop layout shrunk onto a phone
- Elements drift when the window shape changes
- A larger size setting cuts off buttons

From [How Hearthstone's tech team tackles an online game for PC and mobile](https://gamesbeat.com/how-hearthstones-tech-team-tackled-making-an-online-game-that-runs-on-pc-and-mobile/).

## Targets and checks

Capture every screen at 16:9, 16:10, 21:9 and a tall phone shape, at the lowest and highest size setting. Nothing essential is cut, covered or overlapping. On a 1280 by 800 capture, measure the smallest letter: 9 px high at least, 12 as the target. Turn on the engine's safe zone preview. Hold a real phone and read it at arm's length. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the interface in reference units (start at 1920 by 1080) with one scale factor for both axes, the smaller of width and height ratios, times a device factor (1 on PC and TV, start at 1.5 to 2 on phones) and a player setting from 1.0 to 2.0. Anchor every element to a corner or edge of its parent and let containers grow. Put text and controls inside the platform's safe area (on a TV without one, inset 5%) and let backgrounds fill the screen. Check body text by line height: at least 26 px at 1080p for console and 18 for PC. On phones the Xbox guideline scales with density (18 px per 100 DPI) as a target; judge on a real device. For pixel art, scale by a whole number and fill the rest with bars or more world. Recompute on window resize and rotation.

- **Unity:** uGUI: a Canvas Scaler in Scale With Screen Size mode with a reference resolution and a screen match mode (Expand keeps the canvas from getting smaller than the reference), RectTransform anchors, and Screen.safeArea applied to a panel. It is in screen pixels from the bottom left. UI Toolkit counts from the top left in panel units, so flip y and convert with RuntimePanelUtils.ScreenToPanel.
- **Unreal:** UMG: DPI Scaling in Project Settings with a DPI curve (Shortest Side is the common rule), canvas anchors, and a Safe Zone widget around menus and HUD text. Preview devices and their safe zones with Screen Size in the UMG Designer.
- **Godot:** Stretch mode canvas_items with aspect expand, anchors and containers on Control nodes, content_scale_factor for the player's setting, and integer stretch scale with viewport mode for pixel art.

## Traps

Positions typed in screen pixels. Every element anchored to the center. Scaling width and height separately, so circles turn into ovals. A safe area applied to the background, which leaves a black frame. Text sized by resolution alone and unreadable on a phone. Pixel art at 2.5 times. Fixed boxes around text that can grow. A size setting that pushes buttons off the screen. Testing only in the editor window.

## In VR

Screen anchors and safe areas do not apply to panels in the world. Size them by the angle they cover and place them at a comfortable distance.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Multiple resolutions](https://docs.godotengine.org/en/stable/tutorials/rendering/multiple_resolutions.html) (Godot Engine). The clearest walk through stretch modes, aspect ratios and whole-number scaling, with a recipe per kind of game.
- [XBOX Accessibility Guideline 101](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101) (Microsoft). Minimum text sizes for console, PC and phones, and how far text should be able to grow.
- [Steam Deck and Steam Machine Compatibility Review](https://partner.steamgames.com/doc/steamdeck/compat) (Valve). The smallest letter Valve accepts on the handheld.
- [How Hearthstone's tech team tackles an online game for PC and mobile](https://gamesbeat.com/how-hearthstones-tech-team-tackled-making-an-online-game-that-runs-on-pc-and-mobile/) (GamesBeat, with Jason Chayes). Why a studio gave phones their own interface instead of shrinking the big one.
- [Inside Spirit of the Island's cross-platform mobile port](https://unity.com/blog/inside-spirit-of-the-island-cross-platform-mobile-port) (Unity, with Axel Garcia and Ilya Grabelnikov). What a PC game had to change to fit a phone.
- [Designing for Xbox and TV](https://learn.microsoft.com/en-us/windows/apps/design/devices/designing-for-tv) (Microsoft). Where the edges of a television stop being trustworthy, and what may go there.
- [Canvas Scaler](https://docs.unity3d.com/Packages/com.unity.ugui@2.0/manual/script-CanvasScaler.html) (Unity Technologies). What each scaling mode does when the screen's shape differs from the layout's.
- [DPI Scaling in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/dpi-scaling-in-unreal-engine) (Epic Games). How UMG picks a scale from the size of the window.
- [Screen.safeArea](https://docs.unity3d.com/ScriptReference/Screen-safeArea.html) (Unity Technologies, 2026). Notches, cutouts and televisions, and the coordinate trap.

Shipped games:

- **Hearthstone**: Pick one physical object as the frame for the whole interface, here a wooden box on a tavern table, and make menus, cards and boards move like parts of it. [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8)
