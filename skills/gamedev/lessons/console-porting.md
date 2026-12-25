# Console porting

Also called: console port, certification, lotcheck, TRC, XR requirements, dev kit, ID@Xbox, Nintendo Developer Portal, porting studio, Switch port, submission failed, PlayStation release.

The port is a second project, with someone else's rules. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/console-porting/

## Symptoms

- planning a Switch, PlayStation or Xbox release
- console certification failed
- no idea what a console port costs or how long it takes
- saves or user accounts break on console
- a patch is almost as big as the whole game
- deciding whether to hire a porting studio

## Use it when

Read this before you promise a console release or a date to a publisher or to players. If the game is still being built, the cheap moment to separate save files, user accounts, input prompts and performance settings is now. A small jam game or a prototype needs none of it.

## Not when

Do not state dev kit prices, approval odds, certification turnaround or requirement text from memory. Do not give one studio's duration or cost as the rule. Do not paste confidential SDK code or documentation into public repositories, issues or third-party services. Do not add platform-specific code throughout the game logic. Do not give legal advice on the agreements or age ratings; say where a lawyer or the rating body is needed.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- who ports: your team, a porting studio or a publisher, trading money, time and control
- how early platform concerns are separated in the code: rework later
- number of platforms and online features: each multiplies work and testing
- engine and version: what is supported and what must be bought
- plugins and middleware: the usual surprise blockers
- performance and memory headroom on the weakest target
- test coverage before submission: each failure costs a new round
- release schedule slack: review, resubmission, ratings and store pages

## Targets and checks

For each public requirement that applies, write a test with steps and a pass condition and run it on a release-configuration build, on the development kit when there is one. Cover sign-out, controller disconnect, suspend during save and load, full storage, network loss and a long play session for memory growth. Make two builds that differ by one line and compare patch size where the platform tools allow. List what could not be tested without hardware.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Say at the start that console SDKs, most requirements and hardware prices are under non-disclosure, and do not invent any of them. Ask whether the developer is approved by the platform, which engine and version they use, which plugins, and whether a porting studio or publisher is involved. From public sources, prepare what can be prepared: separate save serialization from storage and make storage asynchronous and able to fail; handle user sign-out, controller loss, suspend and resume and a full disk; keep prompts and platform names swappable; list every plugin and whether it supports the target; build a repeatable performance and memory benchmark; freeze the engine version once the platform build works. Estimate only as a range with its source and date, and recommend a quote from someone who has seen the project. Send the developer to their platform portal for current requirements and fees.

- **Unity:** Needs approval from each platform holder, plus Unity Pro or a platform license key. PlayerPrefs is not a portable save system. Check which Unity versions the platform's current SDK supports before upgrading.
- **Unreal:** Console platform code is available to developers the platform holder has approved. Check plugin platform support early and keep platform settings in Device Profiles.
- **Godot:** The official engine does not ship console exports. Use vendor-portal middleware such as the W4 Games ports for Switch, Xbox Series X|S and PlayStation 5, or a porting studio from the list on godotengine.org/consoles.

## Traps

Treating an engine's platform support as a finished port. Updating the engine near release, although console support can lag and old SDK versions expire. Choosing plugins that do not run on the target. Writing saves through a desktop shortcut that the console does not allow. Testing only development builds, never the final one. Planning one submission with no time to fail. Posting anything covered by the agreement in a public forum.

## In VR

Console headsets add their own performance and comfort requirements; treat them as a separate target and read the holder's documents.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Your Indie Game on Console: A Practical Guide to Porting](https://www.youtube.com/watch?v=5r24vEuqjsA) (Thomas O'Connor (PlayEveryWare), 2018, Timeline at 2:19, certification from 28:00). The whole route from application to store, by someone who did it for a living. Platform details are from 2018.
- [Porting on a Budget: There and Back Again](https://www.gdcvault.com/play/1029193/Independent-Games-Summit-Porting-on) (Lucas Farina (DX Gameworks), 2023). The session summary of a porter with over 20 console ports, on cost and the mistakes that raise it.
- [Certification tested Xbox requirements for Xbox games](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/certification-requirements) (Microsoft, 2026). One platform's full public rule list, with test steps.
- [Top failing test cases](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/console-topfailingtestcases) (Microsoft, 2026). What fails most often, so you test it first.
- [Simplifying XBOX Requirements: 24 Requirements, One Reference for Console and PC](https://developer.microsoft.com/en-us/games/articles/2026/12/simplifying-xbox-requirements/) (Xbox, 2026). The requirement list changes: Microsoft cut it by 40% in 2026, to 24.
- [Nintendo Developer Portal FAQ](https://developer.nintendo.com/faq) (Nintendo). Who may register, what is free and what is paid.
- [The process](https://developer.nintendo.com/the-process) (Nintendo Developer Portal). The steps from account to release, including the non-disclosure agreement.
- [Console development](https://unity.com/solutions/console) (Unity). What approvals and plan Unity needs for closed platforms.
- [Console Support](https://godotengine.org/consoles/) (Godot Foundation, 2026). The middleware and porting routes for an engine that ships no console export itself.
