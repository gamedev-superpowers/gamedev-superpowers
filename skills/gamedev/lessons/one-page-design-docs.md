# One-page designs

Also called: one-page design, one-pager, design document, GDD, flow chart, design matrix, design wiki.

A design on one sheet that people read. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/one-page-design-docs/

## Symptoms

- teammates ask questions the design document already answers
- the document describes a version of the game that no longer exists
- people disagree about how two systems connect
- a system has been built with cases nobody designed

## Use it when

Use it for anything several people build together: a core loop, the states of a door, an economy, the plan of a level. A page is also a quick test of your own idea before you ask anyone to build it.

## Not when

Do not produce long generated design documents that nobody asked for. Do not show as decided what the team has not decided; list it as an open question.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- audience: what this reader needs in order to act
- form of the drawing: map, flow, grid or timeline
- what is left off the page
- size of the sheet and where it hangs
- how it stays current: date, owner and numbers taken from data

## Shipping bar

What a shipped version does that a first working version leaves out: One central drawing with notes beside what they explain, the important things drawn bigger, printed or put up where the team works, and marked up by the people who use it.

Signs of the first-try version, to look for in a render or a run:
- it is mostly paragraphs
- arrows cross and have to be traced with a finger
- no date or version
- only its author has opened it

From [One-Page Designs](https://www.stonetronix.com/gdc-2010/OnePageDesigns.ppt).

## Targets and checks

Give the page to someone who has not seen the design. Ask them to explain the system back and to name one case it does not cover. If they need you to explain it, redraw it. Check every number on the page against the game.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When a design needs to be shared, write one page, not a document: a title with date and version, one central diagram (flow, map, grid or timeline), short notes placed beside what they describe, and the open questions. Say who will read it and leave out what that reader does not need. In a repository, keep it next to the code and take its numbers from the game's data where you can.

- **Unity:** Keep the numbers a page talks about in ScriptableObject assets, and name the asset on the page instead of copying values that go stale.
- **Unreal:** Keep matrices and progression numbers in Data Tables imported from CSV, so the grid on the page and the game can come from one file.
- **Godot:** Keep the numbers in custom Resource files and name them on the page, so there is one place to change.

## Traps

Shrinking a long document into tiny type and calling it one page. Filling the sheet with paragraphs instead of a drawing. Leaving off the date, so that people argue from different copies. Saving it in a folder and never printing or showing it. Trying to hold the whole game on one sheet.

## In VR

Add a top-down sketch to scale with reach and turning marked: a flow chart does not show where the player has to stand and reach.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [One-Page Designs](https://www.stonetronix.com/gdc-2010/OnePageDesigns.ppt) (Stone Librande, 2010). The talk that sets out the method, with speaker notes: why long documents go unread and how to lay out a page. Turn on the notes view.
- [Simulating a City, One Page at a Time](https://www.stonetronix.com/gdc-2013/SimCity-OnePage.pdf) (Stone Librande, 2013). The method tried on a whole game, with SimCity's real pages and where it broke down.
- [Find the Elements](https://basecamp.com/shapeup/1.3-chapter-04) (Ryan Singer). Two quick ways to sketch a feature before detail: a map of places and actions, and rough marker drawings.
- [Myth vs. Method](https://media.gdcvault.com/GD_Mag_Archives/GDM_June_2002.pdf) (Mark Cerny and Michael John, 2002). The case against writing a huge design document before the game can be played.
- [The Cabal: Valve's Design Process For Creating Half-Life](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-) (Ken Birdwell, 1999). The other side: a team that wrote more than 200 pages, and gave one person the job of keeping it.

Shipped games:

- **FTL: Faster Than Light**: Hold one target feeling, build the simplest version of each idea and cut whatever does not serve it, even space combat's ship movement. ['FTL: Faster Than Light' Postmortem: Designing Without a Pitch](https://www.youtube.com/watch?v=P4Um97AUqp4)
