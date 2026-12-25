# Interface sounds

Also called: UI sound, interface audio, menu click, navigation sound, confirm sound, error sound, hover sound, ear fatigue, audio ducking, UI bus.

Small sounds that stay pleasant on the five hundredth hearing. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/interface-sounds/

## Symptoms

- menu clicks get annoying after a while
- my UI sounds feel like a default pack
- players can't tell if the purchase went through
- button sounds are too loud or can't be heard over music
- scrolling the menu makes a machine gun sound
- no sound when the game is paused
- what sounds does a menu need
- the interface feels dead and unresponsive

## Use it when

Give a sound to what the player does on purpose and to news they should notice: a choice confirmed, a purchase refused, a rare drop. Hold back where events come in floods, such as a held scroll, a score counting up or a cursor crossing a full grid. Each sound needs something visible beside it, so that a player with the sound off loses nothing.

## Not when

Do not use one click for success and failure. Do not add long reverb to sounds that repeat. Do not sound every hover in a dense grid. Do not carry information by sound alone.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- hierarchy of size: whether confirming feels different from moving
- length: whether repeats pile up
- level against music: whether the click is heard without jumping out
- variation count and pitch range: how soon a sound wears out
- minimum gap: whether a held scroll turns into a buzz
- material and source of clips: whether menus belong to the world
- pitch direction: whether good and bad news read by ear
- which events are silent: how much the other sounds stand out
- ducking depth: how much the world steps back in menus

## Shipping bar

What a shipped version does that a first working version leaves out: Hearthstone treats its interface as a physical box, and backs the opening of a card pack with sound that recalls a real foil wrapper.

Signs of the first-try version, to look for in a render or a run:
- One stock blip for every action
- Menus sound like a different product from the game
- A held scroll fires a stream of identical clicks

From [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8).

## Targets and checks

Hold a direction in the longest list and listen for a stream of clicks. Trigger each sound over the loudest music and on the pause screen. Play the game muted and check that no result of an action is missed. After ten minutes in menus, ask a tester which sound they would remove. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Route every interface sound through one function that takes an event name, not a file: move, select, confirm, back, error, plus the few game events shown in the interface. Keep clips, level, pitch range and minimum gap in data. Make move the shortest and quietest and confirm the fullest, with error clearly different from success. Pick clips without immediate repeats and vary pitch slightly. Play on a UI bus with its own volume slider, unaffected by pause, and lower music and world buses while a menu is open. Play confirm only after the action is accepted. Pair every sound with a visible change.

- **Unity:** Give each event an AudioSource on a UI mixer group with an Audio Random Container as its resource, which picks clips and randomizes volume and pitch. Set ignoreListenerPause so it sounds while AudioListener.pause is on. Lower music and world groups with AudioMixer snapshots, and set the mixer's updateMode to UnscaledTime, or the transition stalls when Time.timeScale is 0.
- **Unreal:** Put interface sounds in a Sound Class with Is UISound enabled so they play in pause menus, play them with Play Sound 2D, and apply a Sound Mix that lowers music and effects while a menu is open. Button and check box styles have their own sound slots.
- **Godot:** An AudioStreamPlayer on a UI bus with process_mode set to Always, with an AudioStreamRandomizer as its stream for clips and pitch variation. Lower the other buses with AudioServer.set_bus_volume_db in a Tween set to TWEEN_PAUSE_PROCESS. Raise max_polyphony from its default of 1 if quick presses cut each other off.

## Traps

One blip for moving, confirming and failing. Long tails that pile up in a fast scroll. A confirm sound that plays before the action is accepted, then the action fails. Hover sounds firing all the way across a grid. No separate volume for the interface. Sounds that stop when the game is paused. An error buzzer louder than anything else in the game.

## In VR

Play a sound from the position of the panel or button, not flat in both ears, and keep it soft because the source is close to the head. Pair presses with controller haptics.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Ensure no essential information is conveyed by sounds alone](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-sounds-alone/) (Game Accessibility Guidelines). A muted playthrough as the test for information that only sound carries.
- [What Was That Noise: Mastering Creative UI Sound Design with Intention](https://www.youtube.com/watch?v=13jP9am-MK8) (Jonathan Bell (Formosa Interactive UK), 2025, Minutes 13 to 20, and 41 on small pitch changes). A sound designer's questions for deciding how big each sound is and where to find its material.
- [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8) (Derek Sakamoto (Blizzard Entertainment), 2015, Minutes 8 to 15). How a shipped card game made its menus feel like an object you could touch.
- [UI and Menu Sound Design for Shmups: Feedback Without Fatigue](https://flukz.org/devlog/ui-menu-sound-design-shmup/) (Flukz). Practical rules for sounds that must survive hundreds of repeats.
- [A GameMaker Audio System for a Tactics Game](https://ironlizardgames.com/blog/gamemaker-audio-system-vinyl) (Iron Lizard Games, The ducking section). A team's menu ducking and variation setup, with its numbers.
- [Xbox Accessibility Guideline 105](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/105) (Microsoft). Why players need to set the level of each kind of sound on its own.
