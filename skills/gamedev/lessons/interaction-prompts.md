# Interaction prompts

Also called: interaction system, interact prompt, press E to interact, context sensitive button, use key, interactable selection, hold to interact, button prompts, input glyphs, contextual action.

Many things are in reach: pick the one the player meant and say so. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/interaction-prompts/

## Symptoms

- pressing interact picks up the wrong item
- the prompt flickers between two objects
- I can open doors through walls
- I have to look at the exact spot to get the prompt
- the prompt says E while I am using a controller
- the prompt shows the old key after rebinding
- players open doors by accident during fights
- the character's hand grabs the air next to the handle

## Use it when

Games with many things to touch and few buttons: adventure, survival, immersive sims, anything on a gamepad. With a mouse pointer, the cursor already says which thing is meant. Skip the prompt for things that can simply happen, such as picking up coins by walking over them.

## Not when

Do not use a shared button for an action that is costly when it fires by mistake. Do not require a long hold for something done hundreds of times. Do not show a prompt for what happens by itself. Do not take control of the camera just to line up a pickup.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- reach: how exact the player must be when approaching
- cone angle: forgiveness against picking things off to the side
- angle against distance weighting: near things or aimed things win
- bonus for the current target: a steady prompt against a quick switch
- crosshair override: precise aim always gets its way
- hold time: protection from accidents against effort
- separate buttons: fewer wrong actions against more to learn
- highlight style: how clearly the choice reads in a cluttered room
- approach warp distance: how far the game moves the character

## Targets and checks

Place two objects side by side, one in front of another, one behind a wall and one behind glass, then walk and turn around them with the scores drawn: the prompt changes once per boundary and never names something hidden. Rebind use and switch between keyboard and gamepad with a prompt on screen. Finish the game with holds turned into presses. Press on the frame the target changes and confirm the action matches what was shown. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep one current interactable and make the prompt, the highlight and the button all read it. Gather usable objects within reach, drop those outside a view or facing cone or with a wall in between, and score the rest by angle and distance to their nearest point, with the thing under the crosshair winning outright. Give the current one a bonus, 20% to start, so the choice does not flicker, and hide the prompt when nothing qualifies. On press, use exactly what is shown. Build the prompt from the action's current binding and the last device used, never from a typed key name, and refresh it when either changes. Use a press for cheap actions, a hold with visible progress for costly ones, and a setting that turns holds into presses. Draw each candidate's score in a debug view.

- **Unity:** Physics.OverlapSphereNonAlloc, Vector3.Angle and Physics.Linecast over your own interface for usable things; ignore a line that hits the target itself. Label with action.GetBindingDisplayString() or your own glyph sprites, drive the hold ring from the Hold interaction's started and canceled, and reach with Animator.MatchTarget.
- **Unreal:** Sphere overlap, a dot product and a line trace over a Blueprint Interface. Use an Enhanced Input trigger that needs a hold, whose Ongoing state can fill the ring, and Motion Warping to step and turn the character onto a warp target on the object.
- **Godot:** An Area3D for reach, Vector3.angle_to and intersect_ray. For keyboard prompts, turn a physical binding into the player's layout with DisplayServer.keyboard_get_label_from_physical (desktop systems only) and OS.get_keycode_string.

## Traps

Choosing by distance alone. Measuring to the middle of a wide door instead of its nearest point. Searching again on the press, so the button acts on something other than the prompt showed. Writing "Press E" as text, which is wrong on a gamepad and after rebinding. A hold with no sign of progress.

## In VR

Let the hand choose: highlight what the hand or its pointer is near, not what the head faces, and put any prompt on the object in the world. For small or distant targets, score pointer angle together with distance.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Source SDK 2013: baseplayer_shared.cpp](https://raw.githubusercontent.com/ValveSoftware/source-sdk-2013/master/src/game/shared/baseplayer_shared.cpp) (Valve, The function FindUseEntity). A shipped engine's answer to what the use key means: crosshair first, then a cone, the line of view and a wall check.
- [Selecting by Weighted Angle](https://gamedeveloper.com/design/selecting-by-weighted-angle) (E McNeill). One small formula that mixes angle and distance, written for VR pointers, with pictures of what each choice does to the selectable area.
- [Implementing Context Sensitive Commands in UI Design](https://gamedeveloper.com/design/implementing-context-sensitive-commands-in-ui-design) (Game Developer). Which actions can safely share a button and which ones will fire at the wrong moment.
- [Xbox Accessibility Guideline 107: Input](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107) (Microsoft, Duration, toggles and alternatives to holds). Why long holds shut players out, with examples of games that turn them into presses.
- [Getting Started for Developers (Steam Input)](https://partner.steamgames.com/doc/features/steam_controller/getting_started_for_devs) (Valve, The parts about glyphs). How to show the button the player really has, including controllers released after your game.
- [Interactions (Input System manual)](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.11/manual/Interactions.html) (Unity). The phases of a hold, which are what a filling ring has to follow.
- [Motion Warping in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine) (Epic Games, 2026). How to bend one door-opening animation so that it ends where this door is.
- [Animator.MatchTarget](https://docs.unity3d.com/ScriptReference/Animator.MatchTarget.html) (Unity). Putting a hand on a given point during an animation, and the limits of doing it.
