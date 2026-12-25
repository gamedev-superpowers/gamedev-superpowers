# Survival needs

Also called: survival game, hunger system, thirst meter, needs system, survival crafting, day night cycle, base building, food spoilage, stamina and warmth, gathering loop.

A hunger bar is a reason to leave, until it turns into a chore. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/survival-needs/

## Symptoms

- hunger feels like a chore
- I spend all my time looking for food
- players ignore the hunger bar
- players starve before they understand the game
- nobody leaves the base
- players just wait out the night
- my survival game has nothing to do after the first hours
- too many meters to keep track of
- once you have a farm there is no tension

## Use it when

When the world is the content and players need a first reason to walk into it, and a reason to come back. It suits exploration, crafting and co-op camps. If the story or the fights already say where to go, a hunger bar is one more thing to babysit: give food as a bonus, or leave it out. In a short match or a puzzle it only adds a timer.

## Not when

Don't add needs to a game whose goals already move the player. Don't fix a chore by only slowing the drain if the trip stays the same every time. Don't kill the player for a meter without warning. Don't reward mere time survived if hiding achieves it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- drain rate: how often the player must act
- penalty for an empty meter: how much the clock bites
- distance to food: how far a need pushes
- value of cooked and stored food: whether preparing pays
- spoilage: whether hoarding ends the pressure
- night danger: when it is worth being out
- base comforts and storage: why home matters
- automation: when the chore retires
- goals beyond staying alive: why leave once fed
- warnings and readability: whether a death was avoidable
- rewards offered: whether hiding is the best play

## Targets and checks

Log for each session: time of every meal, trips taken for food, deaths by need, and distance from base over time. A new player should meet the first warning after they have seen where food is. Count trips that reach a new place and trips that repeat. Check that by mid game the first need takes a small share of the time. Watch what players do at night: acting, or waiting. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build in this order. A small map with a safe spot and food that is found away from it. One meter with three stages: fine, weakened with a clear warning, then slow health loss. The first warning comes in daylight, and an empty meter leaves about 3 minutes to act. Eating, then cooking that makes a trip worth more than raw food. A day and night cycle of about 8 minutes as a starting value, where night changes what is safe. A base that stores, lights and shortens the chore. A farm, trap or machine that retires the first need by mid game. A new resource farther out that becomes the next reason to travel. Add a second meter only when it sends the player somewhere the first does not.

- **Unity:** Needs as data in ScriptableObjects ticked from one manager with Time.deltaTime; day length drives the directional light; save the meter values and world time together.
- **Unreal:** A needs component with attributes, or Gameplay Effects with a periodic drain in the Gameplay Ability System; drive the sun from one time-of-day actor.
- **Godot:** A Resource per need and one node that drains them in _process; a Timer or your own clock for day and night, animating a DirectionalLight3D or CanvasModulate.

## Traps

Meters that drain so fast that nobody gets further than the nearest bush. Five bars that all ask for the same thing. Death from a need the player was never warned about. A single food source next to the bed. No way to automate or outgrow the chore. A night with nothing to do but wait for morning. A goal that rewards sitting still.

## Build it in this order

1. A safe spot, and food you have to walk to. Done when the walk shows a tester something they want to go back for.
2. One meter with a warning. Done when new players eat before they lose health.
3. Day and night. Done when testers turn back at dusk without being told.
4. A base that stores, lights and cooks. Done when testers have something to do there at night.
5. A farm or a trap that takes over the first need.
6. The next thing they want, farther out. Done when a fed player still leaves.

## In VR

Eating and drinking with the hands is pleasant the first times and slow by the hundredth, so give a quick way as well. Put warnings in sound and on the body, not in a HUD stuck to the face.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Design of Subnautica](https://www.youtube.com/watch?v=7R-x9NSBS2Y) (Charlie Cleveland (Unknown Worlds), 2019, Minutes 30 to 32). How hunger and thirst arrived late and ended up as training wheels that the player grows out of.
- [Intrinsic vs. Extrinsic rewards](https://support.klei.com/hc/en-us/articles/360035456011-Intrinsic-vs-Extrinsic-rewards) (Jamie Cheng and Kevin Forbes (Klei Entertainment), 2012). How quests turned Don't Starve's survival into hoarding and waiting.
- [Game-Wisdom's Don't Starve Interview](https://game-wisdom.com/?p=3185) (Game-Wisdom, with Kevin Forbes (Klei), 2013). Early, mid and late game of a survival game, and what to do when self-sufficiency comes too easily.
- [Valheim developer says Zelda and Skyrim were bigger influences than survival games](https://www.pcgamer.com/valheim-developer-says-zelda-and-skyrim-were-bigger-influences-than-survival-games) (PC Gamer, interview with Henrik Törnqvist (Iron Gate), 2021). Why Iron Gate made food a bonus and let bosses set the direction.
- [Deathsquitoes rule and are cool: Valheim's journey](https://widgets.sportskeeda.com/esports/news-the-story-deathsquitoes-rule-cool-valheim-s-journey-robin-eyre-art-director-creative-lead-sportskeeda-exclusive) (Sportskeeda, interview with Robin Eyre (Iron Gate)). The same choice from Valheim's art director: reward eating instead of punishing hunger.
- [Abiotic Factor interview: survival as immersive sim](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-interview-survival-immersive-sim/) (PC Gamer, interview with Geoff Keene (Deep Field)). A team that kept needs infrequent and rewarded looking after yourself.
