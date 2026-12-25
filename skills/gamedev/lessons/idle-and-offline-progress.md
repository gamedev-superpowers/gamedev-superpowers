# Idle and offline progress

Also called: idle game, incremental game, clicker, offline progress, offline earnings, prestige, big numbers, cost curve, exponential growth, time away, clock cheating, last seen timestamp.

Keep numbers growing while the game is closed. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/idle-and-offline-progress/

## Symptoms

- numbers show Infinity or NaN late in the game
- players gain resources by changing the device clock
- nothing is earned while the game is closed on phones
- the game hangs after a long absence
- prestige is never worth pressing or always worth pressing
- progress differs between a fast and a slow device

## Use it when

Idle and incremental games, and any system that keeps running while nobody watches: farms, crafting queues, expeditions, building timers. If waiting is something players must pay to skip, or other players are affected, take time from a server.

## Not when

Do not build a big-number system for an economy that ends below a billion. Do not add an anti-cheat clock server to a single-player game with no purchases or leaderboards: a clamp is enough, and a player who moves their clock spoils only their own game. Do not cap time away so low that players must return on a schedule unless that pressure is the design.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- cost growth rate: how soon a wall appears
- production shape and milestone multipliers: how the wall is broken
- prestige formula: how much more a run must earn
- offline cap and rate: how often a player should return
- number type: how far the game can go
- summary on return: whether the time away feels like a reward

## Targets and checks

Assert update(3600) once and update(1) 3,600 times agree within a stated tolerance. Load saves with lastSeen in the future, one year ago and missing, and check nothing is negative, infinite or slow. Time a resume after 30 days on the slowest target device. Run the buying bot and plot minutes to each milestone and to each prestige, looking for any wait far longer than the one before. Kill the app from the task switcher and check the time away still counts.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Advance the economy with a function update(dt) that works for any dt, or with closed-form income where rates are constant, so the same code serves a frame and a day away. Save a UTC timestamp with the state on every autosave and when the app is paused or loses focus, not only on quit. On resume, take elapsed = clamp(now - lastSeen, 0, maxAway), simulate in a bounded number of steps with events (queue finished, storage full) applied at their times, and show a summary. Use a monotonic clock while the game runs and the wall clock only across sessions. Pick a number type from the largest value the curves reach: integers or doubles with stated limits, or a mantissa and exponent library. Keep growth rates, prestige formula and offline cap in data, and script a bot that buys greedily to print time-to-each-milestone.

- **Unity:** Save DateTime.UtcNow in OnApplicationPause(true) as well as on autosave; Time.unscaledDeltaTime while running. BreakInfinity.cs is a C# big-number port. On Android SystemClock.elapsedRealtime counts from boot, including sleep, and resets on reboot.
- **Unreal:** FDateTime::UtcNow for the saved stamp, FPlatformTime::Seconds while running; bind the application deactivate and background delegates to save.
- **Godot:** Time.get_unix_time_from_system for the saved stamp (it follows the system clock, which the user can set) and Time.get_ticks_msec while running; save on NOTIFICATION_APPLICATION_PAUSED and focus out.

## Traps

Adding a fixed amount per frame, so a slow device earns less. Replaying every missed tick. Trusting a negative or enormous time difference. Using floating point for money that passes 1.8e308, or for counts that must stay exact past 2^53. Losing the last-seen time because the phone killed the app before a quit event.

## In VR

Show what was earned on a surface in the room when the player returns, and let them collect it by touching it, in place of a popup that blocks the view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Math of Idle Games, Part I](https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i) (Anthony Pecorella, 2016). Cost and production formulas with a shipped game's numbers, and why the wall appears.
- [The Math of Idle Games, Part III](https://www.gamedeveloper.com/design/the-math-of-idle-games-part-iii) (Anthony Pecorella, 2017). Prestige formulas from several shipped games, and lifetime against since-reset totals.
- [Idle Games: The Mechanics and Monetization of Self-Playing Games](https://www.youtube.com/watch?v=Lu-RjxeDpU8) (Anthony Pecorella (Kongregate), 2015, Offline progress from minute 8). Offline progress, why exponential costs let you pay it generously, and leaderboards that had to store a logarithm.
- [Antimatter Dimensions, game.js](https://raw.githubusercontent.com/IvarK/AntimatterDimensionsSourceCode/master/src/game.js) (Hevipelle and contributors, 2026). A released incremental game: elapsed time clamped, sleep detected and simulated with a capped number of ticks.
- [break_infinity.js](https://github.com/Patashu/break_infinity.js) (Patashu, 2026). A number type for incremental games past 1e308 that trades accuracy for speed, with a C# port.
- [Time](https://docs.godotengine.org/en/stable/classes/class_time.html) (Godot, 2026). The system clock can be changed by the user; the tick counter never goes back.
- [SystemClock](https://developer.android.com/reference/android/os/SystemClock) (Android, 2026). Which phone clock can jump, and which keeps counting through sleep.
