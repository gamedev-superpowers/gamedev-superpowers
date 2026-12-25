# Cozy games

Also called: cozy game, safety and abundance, soft clock, no fail state, optional goals, intrinsic motivation.

Nothing gets taken away here. So the reasons to get up and do something have to come from somewhere else. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/cozy-games/

## Symptoms

- Players rush through daily chores and stop decorating
- Players say they do not know what to do next
- Players say there is nothing to do after the first hour
- Everyone repeats the one activity that pays best
- A player who returns after a break feels punished and quits again
- The game looks soft but testers describe it as stressful
- Too many quest markers appear at once
- Finished tasks leave no visible trace in the world

## Use it when

Use it for games about tending, arranging, collecting and getting to know a place, where people play to slow down. You can also borrow it for one room in a tense game, such as a campfire between fights. It is the wrong choice when the pleasure you want comes from risk.

## Not when

Do not add timers that destroy things, streaks that reset, characters who complain about absence, notifications that demand action or limited-time sales. Do not let one activity pay far better than the rest. Do not use this design when the pleasure should come from risk.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- cost of waiting: whether players linger or rush
- cost of a mistake: whether players experiment
- open requests at once: direction against overwhelm
- payout differences: how strongly players min-max
- clock type: whether time follows actions or the real calendar
- visible change per task: whether effort seems to matter
- size of the long goal: how far ahead players look
- scarcity of key items: exploration against getting stuck

## Shipping bar

What a shipped version does that a first working version leaves out: Wanderstop has one in-game timer, for drying tea leaves, and finished leaves wait in their container. Nothing burns and no customer walks out.

Signs of the first-try version, to look for in a render or a run:
- A crop, pet or order that is ruined if the player waits
- A greeting that blames the player for being away
- A pop-up or badge that insists on being cleared
- Cute art laid over a loop of countdowns

From [How 'Wanderstop' Devs Ivy Road Create Friction in 'a Mundanity Simulator'](https://escapistmagazine.com/how-wanderstop-devs-ivy-road-create-friction-in-a-mundanity-simulator).

## Targets and checks

Set the saved last-visit date far in the past and load: nothing should be gone, spoiled or scolding. Set it in the future and check that nothing shrinks or breaks. Leave the game idle for ten minutes in each activity and check nothing is lost. Ask a new player what they want to do next and see that they can name a goal of their own. Count how many requests are open at once. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a small cozy game slice. Start with one home area the player can rearrange freely, two or three gentle activities, and three neighbors who each hold at most one small optional request. Nothing may be lost through waiting, mistakes or absence: plants pause or ripen, requests stay open, and nobody scolds. Apply elapsed days once on load and treat a negative number as zero. Give one visible long goal plus small ones the player can pin or ignore. Every finished request should change the place in a way the player can see. Count how many days of new things you have at the pace testers play. Use warm light, soft sounds and no pop-ups that must be dismissed.

- **Unity:** Keep requests and items as ScriptableObjects and save their state with the time of the last visit. On load, compute elapsed days with System.DateTime and apply only gains.
- **Unreal:** Store world state in a SaveGame object with the last visit as an FDateTime. Define requests as Data Assets and apply elapsed time once, on load.
- **Godot:** Define requests and items as Resources, save them with ResourceSaver, and read Time.get_unix_time_from_system() on load to add growth for the days away.

## Traps

Sneaking a threat back in: wilting crops, sad friends after an absence, or a sale that ends tonight. Pop-ups that have to be clicked away, which the report counts as a new responsibility. One activity that pays so much that it becomes the obvious choice. Random events as the cure for that: Davey Wreden of Ivy Road dropped the idea, because such content is hard to make and usually dull. Offering everything at once. Trusting cute art to do the job, when something cute can still threaten or demand.

## Build it in this order

1. One room with things to move around, and no goal. Done when testers stay a few minutes without being asked.
2. One gentle activity that waits for the player. Leave it alone for ten minutes and see that nothing is lost.
3. A neighbor with one request that changes the place. Done when testers notice the change without being told.
4. Two more neighbors, and a goal in the distance. Done when testers can name what they want to do next.
5. The clock. Load a save with the last visit a month ago, and one with it in the future.
6. More to discover, counted against how fast testers use it up.

## In VR

A small room at hand height suits VR well. Let objects rest wherever they are placed and keep dropped items easy to pick up without bending to the floor.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Crafting A Tiny Open World: A Short Hike Postmortem](https://www.youtube.com/watch?v=ZW8gWgpptI8) (Adam Robinson-Yu, 2020, 15:19 the feathers and the summit, 19:08 to 25:16 guiding players, 29:52 setting a relaxed mood). Shows how a small world gives direction without pressure.
- [Cozy Games](https://lostgarden.com/2018/01/24/cozy-games/) (Daniel Cook and a Project Horseshoe workgroup, 2018, the sections What is Cozy? and Negating Coziness). Gives designers a working definition and a list of what destroys the mood.
- [How 'Wanderstop' Devs Ivy Road Create Friction in 'a Mundanity Simulator'](https://escapistmagazine.com/how-wanderstop-devs-ivy-road-create-friction-in-a-mundanity-simulator) (The Escapist, 2025, the section Creating Friction in Wanderstop). The makers explain what they used for friction once time pressure was off the table.
- [Indie Developer Interview: Spry Fox](https://the-avocado.org/2021/11/05/indie-developer-interview-spry-fox/) (The Avocado, 2021, the question about logging back in after an absence). A studio states why a real-time game should not punish a break.
- [Embodying coziness in Here Comes Niko!, a 3D platformer for tired people](https://gamedeveloper.com/design/embodying-coziness-in-i-here-comes-niko-i-a-3d-platformer-for-tired-people-) (Game Developer, the answers on removing damage and on pacing quests). Honest about what went missing with combat and about offering too much.
- [Animal Crossing: New Horizons developers think playing without time travel is the best in the long run](https://gamesradar.com/animal-crossing-new-horizons-developers-think-playing-without-time-travels-best-in-the-long-run) (GamesRadar+, 2020, the quotes from Kyogoku and Nogami). How Nintendo thinks about a real-time clock that players can change.
