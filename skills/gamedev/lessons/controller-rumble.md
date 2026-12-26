# Controller rumble

Also called: rumble, vibration, force feedback, gamepad haptics, impulse triggers, adaptive triggers, DualSense, SetMotorSpeeds, start_joy_vibration, Force Feedback Effect, vibration intensity setting.

Short patterns in the player's hands, each saying one thing. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/controller-rumble/

## Symptoms

- the controller keeps vibrating in the pause menu
- the vibration never stops
- everything feels like the same buzz
- rumble is constant and annoying
- there is no way to turn vibration off
- light events can't be felt at all
- rumble works on one controller and not another

## Use it when

Use it for things that would touch the character: landings, hits taken, recoil, surfaces under a car, and a few cues the player waits for, such as a charged shot. Skip it for events the player did not cause and cannot act on, and in games played mostly with a mouse. For vibration in VR hands, see the haptics lesson.

## Not when

Do not rumble for ambient events the player did not cause, during long stretches of normal movement, or in menus. Do not hide required information in vibration. Do not lock the trigger resistance into an action the player repeats hundreds of times without a setting to turn it off.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Low against high motor: a heavy thud or a light tick.
- Strength: how urgent it is, and whether it is felt at all on a weak pad.
- Duration: a tap, a thud or a state that continues.
- Envelope: a sharp start reads as contact, a ramp reads as charging.
- Mixing rule: whether a big event survives many small ones.
- Timing against sound and picture: a late pulse feels like a different event.
- How often it fires: rare cues are noticed, constant ones are turned off.
- Player strength setting: comfort, pain and preference.
- Device support: trigger motors, adaptive triggers or nothing at all.

## Shipping bar

What a shipped version does that a first working version leaves out: Returnal synthesizes raindrop taps at runtime, weights a dash toward the side it goes, scales a landing with how hard it was, gives a recharged weapon its own pulse and keeps the most intense effects for the worst threats and strongest tools.

Signs of the first-try version, to look for in a render or a run:
- Every event is the same buzz at the same strength
- A soft step off a curb and a long fall feel alike
- Vibration carries on in the pause menu
- No strength setting

From [How Housemarque created Returnal’s immersive DualSense controller effects](https://blog.playstation.com/2021/05/13/how-housemarque-created-returnals-immersive-dualsense-controller-effects/).

## Targets and checks

With a fake device, assert the motor values and durations for each pattern, that two overlapping patterns never exceed 1.0, that pause, death and unplugging send zero, and that strength 0 sends nothing. Then on hardware, ask a tester with eyes closed to name each pattern. Log seconds of vibration per minute of play and look for long continuous runs. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Route all rumble through one service holding a table of named patterns: low motor, high motor, duration. As values to start from, try a landing tap (0.4 low, 120 ms), a hurt thud (0.8 low and 0.3 high, 250 ms) and a ready tick (0.6 high, 100 ms). Spinning motors need time to get going, so tune on real pads. Combine overlapping effects by taking the maximum, always give a duration, run the timers on real time, and stop everything on pause, focus loss, controller swap and scene change. Multiply by a player strength setting that reaches zero. Never let rumble be the only signal. Skip quietly when the device has no motors.

- **Unity:** Input System: Gamepad.current.SetMotorSpeeds(low, high) runs until changed, so time it yourself; InputSystem.PauseHaptics, ResumeHaptics and ResetHaptics act on all devices. Support depends on controller and platform.
- **Unreal:** ForceFeedbackEffect assets with a curve per channel (left and right, large and small motors); play with ClientPlayForceFeedback and set ignore-time-dilation and play-while-paused on purpose. PlayerController has a force feedback enable flag.
- **Godot:** Input.start_joy_vibration(device, weak, strong, duration) with stop_joy_vibration. A duration of 0 runs for about 65 seconds, so always pass one. Check has_joy_vibration.

## Traps

One buzz for every event. Pulses so short or weak that the motor never gets going. Adding effects together until both motors sit at full. A rumble that keeps going in the pause menu or after the character dies. Vibration as the only sign of danger. A single on or off switch buried in a submenu, with no strength setting.

## In VR

Use the hand that did the thing, one short effect at a time, with an off switch; see the haptics lesson for VR controllers.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How Housemarque created Returnal’s immersive DualSense controller effects](https://blog.playstation.com/2021/05/13/how-housemarque-created-returnals-immersive-dualsense-controller-effects/) (Housemarque, with sound designer Harvey Scott, 2021). Concrete effects from a shipped shooter, sorted by what they are for, including the trigger.
- [Marvel’s Spider-Man 2 PS5 tech interview](https://mobilesyrup.com/2023/10/19/insomniac-games-marvels-spiderman-2-ps5-tech-interview) (MobileSyrup, with Johannes Hammers and Doug Sheahan (Insomniac), 2023, The web wings question). How a team goes from a sound to a pattern in two hands.
- [Developing 'Hi-Fi RUSH' Backwards and Finding Our Positive Gameplay Loop](https://www.youtube.com/watch?v=pG4UxqRMNX0) (John Johanas, 2024, Questions, minutes 56 to 57). What happened when a rhythm game tried to put rumble on every beat.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games), The Input.Rumble calls). A small vocabulary of strength and length used across a whole game.
- [Include toggle/slider for any haptics](https://gameaccessibilityguidelines.com/include-toggle-slider-for-any-haptics/) (Game Accessibility Guidelines). Why players turn vibration off, in their own words, and what settings to give.
- [XINPUT_VIBRATION structure](https://learn.microsoft.com/en-us/windows/win32/api/xinput/ns-xinput-xinput_vibration) (Microsoft, 2018). Which motor is which on an Xbox-style pad.
- [GameInputRumbleParams](https://learn.microsoft.com/en-us/gaming/gdk/docs/reference/input/gameinput/structs/gameinputrumbleparams) (Microsoft, 2025). The four values that include the two trigger motors.
- [Gamepad Support](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.14/manual/Gamepad.html) (Unity, 2026, Rumble). Setting the two motors, pausing all haptics, and which pads support it.
