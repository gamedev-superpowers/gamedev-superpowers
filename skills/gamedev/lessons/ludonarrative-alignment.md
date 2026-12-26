# Ludonarrative alignment

Also called: ludonarrative dissonance, ludonarrative harmony, theme, mechanics as metaphor, verbs, reward, morality system, player character.

What the buttons do is part of the story, whether you meant it or not. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ludonarrative-alignment/

## Symptoms

- story says one thing and gameplay another
- ludonarrative dissonance
- players ignore the story
- the hero is nice in cutscenes and a killer in gameplay
- moral choices feel fake
- theme does not come through
- cutscenes and gameplay feel like two games

## Use it when

Check alignment early, while both the loop and the premise can still change, and again for every new reward. It matters most where the story asks the player to feel something about an act they perform. A light arcade game can live with a gap, and some games open one on purpose to make you uneasy.

## Not when

Do not patch a contradiction with more exposition. Do not punish players for doing what the only reward told them to do. Do not remove a fun verb before trying to change what it means or what it costs. Do not treat every gap as a bug: a deliberate one needs the story to notice it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What the rules pay for
- Which verbs exist and how they feel
- The protagonist and setting: fiction that makes the verbs believable
- Acknowledgement: characters who react to what the player actually did
- Control scheme: what the hands have to do
- How much happens in cutscenes against in play

## Targets and checks

Let testers play without cutscenes or text and ask what the game is about and who their character is: compare with the written theme. Log which rewards players chase and check none of the top three contradicts the story. List every achievement and ask whether the protagonist would be proud of it. After a change of rules, repeat the first test.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write the theme as one sentence about an action. Make a table of the player's main verbs and every reward and penalty (points, loot, progress, unlocks, achievements), and mark for each whether it supports, ignores or contradicts that sentence and the protagonist as written. For each contradiction choose one: change what is rewarded, change the verb, change the fiction around it, or keep it on purpose and have the story acknowledge it. Prefer a change of rules over added dialogue. Put the theme into the main loop before adding it to cutscenes. Keep reward values in data so they can be retuned after playtests.

- **Unity:** No engine feature decides this. Keep rewards, costs and resource values in ScriptableObjects so designers can change what the game pays for without code.
- **Unreal:** No engine feature decides this. Keep reward and cost values in Data Assets or Data Tables so they can be retuned per playtest.
- **Godot:** No engine feature decides this. Keep reward and cost values in Resource files that designers edit.

## Traps

Fixing the gap with a line of dialogue while the reward stays. Giving points, achievements or gear for what the story condemns. Taking control away for every moment that matters, so the player only watches the story's values. A morality meter that pays the best for choosing a side and sticking to it, whatever the situation asks. Assuming that players will ignore what the numbers tell them to do.

## In VR

Physical acts carry more weight when performed with the hands. Check that gestures you reward are ones the story would want the player to make, and avoid forcing the body into an act the player would refuse.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Ludonarrative Dissonance in Bioshock](http://web.archive.org/web/20201215090936/https://clicknothing.typepad.com/click_nothing/2007/10/ludonarrative-d.html) (Clint Hocking, 2007). The post that named the problem, with a close reading of one game by a designer who liked it.
- [Uncharted 2 & 4 Director Talks About "Solving" Ludonarrative Dissonance With The Last Of Us](https://gamespot.com/articles/uncharted-2-and-4-director-talks-about-solving-lud/1100-6472610/) (GameSpot, 2020). Bruce Straley on why the gap happened and how a change of setting closed part of it.
- [Papers, Please, Politics in Games, and the Growth of Indie Development: An Interview with Lucas Pope](https://reason.com/2013/09/26/papers-please-politics-in-games-and-the/) (Reason interview with Lucas Pope, 2013). A game whose pay rules are its argument, described by its author.
- [A Tale of One Game](https://giantbomb.com/articles/a-tale-of-one-game/1100-4736/) (Giant Bomb interview with Josef Fares, 2013). A control scheme designed together with the ending. It contains spoilers.
- [We Are Not Heroes: Contextualizing Violence Through Narrative](https://gdcvault.com/play/1017980/We-Are-Not-Heroes-Contextualizing) (Walt Williams, 2013). Spec Ops: The Line's lead writer on building story and choices around shooting.
- [MDA: A Formal Approach to Game Design and Game Research](https://users.cs.northwestern.edu/~hunicke/MDA.pdf) (Robin Hunicke, Marc LeBlanc, Robert Zubek, 2004). A frame for how rules turn into behavior and feeling, which is where the gap appears.

Shipped games:

- **Portal (2007)**: Portal was playtested from its first week, every week. Afterward testers told the story back, and what they had missed was mostly cut, or moved into the scenery. The companion cube came from testing too: players forgot a box, so GLaDOS talks about it, and burning it teaches the move that wins the last fight. [Integrating Narrative and Design: A Portal Post-Mortem](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf)
- **Papers, Please**: Make the dull action pleasant to do, tie pay to it, then add rules and people whose papers force a judgment. [Road to the IGF: Lucas Pope's Papers, Please](https://gamedeveloper.com/design/road-to-the-igf-lucas-pope-s-i-papers-please-i-)
- **80 Days**: Limit what the protagonist can do to other characters: give them their own goals, let them refuse help, and let the player still react, hold an opinion and care. [Forget Protagonists: Writing NPCs with Agency for 80 Days and Beyond](https://www.youtube.com/watch?v=FLtATD6CF0E)
