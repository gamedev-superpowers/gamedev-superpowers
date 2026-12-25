# Touch controls

Also called: virtual joystick, virtual D-pad, floating stick, on-screen buttons, touch input, thumb zone, mobile controls, multitouch, swipe gesture, tap to move, port to mobile, fat finger.

A thumb cannot feel where the button is, and it covers what it touches. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/touch-controls/

## Symptoms

- players miss the on-screen buttons or slide off the virtual joystick
- the game feels unresponsive on a phone but fine on a pad
- cannot move and jump at the same time on touch
- the thumbs cover enemies or important information
- the character keeps running after the finger lifts

## Use it when

Start here before you design the moves of any game meant for phones, and when you port one that was built for a pad. A game that already works with one tap or one drag needs none of the virtual hardware. If your moves need a stick and six buttons, consider supporting a real controller too and saying so on the store page.

## Not when

Do not overlay a picture of a gamepad as the first and only answer. Do not require two-finger chords, hidden swipes or downward swipes near the screen edge for a frequent action. Do not use a floating stick where the player needs a fixed place, such as a one-handed menu. Do not keep a pad game's timing windows and enemy speed unchanged and call the port done. Do not hide the controls entirely before the player knows them.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- number of verbs: fewer actions need fewer controls, the strongest lever
- direct manipulation against virtual hardware: clarity against a covered screen
- floating or fixed stick: forgiveness against a known place
- stick travel and follow: how fast a reversal is
- hit area size and spacing: misses against screen space
- layout and player customization: reach differs by hand and device
- auto-actions and aim assistance: less input to make, less to master
- game speed and timing windows: how much precision the design asks for
- sound, flash and vibration on press: the confirmation glass does not give

## Shipping bar

What a shipped version does that a first working version leaves out: Sticks appear under whichever spot the thumb lands on and follow it, full input takes a very short travel, and ability buttons are large areas of the screen with faint art so they can be hit without looking.

Signs of the first-try version, to look for in a render or a run:
- A stick painted at one fixed spot that the player looks down to find
- Small round buttons copied from a gamepad layout
- The same enemy speed and aim help as the pad version

Measured cost: In Leap of Fate full deflection takes about 1 cm of thumb travel, each of two ability buttons covers about 15% of the screen, and targeting on mobile slows the game to 10% speed.

From [The Challenges of Developing for PC and Mobile. Part 1: Controls](https://www.gamedeveloper.com/design/the-challenges-of-developing-for-pc-and-mobile-part-1-controls).

## Targets and checks

Play on the smallest and largest target phones, held normally, for at least 15 minutes. Log touch-down positions against button rectangles and count near misses. Have a new player use it while you watch their eyes: count looks at the controls. Screen-record with touches shown and check what thumbs cover during combat. Test three or more fingers, a finger that slides off a button, an incoming notification and a system swipe mid-action. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Start from the verbs: list what the player must do and which happen at the same time, then give the fewest touch gestures that cover them. Prefer acting on the object (tap, drag, swipe on it) for slow or positional actions, and floating sticks or half-screen zones for continuous movement. Feed touch into the same action layer as pad and keyboard. Track each finger by its touch id from down to up, treat a cancelled touch as a release, and support as many simultaneous touches as the move set needs. Spawn a floating stick where the thumb lands, reach full deflection within a short travel and drag the center along past the radius. Size hit areas in density-independent units, at least 48 dp on Android (44 pt is Apple's figure), larger for anything pressed without looking, and larger than the art. Keep controls out of display cutouts and system gesture edges, keep threats and vital HUD out from under the thumbs, and expose control size and position in settings. Retune speed, timing windows and aim help for touch and say so to the user, since that changes the design.

- **Unity:** Input System On-Screen Stick and On-Screen Button feed a virtual gamepad path, so gameplay reads the same actions. Read raw touches through EnhancedTouch for gestures. Check Screen.safeArea for layout.
- **Unreal:** Project Settings > Input > Mobile: Default Touch Interface and Always Show Touch Interface; set the interface to None to replace it with your own UMG widgets, or swap one at run time with Activate Touch Interface.
- **Godot:** TouchScreenButton supports multitouch and can be set to show only on touch screens. Handle InputEventScreenTouch and InputEventScreenDrag by index for sticks and gestures. Plain Control buttons react to touch through emulate_mouse_from_touch, which follows one pointer.

## Traps

Testing with a mouse, which has one pointer, no thumb and no hidden screen. Sizing controls in pixels, so they shrink on a denser display. Reading only the first touch, so a player cannot move and jump together. Forgetting the cancel event when a call or a system gesture takes the finger, and leaving the character running. Putting health or enemies under where the thumbs rest. Tuning on a tablet and shipping the same numbers to phones.

## In VR

Does not apply to tracked controllers. For hand tracking or a gaze pointer the same lesson holds: there is no surface to feel, so make targets large and confirm each input visibly and with sound.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Controls You Can Feel: Putting Tactility Back Into Touch Controls](https://www.youtube.com/watch?v=OIOitNx9RHI) (Zach Gage, 2012, From 4:00 to 13:00). Why glass is hard to play on, told through games that solved it and games that did not.
- [The Challenges of Developing for PC and Mobile. Part 1: Controls](https://www.gamedeveloper.com/design/the-challenges-of-developing-for-pc-and-mobile-part-1-controls) (Mattieu Bégin and Jonathan Guillemette). The Leap of Fate team on floating sticks, very large buttons and slowing time to make room for a finger.
- [Game Design Deep Dive: The unique touchscreen action game controls of Helix](https://www.gamedeveloper.com/design/game-design-deep-dive-the-unique-touchscreen-action-game-controls-of-i-helix-i-) (Michael Brough). A one-finger stick built up step by step, with every parameter named and the reason phones needed their own tuning.
- [Deep Dive: Creating the touch controls for Descenders on mobile](https://www.gamedeveloper.com/game-platforms/deep-dive-creating-the-touch-controls-for-descenders-on-mobile) (Jay Fernandes, 2022). Fitting a console moveset on a phone, with the layouts they tried and threw away.
- [Designing better controls for the touchscreen experience](https://www.gamedeveloper.com/game-platforms/designing-better-controls-for-the-touchscreen-experience) (Game Developer, with Anna Marsh, Mark Hamilton and Simon Flesser). Designers who argue for touching the objects of the game and against floating D-pads.
- [Tilt-Touch Synergy: Input Control for “Dual-Analog” Style Mobile Games](https://yorku.ca/mack/ec2017.html) (Robert J. Teather, Andrew Roth and I. Scott MacKenzie, 2017). What research says virtual controls lose against physical ones, and a measured test of tilt as a helper.
- [Make apps more accessible](https://developer.android.com/guide/topics/ui/accessibility/apps) (Android Developers, Use large, simple controls). The 48 by 48 dp minimum touch target.
- [On-screen Controls](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.11/manual/OnScreen.html) (Unity Input System manual). How on-screen widgets feed the same input paths as a gamepad.
