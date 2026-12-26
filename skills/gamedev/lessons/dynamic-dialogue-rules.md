# Dynamic dialogue rules

Also called: contextual dialogue, barks, response rules, fuzzy pattern matching, facts and criteria, specificity, salience, dynamic dialogue, Left 4 Dead, Elan Ruskin.

Thousands of barks and no forest of ifs: the most specific rule wins. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dynamic-dialogue-rules/

## Symptoms

- characters repeat the same barks
- NPC lines ignore what is happening
- bark system is a giant if else
- companions feel unaware
- two characters talk over each other
- dialogue plays after the situation changed
- writers cannot add new contextual lines

## Use it when

Use rules for speech and reactions that answer the game: combat barks, companion remarks, commentators, townspeople who remember you. The same matcher can pick animations or other responses. Do not use it for a conversation the player steers through choices; a dialogue script shows that far better.

## Not when

Do not build this for a handful of barks: a list with a cooldown is enough. Do not let rules call arbitrary code to test criteria before measuring a need. Do not add spatial trees over criteria; partition first. Do not use it for player-driven conversation trees.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Facts offered to the query: a writer cannot react to what is not there
- Number of rules per situation: variety
- Memory and cooldowns: repetition
- Priority and overlap rules in audio: who is heard
- Trigger frequency: how often characters look for something to say
- Recording variations per line
- Bucketing keys: lookup time

## Shipping bar

What a shipped version does that a first working version leaves out: Queries carry every fact available, so writers add special cases without code. The most specific passing rule wins with random choice among equals, responses hold several recorded takes, rules write memory with optional expiry, follow-ups are matched when a line ends so interruptions need no extra code, rules are partitioned for lookup, and debugging tools work while the game runs.

Signs of the first-try version, to look for in a render or a run:
- The same line for the same event every time
- A reply plays after the listener has been grabbed or left
- Adding a line for a new circumstance needs a programmer
- Nobody can say why a line did not play

From [AI-driven Dynamic Dialog through Fuzzy Pattern Matching](https://cdn.fastly.steamstatic.com/apps/valve/2012/GDC2012_Ruskin_Elan_DynamicDialog.pdf).

## Targets and checks

Unit-test that a more specific rule beats a general one, a missing fact rejects and equal scores all occur over many seeds. Run a long bot playthrough and report rules never fired and the most repeated lines. Interrupt a two-character exchange by changing a fact between lines: the reply must not play. Time the worst bucket on the slowest target and keep it inside the frame's audio budget. Save, load and confirm used rules stay used.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement a rule matcher. A query is a set of named facts gathered from the event, the speaker, the speaker's memory and the world; walk those sources without copying them. A rule has criteria over facts, each stored as an inclusive interval (intern strings to integers), a response and optional memory writes, expiry and follow-up. All criteria must pass and a missing fact fails. Return the passing rule with the most criteria, random among ties from a seeded generator. Bucket rules by speaker and concept, sort each bucket by criteria count and stop at the first lower count after a match. Reject unknown fact names at load. Dispatch follow-ups when the line ends and match them against facts at that time. Keep lines as IDs, separate priority and cooldown for audio overlap, and provide a query log that names the failing criterion of every candidate.

- **Unity:** Rules as ScriptableObject data loaded into the dictionary of buckets; Yarn Spinner node groups with a custom saliency strategy if the lines already live in Yarn. Play voice on an AudioSource per speaker.
- **Unreal:** Rules in Data Tables imported from CSV so writers can work in a spreadsheet; Gameplay Tags for concepts and state. Keep the matcher in a subsystem.
- **Godot:** Rules as Resource files or a loaded table, StringName for fact keys and values, the matcher in an autoload and one AudioStreamPlayer3D per speaker.

## Traps

Letting programmers decide which moments may have lines, so writers only fill in blanks. No memory, so a joke repeats all night. No general line, so a situation gets silence. A misspelled fact that makes a rule never match. Choosing the follow-up when the first line starts instead of when it ends. Letting barks talk over each other because nothing records that someone is speaking.

## In VR

Lines should come from the speaker's position so the player can tell who spoke, and a companion should not talk just because the player looked away and back.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [AI-driven Dynamic Dialog through Fuzzy Pattern Matching](https://cdn.fastly.steamstatic.com/apps/valve/2012/GDC2012_Ruskin_Elan_DynamicDialog.pdf) (Elan Ruskin, 2012). The system behind Left 4 Dead's chatter, from the data model to the optimizations and the tools writers used.
- [Beyond Branching: Quality-Based, Salience-Based, and Waypoint Narrative Structures](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/) (Emily Short, 2016). Where picking the most applicable line sits among narrative structures.
- [Sketching a Map of the Storylets Design Space](https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf) (Max Kreminski, Noah Wardrip-Fruin, 2018). Compares salience with other ways to choose content by its conditions.
- [Saliency](https://docs.yarnspinner.dev/write-yarn-scripts/advanced-scripting/saliency) (Yarn Spinner). A shipping library's version of scoring candidates, including preferring what was seen least recently.
- [Do You Copy? Dialog System and Tools in 'Firewatch'](https://gdcvault.com/play/1024000/Do-You-Copy-Dialog-System) (William Armstrong, Patrick Ewing, 2017). Another studio's answer to interruptible speech that grew out of barks.

Shipped games:

- **Firewatch**: Fire events from gameplay, keep what happened as facts on blackboards, give each response a list of required facts, and take the matching one with the most requirements, with a manual priority for the exceptions. [Do You Copy? Dialog System and Tools in Firewatch](https://www.youtube.com/watch?v=wj-2vbiyHnI)
- **Firewatch**: Cut the story into days, treat whatever the player does as part of it, and have characters react to talk and to physical actions, so that paths the designers cannot block still make sense. [Interactive Story Without Challenge Mechanics: The Design of Firewatch](https://www.youtube.com/watch?v=RVFyRV43Ei8)
- **Hades**: Give every story event its own requirements, sort events into priority tiers so critical news beats small talk, pick at random inside what qualifies, and play through a whole bark table before any line comes back. [Breathing Life into Greek Myth: The Dialogue of 'Hades'](https://www.youtube.com/watch?v=m5KJSAj4afg)
- **Heaven's Vault**: Cut actions and lines into small pieces that each state what they need and what makes them redundant, track everything the player knows, group the pieces by scope, and generate clues on demand to steer the next location. [Heaven's Vault: Creating a Dynamic Detective Story](https://www.youtube.com/watch?v=o02uJ-ktCuk)
