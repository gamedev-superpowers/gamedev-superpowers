# Dialogue scripting

Also called: dialogue system, ink, Yarn Spinner, dialogue tree, script language, localization, line ID, barks, subtitles, Dialogue Manager.

Give writers a small language instead of a switch statement. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dialogue-scripting/

## Symptoms

- dialogue is hardcoded in scripts
- writers need a programmer to add a line
- translating the game is painful
- dialogue save breaks after an update
- conversation conditions are a mess
- how to add choices to dialogue
- typos break dialogue at runtime

## Use it when

Use an existing language (ink, Yarn Spinner, a Godot dialogue addon) as soon as writers need conditions or choices. A table of lines is enough for one-way barks and signs. Write your own only if your needs are unusual and someone will maintain the parser, the error messages and the editor support for years.

## Not when

Do not invent a language when ink or Yarn covers the need. Do not put gameplay logic in dialogue files beyond reading state and calling registered commands. Do not build sentences from fragments that cannot be reordered in another language. Do not block input on text that cannot be skipped.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Language and tooling: how fast a writer can try a line
- What scripts may read and change: coupling with the game
- Line IDs and string tables: translation and voice
- Presentation: pacing, skip, backlog, who is speaking
- Validation in the build: errors found before players do
- Hot reload: seeing an edit without restarting

## Targets and checks

Break a script on purpose: the build must fail and name the file and line. Change a sentence and confirm its ID, translation and audio still match. Save mid-conversation, edit a later line, load: it must resume. Run a random walker through every conversation and report lines never reached. Switch language mid-game and check the longest strings fit.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep dialogue in script files in an existing language (ink or Yarn Spinner, or the engine's usual addon) and keep game code out of them. Expose to scripts a short, named list of variables and commands, and implement commands as functions the game registers. Give every translatable line a stable ID and generate string tables from the scripts. Compile or parse all scripts in the build and fail on errors, missing targets and undeclared variables. Save the runtime's own state plus variables, not a line number. Show one line at a time from the runtime, with skip, auto-advance, a text speed setting and a backlog.

- **Unity:** ink with the ink-unity-integration package, which compiles .ink files on import, or Yarn Spinner, which adds line ID tags and exports strings as CSV and works with Unity Localization.
- **Unreal:** Unreal has no built-in dialogue language. Keep lines as FText so they can be localized, load rows from Data Tables imported from CSV, or add a third-party ink or Yarn plugin after checking it supports your engine version.
- **Godot:** The Dialogue Manager addon (cues written `~ name`, `Name: line`, conditions, mutations, static line IDs for translation) or GodotInk for ink, which needs the .NET build. Translate with tr() and CSV or gettext files.

## Traps

Writing the sentence itself into the game code. Letting the script reach into any object in the game, so that a rename breaks scenes. Using the English sentence as its own ID, which breaks translation and voice files at the first typo fix. Saving a line number, which points elsewhere after an edit. Testing only the path the writer had in mind. Building a visual node editor before asking the writers how they like to work.

## In VR

Subtitles belong in the world near the speaker or low in view, not glued to the face, and choices need targets big enough to point at. Let the player turn away without the conversation breaking.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Writing with ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md) (inkle). The whole language with small examples: choices, knots, diverts, gathers, variables and conditions.
- [Running your ink](https://github.com/inkle/ink/blob/master/Documentation/RunningYourInk.md) (inkle). The game side: saving story state, variables, tags and functions the script can call.
- [Deep Dive: Developing Yarn Spinner, a writer-focused tool for creating interactive dialogue](https://gamedeveloper.com/programming/deep-dive-yarn-spinner) (Jon Manning, 2021). Why a writer-facing language needs a real grammar and good errors.
- [Ink: The Narrative Scripting Language Behind '80 Days' and 'Sorcery!'](https://gdcvault.com/play/1023221/Ink-The-Narrative-Scripting-Language) (Joseph Humfrey, 2016). The case for a text language that writers own.
- [Localisation and Assets](https://docs.yarnspinner.dev/yarn-spinner-for-unity/assets-and-localization) (Yarn Spinner). Line tags, string export and voice files per line.
- [Writing Dialogue](https://github.com/nathanhoad/godot_dialogue_manager/blob/main/docs/writing-dialogue.md) (Nathan Hoad). The syntax of the common Godot addon.
- [Do You Copy? Dialog System and Tools in 'Firewatch'](https://gdcvault.com/play/1024000/Do-You-Copy-Dialog-System) (William Armstrong, Patrick Ewing, 2017). A studio's own system for dialogue that can be interrupted, and the tools around it.

Shipped games:

- **80 Days**: Limit what the protagonist can do to other characters: give them their own goals, let them refuse help, and let the player still react, hold an opinion and care. [Forget Protagonists: Writing NPCs with Agency for 80 Days and Beyond](https://www.youtube.com/watch?v=FLtATD6CF0E)
- **Firewatch**: Fire events from gameplay, keep what happened as facts on blackboards, give each response a list of required facts, and take the matching one with the most requirements, with a manual priority for the exceptions. [Do You Copy? Dialog System and Tools in Firewatch](https://www.youtube.com/watch?v=wj-2vbiyHnI)
- **Heaven's Vault**: Cut actions and lines into small pieces that each state what they need and what makes them redundant, track everything the player knows, group the pieces by scope, and generate clues on demand to steer the next location. [Heaven's Vault: Creating a Dynamic Detective Story](https://www.youtube.com/watch?v=o02uJ-ktCuk)
- **Night in the Woods**: Give minor characters running stories that move on whether the player listens, let players miss them, and give the writer a plain text script that needs little programming. [Nuke Possum Springs: A Night in the Woods Design Postmortem](https://www.youtube.com/watch?v=Xzhe45Q8780)
