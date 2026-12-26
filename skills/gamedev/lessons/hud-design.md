# HUD design

Also called: HUD, heads-up display, contextual HUD, dynamic HUD, HUD declutter, safe area, title safe, overscan, ultrawide HUD, peripheral vision, in-game UI layout.

Show what the player needs now, close to where they are already looking. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hud-design/

## Symptoms

- the screen is covered in numbers and bars
- players never look at the ammo counter
- players did not notice the new objective
- HUD is cut off on my TV
- health bar is hidden under the phone notch
- UI is stuck in the far corners on an ultrawide monitor
- players die without noticing their health was low
- I don't know what to put on the HUD

## Use it when

Whenever information is drawn over the play view. Decide it before building widgets, by listing the facts first. A walking or story game may need no permanent HUD at all. A strategy or management game, where reading the interface is the play, should keep its panels on screen and spend the effort on layout.

## Not when

Do not fade elements in a game where reading the interface is the play. Do not fade button prompts. Do not add fading before removing what nobody needs. Do not fill the middle of the screen: only what is needed within a second earns a place there.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- what is shown at all: a removed element takes no attention
- visibility rule: always, on change, while urgent or on request
- distance from the point of attention: whether it is read without looking away
- size and contrast: whether a glance or the corner of the eye is enough
- space between elements: whether neighbors blur into each other
- second channel: sound or a screen effect while the eyes are elsewhere
- safe area inset: what a TV or a notch cuts off
- HUD width on wide screens: length of the glance to a corner
- hold and fade times: clutter against missed changes
- placement in the world: a display on the character or weapon instead of an overlay
- player options: scale, opacity and a switch per element

## Targets and checks

Pause a playtest at random moments with the HUD blanked and ask for health, ammo and goal. Log how long each element is visible against how often its value changes. Capture 1280x800, 1920x1080, 2560x1080, 3440x1440 and a notched phone, and check that nothing essential leaves the safe rectangle or overlaps. Play one fight looking only at the crosshair and write down which HUD states you still noticed. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before building widgets, list every fact the HUD shows and give each a row: how often the player acts on it, what missing it costs, where the eyes are at that moment, and a visibility rule (always, on change, while urgent, on request). Put facts needed within a second next to the crosshair or the character and the rest at the edges. Start with a fade in of 0.1 s, a hold of 4 s after a change and a fade out of 0.8 s, and keep urgent states visible. Add a hold-to-show-all button and an always-on option. Lay the HUD out inside the platform safe area, inset at least 5% on TV, with anchors rather than pixel positions. On screens wider than 16:9 let the player choose how far out the HUD sits. Update widgets from value-changed events.

- **Unity:** uGUI: a root RectTransform sized from Screen.safeArea (in pixels, relative to the window) under a Canvas Scaler set to Scale With Screen Size, anchored groups inside it, and CanvasGroup.alpha for fading. In UI Toolkit that rectangle needs converting first: flip y, because panels start at the top left, use RuntimePanelUtils.ScreenToPanel, then set it as padding on the root element.
- **Unreal:** UMG: parent the HUD to a Safe Zone widget, pick a TV or phone as the screen size in the UMG designer to see the unsafe area in red, anchor widgets to edges and center, and fade with Render Opacity or a widget animation.
- **Godot:** Control anchors and containers under a CanvasLayer, fading through modulate.a with a Tween. DisplayServer.get_display_safe_area() is implemented on Android, iOS and macOS and answers in physical screen pixels, so subtract the window position and convert to viewport units. Elsewhere add your own margin for TVs.

## Traps

Everything on screen all the time at the same size. Hiding a fact the player needs before acting, such as ammo before a fight. Showing a message in a far corner during combat and counting it as read. Small counters packed side by side, so that none reads at a glance. Text flush against the edges, cut off on some TVs. Positions written in pixels, which drift off screens of another shape. Red for every alert until red means nothing.

## In VR

A HUD stuck to the view is uncomfortable to read and covers near objects. Put the few urgent facts on the hands, the weapon or a panel placed in the world, and test reading them in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Perceiving without looking: Designing HUDs for peripheral vision](https://gamedeveloper.com/design/perceiving-without-looking-designing-huds-for-peripheral-vision) (Bob Tilford (Player Research), 2016). What the corner of the eye can and cannot read, and what that asks of a HUD element.
- [Crafting Destruction: The Evolution of the Dead Space User Interface](https://www.youtube.com/watch?v=pXGWJRV1Zoc) (Dino Ignacio (Visceral Games), 2013, Minutes 10 to 19). How a team fixed where the character stands so that players always know where to look.
- [Designing Rolling Bob's HUD](https://gamedeveloper.com/design/designing-rolling-bob-s-hud) (A developer of Rolling Bob (Moon Factory), 2017). A small team's list of what the player must know, and the bar that moved after testing.
- [Art Direction for AAA UI](https://www.youtube.com/watch?v=kjbxxbmJCh0) (Omer Younas (DICE LA), 2018, Minute 13 on center and periphery, minute 22 on grids and the safe frame). A lead graphic designer at DICE LA on where primary and secondary information go, and planning for the busiest moment.
- [Designing for Xbox and TV](https://learn.microsoft.com/en-us/windows/apps/design/devices/designing-for-tv) (Microsoft, TV-safe area). Why a television may cut off the edges and how wide a margin to keep for essential UI.
- [Clean UI](https://developer.tobii.com/?p=10429) (Tobii). Rules for dimming a HUD and bringing it back, written for eye tracking and useful without it.
- [Horizon Forbidden West Update Brings Good News for Ultrawide Gamers](https://www.eteknix.com/horizon-forbidden-west-update-brings-good-news-for-ultrawide-gamers/) (eTeknix, 2024). A shipped game that added a HUD position setting for wide monitors after release.
- [An empirical comparison of first-person shooter information displays: HUDs, diegetic displays, and spatial representations](https://www.yorku.ca/mack/ec2018.html) (Margaree Peacocke, Robert Teather, Jacques Carette, Scott MacKenzie, Victoria McArthur, 2018). Measured results: a plain HUD won for health, a display on or near the weapon for ammo.

Shipped games:

- **FTL: Faster Than Light**: Hold one target feeling, build the simplest version of each idea and cut whatever does not serve it, even space combat's ship movement. ['FTL: Faster Than Light' Postmortem: Designing Without a Pitch](https://www.youtube.com/watch?v=P4Um97AUqp4)
