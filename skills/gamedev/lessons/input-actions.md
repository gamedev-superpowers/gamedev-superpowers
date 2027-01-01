# Input actions and bindings

Also called: action mapping, input context, pressed edge.

Let two controls mean jump without jumping twice. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/input-actions/

## Symptoms

- jump fires twice when two bound buttons overlap
- releasing a gamepad button cancels a key that is still held
- quick taps are sometimes ignored
- a button held while a menu opens keeps firing afterwards
- the character keeps running after alt-tab

## Use it when

Use actions in any game with more than one input device, with controls the player can change, or with different controls for walking, menus and vehicles. The engine's own action system does the merging, so write this by hand only when there is none, or when presses have to be handed to a simulation that runs at its own fixed rate. Read raw keys for typing text and on the screen where players pick new controls.

## Not when

Keep raw device events for text entry and rebinding capture.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The action type or event used: some report every control or every tick, not one press.
- Where the press is read: per-frame input read in a fixed-rate update is missed or seen twice.
- Jump rules: a second jump can also come from a grounded check that is still true on the frame after takeoff. Log the presses first.
- Context switches and focus: held buttons that survive them.
- Dead zone and press point: flicker from a worn stick or a trigger at rest.

## Targets and checks

Script the events and count: press A, press B, release A, release B gives one press and one release. Press and release inside one tick: one press reaches the simulation. Open a menu with the button held, close it, and assert no press until the button has gone up and down again. Drop window focus with a key held and assert the action is released. Hold a trigger at the press point with small noise added and assert one press. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use the engine's action system. Map every physical control to a named action (Jump, Fire) and let gameplay read only actions. An action is down while any of its controls is down: a press is the change from none to one, a release from one to none. Queue presses as events arrive and consume them on the simulation tick, so a tap shorter than a tick still counts. Group actions into contexts (gameplay, menu, vehicle) and switch whole contexts. On a switch or loss of focus, release everything held, and ignore a control that is still down until it has gone up once. Starting values: stick dead zone 0.125 to 0.2, trigger pressed at 0.5 and released below about 0.375, so a resting finger does not flicker. Save changed bindings per device, and warn when one control is used twice in the same context.

- **Unity:** Input System package: action type Button for presses, Value for sticks. A Button action bound to several controls follows the most pressed one and performs once; a Pass Through action reports every control, which is a common cause of double presses. Enable and disable whole action maps. WasPressedThisFrame belongs in Update: when the jump is applied in FixedUpdate, store the press in Update and use it there.
- **Unreal:** Enhanced Input: one Input Action per verb, keys added in Input Mapping Contexts with priorities. Bind jump to ETriggerEvent::Started; with the default trigger, Triggered fires on every tick while the key is held. Add and remove contexts on UEnhancedInputLocalPlayerSubsystem when the mode changes.
- **Godot:** Give one InputMap action several events. Input.is_action_just_pressed treats them as one and still reports a tap that is already released. In _input, event.is_action_pressed answers for each event, so two buttons give two presses. The default dead zone is 0.2 per action.

## Traps

Looking at the buttons only once per frame. A quick press and release between two looks is lost, so go through the input events in order and keep each press until the game has used it.

## In VR

Keep left and right hand actions distinct for two-handed interactions.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Actions](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.11/manual/Actions.html) (Unity). Trace action phases and enable or disable entire action maps.
- [Enhanced Input in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/enhanced-input-in-unreal-engine) (Epic Games). See how contexts, priorities, modifiers and triggers interact.
- [InputMap](https://docs.godotengine.org/en/stable/classes/class_inputmap.html) (Godot Engine). Inspect bindings, action deadzones and runtime rebinding.
- [Steam Controller](https://www.youtube.com/watch?v=7I4SiAiKqqk) (Jeff Bellinghausen (Valve), Lars Doucet (Level Up Labs), 2016, From minute 16; pressed and released states around minute 36). Actions in place of buttons, from a platform that depends on them: a set of actions for each context, such as menu and battle, and a thin layer that derives just pressed and just released from the previous frame.

Shipped games:

- **Sonic the Hedgehog**: Make the jump the attack: the character rolls into a ball in the air, so one button does both. The animal was then picked to fit that move. [Classic Game Postmortem: Sonic the Hedgehog](https://www.youtube.com/watch?v=DYO1ZmRuZ_U)
