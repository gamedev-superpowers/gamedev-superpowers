# Systemic toys & emergence

Also called: systemic design, emergence, emergent gameplay, immersive sim, chemistry engine, Breath of the Wild physics, elemental interactions, interaction matrix, multiplicative gameplay, sandbox systems, gameplay tags for materials.

Simple overlapping rules create stories you never scripted. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/emergent-play-systems/

## Symptoms

- Puzzles have only one rigid solution
- Players complain props feel decorative
- Every interaction requires bespoke level scripting

## Use it when

Immersive sims, roguelikes, sandboxes, action-adventures, survival craft and puzzle games where player creativity and replayability are the heart of the experience.

## Not when

Don't build a systemic interaction matrix for a linear, authored or short game, or for a one-off puzzle where a scripted solution is enough. With fewer than about 3 material tags or 10 interactive objects the rules never multiply into anything. Online games also pay a sync cost for chain reactions, and a solo developer should cap the first version at 4 tags and 8 rules.

## Targets and checks

Write a test that loops over every pair of tags (N tags give N x N pairs) and asserts each has a defined result, even if the result is 'nothing', and that none throws. Stress the chain reactions: ignite a field of 500 flammable objects and assert the reaction ends within a bounded number of ticks and frame time stays under 16.6 ms. In a playtest, ask players to predict the result before trying it (aim for 80% correct) and count how many different solutions they find for one puzzle (at least 3). You cannot play the part of a new player. Prepare the build and the questions, and ask the person you work for to run the test.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define 4–6 reusable world tags/materials (for example Wood, Water, Metal, Fire, Electricity, Wind), write a compact interaction matrix where every pair has a visible, consistent rule, apply those rules uniformly to player tools, enemies and environment props alike, and build puzzles with a goal rather than a single hardcoded solution. Let reactions spread through a queue with a limit per step, and give each object a state it can enter only once, such as burnt out, so a chain always ends.

- **Unity:** Tag materials with ScriptableObject descriptors and resolve stimuli through a small central interaction matrix or interface.
- **Unreal:** Use Gameplay Tags (Material.Wood, Stimulus.Fire) with a Data Table or Gameplay Ability System to drive uniform reactions.
- **Godot:** Attach a small MaterialRules Resource or group tags (`flammable`, `conductive`) that react to Area2D/Area3D stimulus events.

## Traps

Special-casing boss rooms so systemic rules suddenly stop working when players try clever tricks. Adding 30 overlapping systems with opaque rules so outcomes feel random instead of learnable. Forgetting visual and audio feedback (smoke, sparks, sizzle) that explains why a chain reaction happened.

## In VR

Players in VR instinctively try touching, burning, throwing and stacking every object they see — consistent systemic physics pay off twice as much in headsets.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Breaking Conventions with The Legend of Zelda: Breath of the Wild](https://www.youtube.com/watch?v=QyMsF31NdNc) (Hidemaro Fujibayashi, Satoru Takizawa, Takuhiro Dohta, 2017, Multiplicative gameplay & the Chemistry Engine). Nintendo's walkthrough of 2D prototyping and how a small table of material/element rules powered emergent play.
- [Rules of Play: Game Design Fundamentals](https://mitpress.mit.edu/9780262240451/rules-of-play/) (Katie Salen, Eric Zimmerman, 2003, Chapter 14, Games as Emergent Systems). Foundational analysis of how simple coupled rules generate rich complexity without scripted bloat.
- [Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being](https://doi.org/10.1037/0003-066X.55.1.68) (Richard M. Ryan, Edward L. Deci, 2000, Autonomy and competence). Psychological grounding for why player-invented solutions create deeper motivation than linear triggers.
- [Spelunky](https://bossfightbooks.com/products/spelunky-by-derek-yu) (Derek Yu, 2016, The pages on random levels and how their parts meet). How traps, shopkeepers and breakable ground make a different story in every run.

Shipped games:

- **The Legend of Zelda: Breath of the Wild**: Nintendo tested the idea in a prototype that looks like the first Zelda but ran on a 3D engine with the new physics and chemistry. The chemistry engine has three rules: elements such as fire, water and wind change materials, elements change each other, and materials never change one another. [Breaking Conventions with The Legend of Zelda: Breath of the Wild](https://www.gdcvault.com/play/1024562/Breaking-Conventions-with-The-Legend)
- **Noita**: Simulating every pixel as a physical material (oil, fire, acid, gunpowder, water) turned tiny cellular rules into wild emergent combat, and updating only the parts of each chunk that changed keeps it affordable. [Exploring the Tech and Design of Noita](https://www.gdcvault.com/play/1025695/Exploring-the-Tech-and-Design)
- **Spelunky**: Walls can be broken, so the generator may leave places closed off. New monsters attack from directions the old ones do not, so pairs seem to cooperate, and items, monsters and shopkeepers follow simple rules that collide into stories nobody scripted. [Spelunky](https://bossfightbooks.com/products/spelunky-by-derek-yu)
- **Dwarf Fortress**: Model the basic causes, such as rainfall, drainage and liquid on feet, and let the things players name arise from them. [Simulation Principles from Dwarf Fortress](http://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter41_Simulation_Principles_from_Dwarf_Fortress.pdf)
- **The Legend of Zelda: Tears of the Kingdom**: Drive every object with the same physics, give players parts with real joints, and let sound follow the motion. [Tunes of the Kingdom: Evolving Physics and Sounds for 'The Legend of Zelda: Tears of the Kingdom'](https://www.youtube.com/watch?v=N-dPDsLTrTE)
- **Baba Is You**: Re-read the whole level in passes whenever words change, give overriding rules a fixed priority, and design levels so players do not need to know the deep ordering. [Reading the Rules of Baba Is You](https://www.youtube.com/watch?v=Jf5O8S5GiOo)
- **Opus Magnum**: Give a small toolset, an open task and unlimited room, so any working machine passes, then offer cost, cycles and area to players who want to improve. [Open-Ended Puzzle Design at Zachtronics](https://www.youtube.com/watch?v=U4uH1ynH3Rs)
- **Deus Ex**: Designers planned a skill path, an action path and a character interaction path past problems by hand. Early playable missions showed which game systems were dull and what to cut. [Postmortem: Ion Storm's Deus Ex](https://www.gamedeveloper.com/design/postmortem-ion-storm-s-i-deus-ex-i-)
- **SpaceChem**: Give a set of tools that combine, a precise goal and an empty space, check that each goal is different, and show players histograms of how others did instead of a leaderboard. [Ahead of the Curve: The SpaceChem Postmortem](https://www.youtube.com/watch?v=lH7gL3ivgFA)
- **Ultima Online**: Tag objects with resources and let creatures want them; but creature searches, pathfinding and every closed supply of resources have to survive real player counts and hoarding. [Classic Game Postmortem: Ultima Online](https://www.youtube.com/watch?v=lnnsDi7Sxq0)
