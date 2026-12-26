# Small mixed teams: the Cabal

Also called: Cabal, cross-functional team, multidisciplinary team, pod, cell, strike team, Conway's law.

Design with the people who will build it in the room. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/small-mixed-teams/

## Symptoms

- a design arrives that cannot be built as written
- work waits in a queue for another discipline
- two parts of the game behave differently for no reason
- only one person knows why a system is the way it is

## Use it when

Use it for work that needs several crafts to agree: a new enemy, a weapon, a level, the first hour of the game. For a change that one person can make and show in an hour, just make it.

## Not when

Do not set up a group for a change one person can make and show in an hour, and do not split a small team into silos with teams of their own.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- who is in the room: a builder from every area the work touches
- size of the group
- how often it meets and how long it lives
- who writes and keeps the design
- who looks across several groups
- rotation: how knowledge spreads to the rest of the team

## Shipping bar

What a shipped version does that a first working version leaves out: A builder from every area the design touches, decisions written down by a named person, members building their own parts, and outside players watched without help.

Signs of the first-try version, to look for in a render or a run:
- only designers attend
- the decisions live in people's heads
- nobody outside the group has played it
- the finished design is handed to others to build

From [The Cabal: Valve's Design Process For Creating Half-Life](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-).

## Targets and checks

For each decision, name who builds it and confirm that person was asked. After two weeks, check that the decisions are written in one place and that someone outside the group has played the result.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For a feature that crosses disciplines, collect the limits of each one before designing: what the code can do, what art and animation can afford, what levels need, what sound and writing add. Ask the people who will build each part, name one person to record decisions and plan a playtest with an outsider. With several teams, name who owns what crosses them.

- **Unity:** Let people work side by side with additive multi-scene editing and Prefabs, and merge scene and Prefab files with UnityYAMLMerge.
- **Unreal:** Use One File Per Actor so people editing the same level do not overwrite one shared map file.
- **Godot:** Give each system its own scene and instance it into the level, so that people change different files.

## Traps

Filling the room with reviewers instead of people who will build the thing. Meeting without anyone playing the result. Deciding things and not writing them down. Forcing everyone into group design when some people do not work well that way. Running several small teams with nobody looking across them.

## In VR

Put someone who wears the headset every day in the group: comfort problems come from design, code and art together.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Cabal: Valve's Design Process For Creating Half-Life](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-) (Ken Birdwell, 1999). The first-hand account: who was in the group, how often it met, how it playtested and what went wrong.
- [Valve's Design Process for Creating Half-Life 2](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf) (David Speyrer, Brian Jacobson, 2006). How the sequel split design among small teams, with groups for the problems that crossed them.
- [Valve's Design Process for Creating Half-Life 2 (session summary)](https://www.gdcvault.com/play/1013450/) (David Speyrer, Brian Jacobson). Summary of the same talk: the six teams of the sequel and the cost of depending on one another.
- [Handbook for New Employees](https://media.steampowered.com/apps/valve/Valve_Handbook_LowRes.pdf) (Valve, 2012). Cabals as Valve described them later: temporary, mixed, self-organised project teams.
- [10 Learnings from 10 Years](https://supercell.com/en/news/10-learnings-10-years/7436/) (Supercell). Lessons on small teams from the studio behind Clash of Clans.
- [Quality is worth killing for: Supercell's ruthless approach to production](https://www.gamedeveloper.com/business/quality-is-worth-killing-for-supercell-s-ruthless-approach-to-production) (Game Developer). How small teams at Supercell decide for themselves when to stop a game.
- [How do committees invent?](https://blog.acolyer.org/2019/12/13/how-do-committees-invent/) (Adrian Colyer, 2019). A readable summary of the 1968 paper behind Conway's law.

Shipped games:

- **Half-Life 2 (2004)**: Small groups of designers and programmers built 15 minutes of rough play at a time in plain orange maps, watched outside testers without helping them, and let each playtest set the next week's work. Art came after a level had tested well. [Valve's Design Process for Creating Half-Life 2](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf)
