# Players optimize the fun out

Also called: degenerate strategy, dominant strategy, water finds a crack, turtling, save scumming, farming, exploit, anti-turtling, push forward combat.

The best strategy wins, even when it is boring. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/optimizing-the-fun-out/

## Symptoms

- players say the game is a grind but keep grinding
- everyone waits behind cover or overwatch
- one build or unit is used in every match
- players reload until the roll is good
- farming the first area beats advancing

## Use it when

Any game with a score, a resource or a win condition, and most of all with long sessions or multiplayer, where one player's dull trick becomes everyone's. Look when testers say a game is a grind but keep doing the same thing, or when the best way to play is not the way you would show in a trailer.

## Not when

Do not remove harmless or delightful tricks, or add a timer to a game bought for slow thinking, without asking. Offer an option where the pressure is a matter of taste.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- reward per action: what is worth repeating
- time pressure: cost of waiting
- diminishing returns or caps: value of the tenth repeat
- upkeep and scaling costs: value of one more copy
- where resources come from: DOOM drops health from close kills
- save and reroll rules: whether luck can be retried
- information shown: whether the safe play is obvious

## Shipping bar

What a shipped version does that a first working version leaves out: The fix changes a rule so the dull path stops paying, such as a cost that grows with each city or production overflow that carries over, and a trick players love may stay behind an option.

Signs of the first-try version, to look for in a render or a run:
- a warning or a patch note instead of a rule change
- a global nerf that makes every style slower
- no measurement of the dull strategy after the fix

From [Game Developer Column 17: Water Finds a Crack](https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/).

## Targets and checks

Simulate at least 1,000 games per strategy with fixed seeds: the dull strategy must no longer give the highest reward per minute at the lowest risk, and the count of distinct actions in winning games must not drop. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Find the dullest way to win before players do. Write bots or scripts for the obvious safe strategies (wait, repeat one move, farm one spot, abuse saving), and record reward per minute, risk and number of distinct actions for each against varied play. When a dull strategy wins, change what the rules pay for: a cost, a diminishing return, a cap, or a bonus for the risky way. Make one change, rerun, and show both tables to the user.

- **Unity:** A headless or batch-mode run driving the game logic with scripted players; Random.InitState to fix seeds so runs compare; tuning values in ScriptableObjects.
- **Unreal:** Scripted bot controllers in an automated session; FRandomStream with fixed seeds; tuning values in DataTables.
- **Godot:** Run the simulation from a script with RandomNumberGenerator and a set seed; keep tuning in Resources.

## Traps

Punishing the whole game to kill one exploit. Removing every exploit: Super Mario Bros. left an endless extra-life trick in on purpose, and it feels like mastery. Hiding the dominant strategy in the tooltip and hoping nobody finds it. Adding a hard timer where the players came to think slowly, with no option to turn it off.

## In VR

Standing still and peeking with one hand out is often the safest VR play; watch for it and reward movement without forcing motion that causes sickness.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Game Developer Column 17: Water Finds a Crack](https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/) (Soren Johnson, 2011). The source of the phrase, with Civilization's own cracks and how they were closed.
- [Twenty Years, Twenty Lessons, Part 2](https://magic.wizards.com/en/news/making-magic/twenty-years-twenty-lessons-part-2-2016-06-06) (Mark Rosewater, 2016). Lesson thirteen: make the fun part also the correct way to win.
- [What's Next For 'XCOM'? Jake Solomon Talks XCOM 5, DLCs And Mission Timers](https://www.player.one/whats-next-xcom-jake-solomon-talks-xcom-5-dlcs-and-mission-timers-589331) (Player.One). Why XCOM 2 added timers, the reaction, and what Solomon would do differently.
- [Embracing Push Forward Combat in 'DOOM'](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in) (Kurt Loudy, Jake Campbell (id Software), 2018). How DOOM (2016) threw out regenerating health and cover so that aggression pays.
- [How DOOM Encourages Aggression](https://www.gamedeveloper.com/design/how-doom-encourages-aggression) (Game Developer community blog). The glory kill seen from the player's side: a reward that only exists up close.
- [Faulty reward functions in the wild](https://openai.com/index/faulty-reward-functions/) (OpenAI). A game-playing agent circles for points instead of finishing the race: the same crack, found by a machine.
- [Specification gaming: the flip side of AI ingenuity](https://deepmind.google/blog/specification-gaming-the-flip-side-of-ai-ingenuity/) (Google DeepMind). Many more examples of satisfying the written rule while missing its purpose, useful when you test with bots.

Shipped games:

- **Stardew Valley**: Let skill catch up by redoing early work, and cut what still is not fun after real effort. [Stardew Valley 10-year Anniversary Video (Retrospective & New Spouse Reveal)](https://www.youtube.com/watch?v=geiTg6Z7w3A)
- **Darkest Dungeon**: Give stress its own visible meter that breaks into behavior the player cannot fully control, and close the tactics that let players ignore it. [Darkest Dungeon: A Design Postmortem](https://www.youtube.com/watch?v=0IUaGQhlPwo)
