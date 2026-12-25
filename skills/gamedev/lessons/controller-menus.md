# Menus with a controller

Also called: controller support, gamepad UI navigation, focus management, focus neighbors, UI stack, back button, button prompts, glyph swapping, input device detection, Steam Deck verified, menu navigation.

Always show where the player is, and take them back there. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/controller-menus/

## Symptoms

- gamepad cannot select anything in the menu
- focus disappears after closing a popup or buying an item
- pressing down jumps to an unexpected button
- button prompts flicker between keyboard and controller
- pressing back closes the entire menu or does nothing
- menu input also moves the character behind the menu

## Use it when

Every game that accepts a gamepad, including one that is mainly played with a mouse, since keyboard-only players and Steam Deck players use the same paths. A mouse-only strategy or point-and-click game can skip it, but should say so on its store page. A map or a freeform canvas may want a cursor instead of focus.

## Not when

Do not write a custom navigation system before trying the engine's. Do not emulate a mouse with the stick on a screen that is a simple list. Do not reuse gameplay actions for menu navigation. Skip wrapping on two-dimensional grids if jumping across the screen would disorient.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- layout: rows and columns make directions predictable
- explicit neighbors: fix the guesses the engine gets wrong
- wrap or stop at the ends: speed in long lists against a sense of position
- tabs on shoulder buttons: fewer presses between sections
- hold-to-repeat delay and rate: how long a long list takes
- cursor instead of focus: free layouts, slower and fussier targeting
- device-switch threshold: how easily the prompts flip
- number of layers: how far back is

## Targets and checks

Play every menu from boot to quit with only a gamepad, then only a keyboard. After each open, close, buy, delete and tab change, log the focused element and assert it is visible and enabled. Press back from the deepest screen and count one layer per press. Touch the mouse while holding the pad and check that prompts change once and do not flicker. Change the UI scale and resolution and repeat. Unplug the controller on each screen. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Treat every screen as a layer on a stack; only the top layer receives UI input, and gameplay actions are disabled while any menu layer that pauses or blocks is up. Each screen declares its first focus target and its back behavior. Save the focused element when a screen is covered and restore it on return; if it is gone or disabled, focus the nearest sibling. Never leave a controller user with nothing focused. Use the engine's navigation, then override neighbors wherever the automatic choice is wrong: wrap linear lists, keep focus inside modal dialogs, auto-scroll to the focused row, and repeat a held direction after a delay (tune by feel). Make the focus mark readable without relying on color alone. Keep UI actions separate from gameplay actions. Track the last-used device from button and key presses, stick movement past a dead zone and mouse movement past a small threshold, hold the choice briefly so it cannot flip every frame, and use it to swap button glyphs, show or hide the focus mark and show or hide the cursor without moving focus. Put hover-only information on focus too. Pause or notify when the controller disconnects.

- **Unity:** uGUI: EventSystem.current.SetSelectedGameObject for first and restored focus; each Selectable's Navigation (Automatic or Explicit, with the Visualize button to check links). UI Toolkit: focusable, tabIndex and Focus(). Input System: PlayerInput.onControlsChanged and currentControlScheme to swap glyphs.
- **Unreal:** Enable the CommonUI plugin: activatable widgets on layers, NativeGetDesiredFocusTarget for first focus, the back action via NativeOnHandleBackAction, and UCommonInputSubsystem (GetCurrentInputType, OnInputMethodChanged) for device changes, with controller data assets for glyphs.
- **Godot:** Control.grab_focus (deferred in _ready), focus_neighbor_* and focus_mode on each Control, ui_up, ui_down, ui_accept and ui_cancel for UI only, Viewport.gui_get_focus_owner and gui_focus_changed to save and restore focus, and the class of the incoming InputEvent to detect the device.

## Traps

No control focused when a screen opens. Focus left on a hidden or deleted item, such as a sold object. Back closing the whole menu from three levels deep. Information that only appears on mouse hover. Treating a tiny stick movement or a single pixel of mouse travel as a change of device. Telling players to press E while they hold a gamepad. A list that does not scroll to keep the focused row in view.

## In VR

A ray pointer usually replaces focus navigation in VR, but keep the stack and back rules. If thumbstick navigation is offered too, show which element it will act on, and do not let the ray and the stick fight over the highlight: the last one used wins.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Overview of Advanced Multiplatform User Interfaces With Common UI for Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-advanced-multiplatform-user-interfaces-with-common-ui-for-unreal-engine) (Epic Games, 2026). The clearest statement of the problems: layered menus, returning to the right element, and different button icons per platform.
- [Xbox Accessibility Guideline 112: UI navigation](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112) (Microsoft, 2026). Looping lists, consistent order and prompts, a way back from every submenu, and examples from shipped games.
- [Keyboard/Controller Navigation and Focus](https://docs.godotengine.org/en/stable/tutorials/ui/gui_navigation.html) (Godot Engine contributors, 2026). Focus neighbors, focus modes, giving the first control focus, and when the automatic guess goes wrong.
- [UCommonInputSubsystem](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Plugins/CommonInput/UCommonInputSubsystem) (Epic Games, 2026). Device detection in a shipped engine, including the lockout against input thrashing.
- [Class PlayerInput](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.11/api/UnityEngine.InputSystem.PlayerInput.html) (Unity, 2026). Control schemes and the event that fires when the player changes device.
- [Best Practices For Bringing Your Unity Game To Steam Deck](https://80.lv/articles/best-practices-for-bringing-your-unity-game-to-steam-deck) (Josh Steinhauer-Li, interviewed by David Jagneaux, 2026). An indie developer on connecting every element, auto-scrolling lists, replacing tooltips and detecting the last device.
- [Steam Deck and Steam Machine Compatibility Review](https://partner.steamgames.com/doc/steamdeck/compat) (Valve). What the Verified review checks about controller support, on-screen icons, text entry and launchers.
- [Tenacious Design and The Interface of 'Destiny'](https://www.gdcvault.com/play/1023460/Tenacious-Design-and-The-Interface) (David Candland (Bungie), 2016). The other road: a shipped console game that used a free cursor. The public page gives a summary.
