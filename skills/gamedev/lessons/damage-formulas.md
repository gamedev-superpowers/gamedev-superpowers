# Damage formulas and armor

Also called: armor formula, damage reduction, armor penetration, diminishing returns armor, damage mitigation, defense stat, flat vs percent reduction, damage calculation, UGameplayEffectExecutionCalculation, effective health, armor scaling.

Subtract, divide or curve: armor math decides who survives. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/damage-formulas/

## Symptoms

- some enemies take 0 damage from fast weapons
- stacking defensive items makes a character immortal
- players say armor is useless past a point (they are reading the percentage, not effective HP)
- tooltips show different numbers from what is dealt
- one stat dominates every build

## Use it when

Any game with health and defensive stats: RPGs, action games, MOBAs, shooters with armor. Flat subtraction suits games with few, large, readable numbers (board-game-like tactics). Curved reduction suits games with wide stat ranges and many sources of armor.

## Not when

Don't use the armor / (armor + K) curve in a game with a few large, readable numbers (board-game tactics, small-stat RPGs) where players do the maths in their heads; flat subtraction reads better there. Don't add penetration, several multiplier stages and a long operation order when there is one damage type and one armor stat. Don't choose K before you know typical mid-game armor. If you already use GAS or another damage framework, plug the formula into its existing calculation rather than adding a second calculator.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Hits to kill: what the player feels, whatever the formula says.
- Enemy health and defense: high values make weapons feel blunt.
- Enemy behavior: blocking, aggression and mixed groups add difficulty without more health.
- Spread of player power: how far apart the weakest and strongest builds are at one point of the game.
- Order of modifiers: adding or multiplying bonuses decides whether builds explode.
- Critical hits and randomness: change how reliable the number of hits is.
- Feedback: hit reaction, sound and a health bar change how long the same fight feels.
- Fire rate and healing: damage and defense mean little without time.

## Shipping bar

What a shipped version does that a first working version leaves out: Ghost of Tsushima balances by hits to kill rather than by raw numbers. The team dropped enemy levels and extra health layers after they made the sword feel blunt, and kept normal fights around three to six hits. It charted that count for players who had done little, average or a lot of the optional content, and checked the charts in playtests. Difficulty settings raise enemy damage and aggression but never enemy health or stagger.

Signs of the first-try version, to look for in a render or a run:
- Harder modes only add enemy health
- The formula is tested, but nobody has a table of hits to kill for each stage
- An upgrade adds damage and the number of hits stays the same
- A player who skips side content meets enemies that take twice as many hits

From [Honoring the Blade: Lethality and Combat Balance in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=dKS2kaI3aXE).

## Targets and checks

Unit test a table of inputs: armor equal to K gives exactly 50% reduction, armor 0 gives full damage, and huge armor still gives at least the minimum clamp. Assert effective HP equals HP × (1 + armor / K) at several armor values. Sweep raw damage 1 to 10,000 against armor 0 to 10 × K and check damage taken rises with raw damage and falls with armor. Stack two 50% reductions and expect 75%. Call the tooltip function and the real damage path on 100 random inputs and assert the results match.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use damageTaken = rawDamage * K / (K + max(0, armor - penetration)) with K equal to the armor a typical character wears in mid-game, which gives 50% reduction there. Apply other reductions multiplicatively. Clamp final damage to a minimum (e.g. 1 or 5% of raw) so nothing becomes immune. Show effective HP in the UI or dev tools and balance defenses by effective HP per cost. Keep the order of operations fixed and documented: raw damage, crit, attacker multipliers, armor, defender multipliers, flat reductions, minimum clamp.

- **Unity:** One static DamageCalculator used by every source; numbers from ScriptableObjects; unit tests that check expected outputs for a table of inputs.
- **Unreal:** UGameplayEffectExecutionCalculation in GAS for damage (captures attacker and target attributes), with a Damage meta-attribute applied in PostGameplayEffectExecute.
- **Godot:** A DamageInfo Resource or Dictionary passed through a single autoload or static function; Health nodes apply the result and emit signals.

## Traps

Linear percentage reduction that can reach 100%. Flat subtraction with a wide range of hit sizes, making fast weapons useless against armor. Additive stacking of reductions, so combined items make players immune. Undocumented operation order that differs between systems, so tooltips lie. Showing percentage reduction alone, which makes players think armor has steeply diminishing returns when its value in effective HP is constant. No minimum damage clamp.

## In VR

Physics-based melee and shooting in VR (on Quest/standalone, PC VR and PSVR2) produce hit strengths from swing speed and hit location, so damage inputs vary much more than button-press damage. Clamp and curve velocity-based damage, keep a minimum, and be careful with flat subtraction, which can make light but valid swings do nothing.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Simplest Non-Problematic Damage Formula](https://tung.github.io/posts/simplest-non-problematic-damage-formula/) (Tung (Tung's Word Box), 2022). Starts from attack minus defense, shows where it breaks, and arrives at the ratio that never reaches zero. A five-minute read.
- [Level 2: Numeric Relationships](https://gamebalanceconcepts.wordpress.com/2010/07/14/level-2-numeric-relationships/) (Ian Schreiber, 2010). Comparing items by the HP they save, plus linear vs diminishing-returns relationships.
- [Level 3: Transitive Mechanics and Cost Curves](https://gamebalanceconcepts.wordpress.com/2010/07/21/level-3-transitive-mechanics-and-cost-curves/) (Ian Schreiber, 2010). Putting a defense stat on the same cost curve as offense.
- [Diablo 3 Damage Reduction Explained](https://maxroll.gg/d3/resources/damage-reduction-explained) (Northwar, 2020). A worked shipped example: multiplicative stacking of reduction sources and toughness as effective HP.
- [GASDocumentation: Gameplay Effect Execution Calculation](https://github.com/tranek/GASDocumentation#concepts-ge-ec) (Dan Kestranek (tranek), 2019). How damage is computed in Unreal's GAS with an execution calculation that reads attacker and target attributes.
- [Game Balance](https://www.routledge.com/Game-Balance/Schreiber-Romero/p/book/9781498799577) (Ian Schreiber, Brenda Romero, 2021, Chapter 10, Combat). Combat math in full: how attack, defense and hit points trade against each other.
- [Honoring the Blade: Lethality and Combat Balance in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=dKS2kaI3aXE) (Theodore Fishman (Sucker Punch), 2021, Minutes 2 to 7 on what failed, 12 to 17 on the charts and the difficulty settings). Damage planned as a range of hits to kill, and tested against real players.

Shipped games:

- **Clash Royale**: Let levels scale only damage and hit points so interactions hold, give every card a moment and a counter, change old cards by small stat steps about monthly, and judge them by use rate, win rate and your own play. [Balancing Cards in Clash Royale](https://www.youtube.com/watch?v=bHLQQh8Ctu4)
