# Stick dead zones

Also called: dead zone, deadzone, scaled radial dead zone, axial dead zone, outer dead zone, stick drift, response curve, turn acceleration, look acceleration, max input threshold, thumbstick.

A resting stick is rarely at zero, and how you hide that shapes every turn. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/stick-dead-zones/

## Symptoms

- the camera drifts when I am not touching the controller
- aim jumps when I start to move the stick
- sweeping the stick snaps to straight lines
- small corrections are impossible with a controller
- turning around with a controller takes forever
- controller aim feels sluggish
- the character never reaches full speed
- works on my controller but drifts on another
- diagonal aim moves faster or slower than straight

## Use it when

Whenever an analog stick drives movement, a camera or a cursor. Grid movement in four directions is the exception: there, ignoring each axis on its own does the job, because snapping is what you want. A twin-stick shooter that only reads direction can skip the stretching. Triggers need the same idea on one axis. Mouse and gyro input should get no dead zone.

## Not when

No dead zone, curve or turn acceleration on mouse or gyro input. No stretched radial zone for four-way grid movement, where picking one direction fits better.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- inner radius: drift against small corrections
- outer radius: whether every stick reaches full speed
- shape of the zone (per axis, radial, bow tie): how straight lines and circles behave
- stretching the live range: whether output starts from zero
- response curve: how much of the tilt is left for fine aim
- maximum turn speed per axis: how long a turn around takes
- turn acceleration: calm starts against response time
- zoom sensitivity: aim speed through a scope
- aim assist: help near targets
- frame time and input latency: consistency and felt delay
- dead zones added by engine, driver or platform: a doubled zone

## Shipping bar

What a shipped version does that a first working version leaves out: Settings for the center dead zone, the axial dead zone and the outer input threshold of the sticks, and for look acceleration.

Signs of the first-try version, to look for in a render or a run:
- One hard-coded dead zone and no setting
- Separate if statements for x and y on the camera stick
- Output jumps from zero to the dead zone value

From [Guide to Halo Infinite Game Settings](https://support.halowaypoint.com/hc/en-us/articles/4407649252116-Guide-to-Halo-Infinite-Game-Settings).

## Targets and checks

Log the raw stick at rest for a minute on several controllers, a worn one included: the inner radius must exceed the largest value. Roll the stick in a slow circle at half tilt and plot the output: a circle with no flats on the axes. Push slowly from the center and confirm output starts at zero, with no step. Push into eight directions and confirm length 1. Time a half turn at full tilt at 30 and 120 frames per second: equal to within one frame. Flick from full up to full right: the view stops rising at once. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Treat each stick as one 2D vector. Check first whether the engine or platform already applies a dead zone, so it is not applied twice. Below the inner radius output zero; between inner and outer, remap the length to 0..1 and keep the direction; past outer output 1. The numbers here are our own starting points, to tune by playing: inner 0.2 and outer 0.95, both in the settings. Apply the response curve to the length only, starting with a square. For the camera multiply by a maximum turn speed in degrees per second (start near 240 yaw and 170 pitch) and by delta time, let the speed climb at 1200 degrees per second squared (full speed in 0.2 s), drop to a slower speed at once, and never delay a change of direction. For movement use the dead zone without the ramp. Add a debug view of raw and processed stick.

- **Unity:** Gamepad.leftStick and rightStick arrive with a dead zone already applied, using InputSystem.settings.defaultDeadzoneMin and defaultDeadzoneMax (0.125 and 0.925 by default). Change those two settings, or read the raw stick with ReadUnprocessedValue() and do all of it yourself. Do not add a stickDeadzone processor to the binding: it runs on top of the one on the stick, so the zone is applied twice.
- **Unreal:** Put the Dead Zone modifier on the stick mapping with the smoothed Radial type and set Lower and Upper Threshold. Axial is per axis and Unscaled Radial does not stretch. Response Curve Exponential works per axis, so curve the vector length in your own modifier. Add Scale By Delta Time to the stick mapping only. The older Axis Config entries in the project's input settings hold a dead zone per axis too: check that they do not add a second one.
- **Godot:** Input.get_vector() applies a circular dead zone and takes it as its fifth argument. Without it, it averages the four actions' dead zones from the Input Map, which the manual says default to 0.5, so check those values. Subtracting two get_action_strength calls gives a square zone. Read the raw stick with Input.get_joy_axis to build your own.

## Traps

A dead zone per axis on a camera stick. Cutting the center out without stretching the rest. Adding your own dead zone on top of one the engine already applied. A curve on x and y separately, which bends diagonals. A ramp that also delays changes of direction, so the view keeps sliding the old way. One fixed value for every controller and no setting. Forgetting the frame time on the stick, or adding it to the mouse.

## In VR

Controller sticks in VR need the same radial dead zone. For snap turns use a high threshold (we start at 0.7) and require the stick to return to the middle before the next snap.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Doing Thumbstick Dead Zones Right](https://www.gamedeveloper.com/disciplines/doing-thumbstick-dead-zones-right) (Josh Sutphin, 2013). Per axis, radial and stretched radial, each with a picture and a few lines of code.
- [Interpreting Analog Sticks in INVERSUS](https://gamedeveloper.com/design/interpreting-analog-sticks-in-inversus) (Hypersect, INVERSUS). A whole stick pipeline from one shipped game, drawn stage by stage, with outer and angular dead zones.
- [Getting Started With XInput in Windows applications](https://learn.microsoft.com/en-us/windows/win32/xinput/getting-started-with-xinput) (Microsoft, 2021, Dead Zone). The platform's own radial example and suggested dead zone constants for Xbox pads.
- [Guide to Halo Infinite Game Settings](https://support.halowaypoint.com/hc/en-us/articles/4407649252116-Guide-to-Halo-Infinite-Game-Settings) (Halo Support, 2021, Move Thumbstick and Look Thumbstick). Which of these values a large shooter hands to its players, in plain words.
- [InputSettings, Input System API](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.14/api/UnityEngine.InputSystem.InputSettings.html) (Unity Technologies, 2025). The default inner and outer dead zones that Unity applies for you.
- [unreal.DeadZoneType](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/DeadZoneType) (Epic Games, 2025). What the three dead zone types of Enhanced Input do to the input.
- [Controllers, gamepads, and joysticks](https://docs.godotengine.org/en/stable/tutorials/inputs/controllers_gamepads_joysticks.html) (Godot Engine, 2025). Why one Godot call gives a round dead zone and the obvious alternative gives a square one.
