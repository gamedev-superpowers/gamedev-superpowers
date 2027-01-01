# Bug reports and triage

Also called: bug report, repro steps, triage, severity, priority, regression, won't fix, crash log.

Write bugs others can repeat, then choose which ones to fix. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/bug-reports-and-triage/

## Symptoms

- how do I write a bug report
- testers send reports I cannot reproduce
- my bug list keeps growing
- which bugs should I fix before release
- players say it crashed but give no details

## Use it when

Write a report for anything you will not fix in the next few minutes, even when you work alone: in a week you will not remember the steps. Start triage as soon as the list is longer than what you can fix before the next release. A weekend jam game needs neither; fix what stops people playing and ship. Keep the severity scale short. If nobody would act differently on two of its levels, merge them.

## Not when

Do not write steps you did not run. Do not close, delete or downgrade a report on your own; propose it. Do not collect players' saves, logs or screenshots without telling them, and leave names and account ids out.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Repro steps: the shortest path from a known save decides how fast a bug is fixed
- Attachments: logs, call stacks, saves and video replace guesswork
- Build id: separates a live bug from one already fixed
- Priority rule: whether new bugs come before new features decides if the list grows
- Automatic crash reports: find what players never write in
- A test added with each fix: stops the same bug coming back

## Shipping bar

What a shipped version does that a first working version leaves out: A found bug is covered by a test before it is fixed, where a test can reach it, as Factorio's QA does, so the fix is proven and the bug cannot quietly return.

Signs of the first-try version, to look for in a render or a run:
- Reports with no build id or no steps
- Bugs closed because the code changed, with nobody running the steps
- The same bug reported and fixed twice

From [Friday Facts #366 - The only way to go fast, is to go well!](https://factorio.com/blog/post/fff-366).

## Targets and checks

Give the report to someone with no context and check they reproduce the bug from the steps alone. After the fix, run the same steps on the new build and record its id. Press the report key once and open the folder: every file it promises is there and matches that moment. Repeat the steps at least as many times after the fix as before it, and report both rates.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When you find or are told about a bug, write the report before changing code: a title saying what happens and when, the build or commit, the platform, numbered steps from a known save or level, the expected result, the actual result, and tries against successes (such as 2 of 10), with the log and a save or input recording attached. Reproduce it and cut the steps to the fewest that still fail. If you cannot reproduce it, say so and list what you tried; do not guess a fix and call it fixed. In the game, give testers a one-key report that saves a screenshot, the build id, level, position, recent log lines and the current save into one folder. When asked to triage, sort by harm to the player, how many will meet it and cost to fix, propose now, later or never with a reason, and leave the decision to the person. Close a report only after its steps pass on a build that contains the fix.

- **Unity:** Attach the Player log (the Console window menu has Open Player Log; the file sits in a different place on each platform), include Application.version, and keep the last log lines for the report button with Application.logMessageReceived. ScreenCapture.CaptureScreenshot saves the frame.
- **Unreal:** The Cheat Manager command BugIt takes a screenshot and prints your location as a line to paste into the report, and BugItGo returns to it; the Cheat Manager is not created in shipping builds. Crash Reporter collects call stacks, and the editor keeps its crash reports under Saved/Crashes.
- **Godot:** On desktop the log is user://logs/godot.log, with a few older runs beside it. Save a screenshot with get_viewport().get_texture().get_image().save_png(). Turn on Debug > Settings > GDScript > Always Track Call Stacks to get GDScript backtraces from release builds.

## Traps

A title such as "crash" or "it's broken" that nobody can search for. Writing your theory of the cause in place of what you saw. Leaving out the build, so a programmer hunts a bug that was fixed last week. Sorting by how annoying a bug felt instead of how many players meet it and what it costs them. Keeping every bug open forever, until nobody reads the list. Marking a bug fixed because the code changed, without running the steps again on a new build. Putting three bugs in one report, so it can never be closed. Marking everything urgent, which is the same as having no order.

## In VR

Put the headset, controllers, runtime and refresh rate in every report and attach a mirror view video; a tracking or comfort bug may not happen on a different headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Painless Bug Tracking](https://www.joelonsoftware.com/2000/11/08/painless-bug-tracking/) (Joel Spolsky, 2000). The whole life of a bug on one page: steps, expected, actual, how it gets resolved and who may close it.
- [How to Report Bugs Effectively](https://www.chiark.greenend.org.uk/~sgtatham/bugs.html) (Simon Tatham, 1999). What a programmer needs from a report, and how to describe what you saw without guessing at the cause.
- [What Makes a Good Bug Report?](https://www.st.cs.uni-saarland.de/publications/files/bettenburg-tr-2007.pdf) (Nicolas Bettenburg, Sascha Just, Adrian Schröter, Cathrin Weiß, Rahul Premraj, Thomas Zimmermann, 2007). A survey of 156 developers: steps to reproduce matter most, and wrong steps and missing information hurt most.
- [Hard-assed Bug Fixin'](https://www.joelonsoftware.com/2001/07/31/hard-assed-bug-fixin/) (Joel Spolsky, 2001). When a bug is not worth fixing, and why crash reports should be collected automatically.
- [How to write a good issue report](https://contributing.godotengine.org/en/latest/feedback/issues/issue_report_writing.html) (Godot Engine contributors, 2026). A live checklist from an engine project: versions, system details and a minimal project that shows the bug.
- [The Life of a Bug](https://developer.blender.org/docs/handbook/bug_reports/a_bugs_life/) (Blender developers, 2026). How a large project confirms, rates and schedules reports before anyone fixes them.
- [Introducing the Quality Assurance Pipeline](https://www.gamedeveloper.com/production/introducing-the-quality-assurance-pipeline) (Game Developer community blog, 2018). The game studio version: find, report, assign, fix and check again, with severity classes.
- [Friday Facts #366 - The only way to go fast, is to go well!](https://factorio.com/blog/post/fff-366) (kovarex (Wube Software), 2021). Factorio's rule that a found bug gets a test before it gets a fix.
- [Defect Severity](https://firefox-source-docs.mozilla.org/bug-mgmt/guides/severity.html) (Mozilla). Real bugs sorted by severity, with the reason each one is not a level higher.
- [Priority Definitions](https://firefox-source-docs.mozilla.org/bug-mgmt/guides/priority.html) (Mozilla). Priority as a promise about when: this release, the next ones, the backlog, or never.
- [The Cabal: Valve's Design Process For Creating Half-Life](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-) (Ken Birdwell, 1999). Half-Life's automatic saves loaded in later versions of the engine, so rare bugs from playtests became fairly easy to repeat and fix.
