# UI in VR

Also called: VR UI, world-space UI, angular size, pixels per degree, PPD, head-locked, body-locked, diegetic UI.

Size by angle, place at arm's length or beyond, never glue it to the face. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/vr-ui/

## Symptoms

- VR text is blurry or hard to read
- menu follows the head uncomfortably
- players struggle to press UI buttons
- eyestrain in menus

## Use it when

For every menu, HUD element, label and tooltip in VR and MR. Re-check whenever you port to a headset with a different resolution or field of view, since pixels per degree change.

## Not when

Do not port a flat-screen HUD as a head-locked overlay. Do not place large UI at the edges of the field of view, where lenses blur it and the player must turn their head.

## Targets and checks

For every text style compute its angular size at the intended distance and its pixel height on each target headset; log any below the minimum. In the headset, have testers read UI at arm's length without leaning in. Check panels stay within ±30° of forward and below eye level in seated and standing play. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Place UI in world space or body space, not locked to the head (except small transient indicators). Size text and targets by visual angle: compute size = 2 × distance × tan(angle/2) and keep body text at about 1° or more and interactive targets around 3°; check the resulting pixel height against the headset's pixels per degree. Put direct-touch UI within about 0.45 m and ray-cast UI at 1 m or more, slightly below eye level and within about ±30° of forward. Use bold weights and high contrast; avoid thin fonts and stereo depth effects on text.

- **Unity:** Use a world-space Canvas (XR Interaction Toolkit's UI setup) scaled so 1 unit is 1 m, with TextMeshPro SDF text; use a lazy-follow component for body-locked panels.
- **Unreal:** Use a Widget Component in world space with a Widget Interaction Component on the controller; set draw size and scale from the angular size formula.
- **Godot:** Render the UI in a SubViewport shown on a MeshInstance3D quad in world space and route controller ray hits to it as input events.

## Traps

Head-locked menus and HUDs. Sizing text in world units without considering distance. Placing a panel at 0.6 m where players can neither touch it nor point at it comfortably. Thin fonts and small, light text. UI that intersects world geometry, which looks broken in stereo. Forgetting that pixels per degree differ between headsets.

## In VR

This lesson is VR-specific; the same rules apply to mixed reality, where UI also has to stay readable against the real room.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf) (Alex Vlachos (Valve), 2016). Page 45 is about text: at 0.65 of the normal resolution it becomes very hard to read, so Valve stops at about 0.8 when a game has text.
- [Hands UI best practices](https://developers.meta.com/horizon/design/hands-ui-best-practices/) (Meta, Horizon OS design). Placement distances for touch and ray-cast UI, and keeping angular size constant.
- [Typography](https://developers.meta.com/horizon/design/styles_typography/) (Meta, Horizon OS design). Minimum text sizes, font weights and contrast for headset legibility.
- [Horizon OS panel sizing](https://developers.meta.com/horizon/essentials/horizon-os-panel-sizing/) (Meta, essentials). Default and minimum panel sizes and why oversized panels force head turns.

Shipped games:

- **Job Simulator**: Job Simulator hides the hand while it holds something, so the object stands in for it, and builds objects to do what playtesters expect of them. [The Job Simulator Postmortem](https://www.youtube.com/watch?v=G5a5VIdjiJA)
