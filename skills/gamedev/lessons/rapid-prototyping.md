# Rapid graybox prototyping

Also called: graybox, greybox, blockout, whitebox, paper prototype, prototype first, find the fun, core loop prototype, throwaway prototype, gray boxing, Modeling Mode, CSG blockout.

Find the fun before polishing the art. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/rapid-prototyping/

## Symptoms

- Weeks of art spent on a dull core loop
- Team refuses to cut an unfun feature
- First playtest happens right before milestone

## Use it when

Every new game concept, major gameplay pillar, boss fight, movement controller or level gimmick — before production art, audio or narrative lock it in.

## Not when

Don't graybox a mechanic that is a known quantity (a standard jump, an inventory) or a question that only real content can answer, such as the emotional tone of a story or a 50-hour progression. It also doesn't suit a team already in late production. Never let the prototype grow into the shipped code; its job is to be thrown away.

## Targets and checks

Before you start, write one fun question and a kill criterion, for example 'at least 2 of 3 new players restart the level on their own'. Timebox it: the commit history should span 3 days or less and the project should hold no imported art. Playtest with 3 people who did not build it and log time to first success, number of retries and how long each session lasts before they stop. Decide cut or iterate from those numbers and not from your own feeling. You cannot play the part of a new player. Prepare the build and the questions, and ask the person you work for to run the test.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Timebox every new mechanic prototype to 1–3 days using untextured primitives, zero menus, and hot-reloadable tuning values; define one falsifiable fun question beforehand; playtest with 2–3 people who did not build it; and either cut it or iterate on the core loop before commissioning a single final art asset.

- **Unity:** Block out levels with ProBuilder and drive tuning numbers from ScriptableObjects so values edit live in Play Mode.
- **Unreal:** Prototype rules rapidly in Blueprints with Modeling Mode grayboxes and Data Assets before moving hot loops to C++.
- **Godot:** Block out rooms with CSG nodes and expose `@export` variables or Custom Resources for live tuning.

## Traps

Polishing shaders, UI or lore during week one so nobody dares cut a dull mechanic. Testing only with yourself (you already know the timing). Skipping the kill criteria and dragging a mediocre prototype straight into full production.

## In VR

Graybox directly inside the headset from day one — flat-screen scale, reach and sightlines rarely translate accurately to VR.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How to Prototype a Game in Under 7 Days](https://www.gamedeveloper.com/game-platforms/how-to-prototype-a-game-in-under-7-days) (Kyle Gray, Kyle Gabler, Shalin Shodhan, Matt Kucic, 2005). Four students made more than 50 games in one semester, each in under a week. What they learned about setup, dead ends and why polish cannot save a dull idea.
- [Game Design Workshop: A Playcentric Approach to Creating Innovative Games, 4th ed.](https://www.gamedesignworkshop.com/) (Tracy Fullerton, 2018, Chapters 7 & 8, Prototyping & Digital Prototyping). Step-by-step workflow for paper and graybox prototypes focused on testing one core question fast.
- [The psychology of sunk cost](https://doi.org/10.1016/0749-5978(85)90049-4) (Hal R. Arkes, Catherine Blumer, 1985, Experiments 1–3). Explains the cognitive bias that makes polished assets emotionally impossible to discard.
- [Designing Games: A Guide to Engineering Experiences](https://tynansylvester.com/book/) (Tynan Sylvester, 2013, Part Three, on the process of design). How far ahead to plan when nobody knows yet whether the idea works, and how to iterate with the right people.
- [Spelunky](https://bossfightbooks.com/products/spelunky-by-derek-yu) (Derek Yu, 2016, The pages on the first, free version). Derek Yu on how a small, rough game became Spelunky, told by the person who made it.

Shipped games:

- **The Legend of Zelda: Breath of the Wild**: Nintendo tested the idea in a prototype that looks like the first Zelda but ran on a 3D engine with the new physics and chemistry. The chemistry engine has three rules: elements such as fire, water and wind change materials, elements change each other, and materials never change one another. [Breaking Conventions with The Legend of Zelda: Breath of the Wild](https://www.gdcvault.com/play/1024562/Breaking-Conventions-with-The-Legend)
- **Noita**: Simulating every pixel as a physical material (oil, fire, acid, gunpowder, water) turned tiny cellular rules into wild emergent combat, and updating only the parts of each chunk that changed keeps it affordable. [Exploring the Tech and Design of Noita](https://www.gdcvault.com/play/1025695/Exploring-the-Tech-and-Design)
- **Skyrim**: Two artists made seven kits whose pieces fit a shared grid footprint, and eight level designers snapped them into well over 400 interiors. Each kit is proved with crude pieces first, while a designer tries to break it. Free pillars, boulders and archways then hide the right angles. [Skyrim's Modular Approach to Level Design](http://blog.joelburgess.com/2013/04/skyrims-modular-level-design-gdc-2013.html)
- **Spelunky**: Walls can be broken, so the generator may leave places closed off. New monsters attack from directions the old ones do not, so pairs seem to cooperate, and items, monsters and shopkeepers follow simple rules that collide into stories nobody scripted. [Spelunky](https://bossfightbooks.com/products/spelunky-by-derek-yu)
- **Super Mario Bros.**: Arrange the space so that a player who panics still gets the good thing and learns from the result. [Iwata Asks: Letting Everyone Know It Was A Good Mushroom](https://iwataasks.nintendo.com/interviews/wii/nsmb/0/3)
- **FTL: Faster Than Light**: Hold one target feeling, build the simplest version of each idea and cut whatever does not serve it, even space combat's ship movement. ['FTL: Faster Than Light' Postmortem: Designing Without a Pitch](https://www.youtube.com/watch?v=P4Um97AUqp4)
- **Hearthstone**: Remove each rule and check whether depth goes with it: cut phases, resource cards and tapping, keep summoning sickness, and add one cheap class power to restore choices. [Hearthstone: 10 Bits Of Design Wisdom](https://www.youtube.com/watch?v=pyjDMPTgxxk)
- **Astro Bot Rescue Mission**: The player's head was the only camera. The viewpoint followed the robot from 1.1 m away at one fixed speed of 1 m/s, and levels were built to make players lean, look up and look down. [Making of ASTRO BOT Rescue Mission: Reinventing Platformers for VR](https://www.youtube.com/watch?v=V4rq3vMxgQ0)
- **Super Mario Bros. Wonder**: Nintendo let the course itself transform, gathered ideas on sticky notes from the whole team, worked out what the good ones shared, and prototyped those in groups that mixed every craft. [2D and Tomorrow: How the Devs of ‘Super Mario Bros. Wonder’ Find Joy in Making Side-Scrolling Games](https://www.youtube.com/watch?v=DLyW2rmVukk)
- **Rayman Legends**: Give designers editable geometry that already wears the final art and updates while the game runs, and let artists work in a separate layer of the same level. [Rayman Legends: The Design Process Within the UbiArt Framework](https://www.youtube.com/watch?v=WFu1utKAZ18)
- **Titanfall 2**: Before designing the sequel's levels, designers built small playable prototypes, each with a skill test, and showed them weekly, failures included. Levels drew on that library. [Designing Unforgettable Titanfall Single Player Levels with Action Blocks](https://www.youtube.com/watch?v=CkHGuHd9BgU)
- **Gunpoint**: Rank features by value for the work they cost, give an uncertain one about a day to find out what it takes, keep a list in order of importance, and ship when what is left matters little. [Lessons Learned Making Gunpoint Quickly Without Going Mad](https://www.youtube.com/watch?v=aXTOUnzNo64)
