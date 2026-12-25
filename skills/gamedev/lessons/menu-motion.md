# Menu motion

Also called: UI animation, menu transitions, screen transitions, tweening, staggered animation, input blocking, interruptible animation, reduced motion, UI juice.

Move to show the player where they went, and never make them wait for it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/menu-motion/

## Symptoms

- menus feel slow and sluggish
- my button presses get ignored during transitions
- the panel jumps when I press back quickly
- gamepad loses focus after pressing confirm twice
- pause menu animation does not play while paused
- sliding menus make me dizzy
- players complain about waiting for the menu
- how long should a menu transition be

## Use it when

On changes of screen, panels that open and close, and focus moving between items, in any game with more than one menu layer. Spend long, showy motion on moments seen once or rarely, such as the title screen or a reward. On things repeated many times a minute, such as the highlight moving across an inventory, make the change instant or close to it.

## Not when

Do not build your own transition system before trying the engine's. Do not animate a highlight that moves several times a second, a value the player reads in a fight, or anything being aimed at. Do not use motion to disguise a menu with too many layers: remove layers instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- duration: how long the eye is kept waiting
- entrance against exit: a faster exit gets the player onward sooner
- easing: whether the start of the move answers the press
- distance traveled: a short offset reads as direction without a long flight
- stagger gap and cap: how long a long list takes to arrive
- input during the move: whether practiced players can run ahead
- interruption: whether a reversal is smooth or jumps
- how often the screen is opened: how much show it can afford
- number of layers: clicks matter more than any tween
- content loaded behind the move: a screen can wait on textures, not on motion
- clock: game time freezes under a pause
- reduced motion: who can use the menu without feeling ill

## Shipping bar

What a shipped version does that a first working version leaves out: Hearthstone's screens are built as one physical box and move in the same ways, with bounce and rotation past the target, so that separate screens feel like one object.

Signs of the first-try version, to look for in a render or a run:
- Each screen animates in its own way
- The first press on a new screen does nothing
- A reversed panel snaps before it leaves

From [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8).

## Targets and checks

Mash confirm and back on every screen with mouse, keys and gamepad: every press acts, nothing jumps and focus survives. Count the time from first press to usable screen on each frequent route. Open menus while paused and in slow motion. Turn on reduced motion, in the game and in the system where the game reads it, and check that no large element slides or scales. Record at 60 fps and count frames against the set durations. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make screen changes logical at once and animated after: the new screen takes focus and input in the frame it is chosen, and its drawing catches up. Drive each screen from a value between 0 and 1 with a goal, so a reversal continues from the current state. Start with 0.22 s in and 0.15 s out, ease-out in and ease-in out, a short offset in the direction of travel (forward one way, back the opposite) and a row stagger of 0.02 s capped at eight rows. Run on unscaled time. Hit-test controls at their final position. Add an in-game reduced motion switch, start it from the system's setting where the engine can read that, and in that mode keep only short fades. Give every logo, intro and reward sequence a skip.

- **Unity:** UI Toolkit: USS transition-duration, and transition-delay for a stagger; an interrupted transition behaves as in CSS, and transition events report start and end. For tweens in uGUI advance with Time.unscaledDeltaTime so pause menus still move.
- **Unreal:** CommonUI: TransitionType and TransitionDuration on the activatable widget stack or switcher. Test a double confirm on a gamepad: users report focus lost when the press lands during an animation, and an Epic reply suggests setting CommonUI.ShouldVirtualAcceptSimulateMouseButton to false (5.6), or overriding FCommonAnalogCursor::ShouldVirtualAcceptSimulateMouseButton (5.5 and later).
- **Godot:** Node.create_tween() with set_parallel() and PropertyTweener.set_delay() for a stagger, kill() the old tween before starting the next, and set_pause_mode(Tween.TWEEN_PAUSE_PROCESS) under a pause and set_ignore_time_scale() in slow motion. DisplayServer.accessibility_should_reduce_animation() reads the system setting on Android, macOS and Windows: 1 means reduce, -1 means unknown, so compare with 1.

## Traps

Ignoring presses until the tween ends. Restarting from the beginning when the player reverses, so the panel jumps. Tweens that run on game time and freeze in the pause menu. The same long entrance on a screen opened a hundred times. Rows that wait for each other, so a long list takes seconds. A button that slides out from under the cursor while the player aims at it. Reduced motion that removes the highlight and the feedback together with the movement.

## In VR

Do not slide or zoom panels that fill the view. Fade a panel placed in the world where it stands, and never move the camera for a menu transition.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Transitions concluded: "there is no spoon"](https://www.shawnhargreaves.com/blog/transitions-concluded-there-is-no-spoon.html) (Shawn Hargreaves). A developer who had shipped a racing game explains why a menu must answer while it still animates.
- [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8) (Derek Sakamoto (Blizzard Entertainment), 2015, Minutes 9 to 16). What a shipped game gained from physical, moving menus and what it paid in clicks.
- [Executing UX Animations: Duration and Motion Characteristics](https://www.nngroup.com/articles/animation-duration/) (Nielsen Norman Group). Starting durations for small and large changes, and why exits can be shorter.
- [Material Design: Choreography](https://m1.material.io/motion/choreography.html) (Google). How to order and stagger several things that move at once.
- [CommonUI Softlock if input occurs during animation](https://forums.unrealengine.com/t/commonui-softlock-if-input-occurs-during-animation/2570332) (Epic Developer Community Forums). A real report of a press during a transition losing gamepad focus, with the cause and two ways out from Epic.
- [Xbox Accessibility Guideline 117](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117) (Microsoft, 2023). Why moving content behind menus needs an off switch, with a game that has one.
- [USS transitions](https://docs.unity3d.com/6000.0/Documentation/Manual/UIE-Transitions.html) (Unity Technologies, 2026). Durations, delays, events and what happens when a transition is interrupted.
- [DisplayServer](https://docs.godotengine.org/en/stable/classes/class_displayserver.html) (Godot Engine, 2026). The call that reads the system's wish for less animation, and where it works.
