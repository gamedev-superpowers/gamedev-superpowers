# Slow motion

Also called: bullet time, slow-mo, time scale, time dilation, unscaled time, Witch Time, Zed Time, time manipulation, CustomTimeDilation, Engine.time_scale.

Slowing the world is one line. Deciding what stays fast is the job. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/slow-motion/

## Symptoms

- slow motion never ends
- the menu is frozen or crawling during slow-mo
- slow motion looks choppy
- the sound goes horribly deep and slurred
- the player feels stuck in mud during bullet time
- some particles keep moving at full speed
- the game stays slow after two effects overlap
- jumps and physics behave differently in slow motion

## Use it when

To give time for a choice or a hard shot, to let a big moment be seen, or as an accessibility setting: The Last of Us Part II can slow the game while you aim. Leave it out of competitive play unless you can say who is slowed, never slow a VR player's own head and hands, and do not spend it where nothing is happening.

## Not when

Do not use a global time scale in a competitive online game, where one player cannot slow the others' clocks; slow specific actors by rules everyone's simulation agrees on, or do a local visual effect only. Do not trigger it on empty moments, or so often that it becomes the normal speed.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Target scale: how much extra thinking time the player gets.
- Duration in real seconds: whether it is a beat or a mode.
- Delay after the trigger: whether there is anything to look at when time slows.
- Ramp in and out: whether it reads as a choice of the game or a hitch.
- Who is slowed: a shared breather or an advantage for one side.
- Player's own multiplier: how powerful the player feels.
- Audio pitch and mix: most of what sells the effect, and the first thing to sound broken.
- Physics step or interpolation: smoothness at low speed.
- Camera and color treatment: whether the player knows the rules have changed.
- Trigger and cost (meter, chance, skill): how often it happens.

## Shipping bar

What a shipped version does that a first working version leaves out: Killing Floor 2 lets players with no enemies nearby carry on at normal speed during Zed Time, and makes the effect likelier for kills worth watching and the longer it has been since the last one.

Signs of the first-try version, to look for in a render or a run:
- Slow motion starts on empty moments
- The sound is simply pitched down to the same factor as the picture
- Time snaps down and back with no ramp
- It triggers at fixed intervals, whatever is happening

From [How Killing Floor's coolest mechanic made it in at the last minute](https://www.pcgamesn.com/killing-floor-2/killing-floor-2-zed-time-trigger).

## Targets and checks

Log real and game duration of each slow-motion window at 30, 60 and 144 fps: real duration must match the request. Open the menu during the effect and check that it animates at full speed. Trigger two effects that overlap and assert the scale returns to 1. Record a jump at scale 1 and at 0.2: height and distance must match within a small tolerance. Listen to weapons and music at the target speed. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Put one time controller in charge of scale: requests carry a target, a duration in real seconds and a priority, and only the controller writes the engine's time scale. As values to start from, ramp in over 0.1 s and out over 0.2 s. For a hit or an explosion, try starting a split second after it; for a dodge or a choice, start at once. Decide for every system whether it follows game time or real time: input, menus, the effect's own countdown and usually camera input stay real; world, animation and particles follow game time; audio is its own choice with its own pitch. Keep physics smooth by shrinking the fixed step with the scale or by interpolating. To leave the player faster than the world, give actors their own multiplier.

- **Unity:** Time.timeScale, with Time.fixedDeltaTime multiplied by the same scale if physics must stay smooth; use Time.unscaledDeltaTime for the controller and Animator.updateMode = UnscaledTime for what must not slow. AudioSource.pitch is set by you.
- **Unreal:** UGameplayStatics SetGlobalTimeDilation for the world and each actor's CustomTimeDilation for exceptions; SetGlobalPitchModulation shifts non-UI sounds.
- **Godot:** Engine.time_scale. It does not change audio (AudioServer.playback_speed_scale does) or physics_ticks_per_second, so raise the ticks or turn on physics interpolation for smooth slow motion. Use create_timer with ignore_time_scale = true to end the effect.

## Traps

Ending the effect with a timer that is itself slowed, so it lasts five times too long, or forever at zero. Snapping the scale, which looks like a dropped frame. Leaving sound, shaders or particles on their own clock by accident instead of by choice. Two effects each writing the time scale, so the first to finish ends both.

## In VR

Never slow the headset view or the tracked hands, which must follow the body at full rate. Slow the world around the player, keep head motion real, and test the sound for discomfort.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4) (Ian Cofino (Afterburner Studios), 2022, Minutes 36 to 38). How one system for freezing and slowing time was built, and why it eases in and out.
- [Slow-mo Tips And Tricks](https://gamedeveloper.com/design/slow-mo-tips-and-tricks) (Megan Fox, 2017). When to start the effect, how to tween it, and how to leave some objects out, with video and Unity code.
- [How Killing Floor's coolest mechanic made it in at the last minute](https://www.pcgamesn.com/killing-floor-2/killing-floor-2-zed-time-trigger) (PCGamesN, with John Gibson (Tripwire), 2017). Audio trouble, multiplayer trouble and the rules that decide when the effect fires.
- [Max Payne 3 multiplayer details: a chat with the lead designer](https://gamesradar.com/max-payne-3-multiplayer-details-chat-lead-designer) (GamesRadar, with Charlie Bewsher (Rockstar), 2012, The last questions). A line-of-sight rule that makes bullet time work between players.
- [The origin and future of frozen time FPS hit SUPERHOT, and the positive crunching behind it](https://www.gamedeveloper.com/disciplines/the-origin-and-future-of-frozen-time-fps-hit-superhot-and-the-positive-crunching-behind-it) (John Polson, 2013). Why a game about stopped time kept its sound playing.
- [Time.timeScale](https://docs.unity3d.com/ScriptReference/Time-timeScale.html) (Unity, 2026). What scaled time changes, and why physics may want its step scaled too.
- [Engine](https://docs.godotengine.org/en/stable/classes/class_engine.html) (Godot Engine, 2026, time_scale). A clear list of what the time scale leaves untouched.
- [The Last of Us Part II: Accessibility features detailed](https://blog.playstation.com/2020/06/09/the-last-of-us-part-ii-accessibility-features-detailed) (Naughty Dog, 2020, Slow Motion setting). Slow motion offered as an option for players who need more time.
