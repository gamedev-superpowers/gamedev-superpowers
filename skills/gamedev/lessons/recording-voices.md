# Recording voices

Also called: casting call, audition sides, voice direction, take, pickup, bark, line ID, voice replica, release, voice acting, voice actor, voiceover, voice lines, spoken dialogue, narrator, talking characters.

Cast, script, direct and keep every line findable. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/recording-voices/

## Symptoms

- nobody can match an audio file to its line
- a rewritten line still plays the old recording
- placeholder voices shipped in the build
- the same character sounds different between sessions
- an actor asks what the recordings may be used for and there is no written answer
- lines overlap or cut each other off
- add voice acting to the characters
- make the characters speak
- find and pay voice actors
- record dialogue at home
- should the game be fully voiced

## Use it when

Use it before you promise voice acting, and again before the casting call. A visual novel or a story adventure may be worth voicing in full. Many games do well with short reactions only, or with none.

## Not when

Do not identify lines by their text or by take names, do not record before the script is stable, and do not make a voice replica of anyone without their separate written consent for that use.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- how much is voiced: all, key scenes, barks or nothing
- when casting happens relative to script lock
- live direction or unattended recording
- what context each line carries
- recording room and microphone
- line IDs and file naming
- rights agreed: uses, term, replicas, credit

## Shipping bar

What a shipped version does that a first working version leaves out: A line table with IDs that the script, files and game share, context and subtext per line, at least two takes, a selected take for every line and checked deliveries.

Signs of the first-try version, to look for in a render or a run:
- files named by take or by date
- different room sound between characters
- flat readings of lines that had no context
- one bark repeated all game

From [Breathing Life into Greek Myth: The Dialogue of 'Hades'](https://www.youtube.com/watch?v=m5KJSAj4afg).

## Targets and checks

Export the line table and check that every ID has exactly one selected file per language and every file has an ID. Play each voiced scene with subtitles on. Look for placeholder markers in the build. Check that there is a signed release for every voice.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When a game gets voices, keep one table with a row per line: a stable ID, speaker, text, situation, subtext or direction, and recording status. Name audio files from the ID and make code and subtitles refer to the same ID. Play lines through one dialogue path that handles a missing file by showing the subtitle. Check deliveries automatically for missing IDs, clipping, silence at the ends, sample rate and channel count, and list the pickups. Do not generate or clone a real person's voice; synthetic or team placeholder lines must be labeled in the table and listed before release. For releases, union rules and voice replicas, point the user to a lawyer and the union's current agreement.

- **Unity:** Keep line IDs in a table or ScriptableObject, load clips by ID (Addressables when there are many) and stream long lines. The Localization package can hold per-language audio in Asset Tables.
- **Unreal:** Use Dialogue Voice and Dialogue Wave assets, or a data table keyed by line ID, and put voices in their own Sound Class.
- **Godot:** Keep IDs in a CSV that also feeds the translation files, load AudioStream resources by ID and give voices their own bus. Mono Ogg Vorbis is enough for speech.

## Traps

Casting before the script is finished. Sending actors a wall of lore instead of the situation behind each line. File names like final_v2. No line IDs, so a rewrite cannot be matched to its audio. Using placeholder voices from the team and shipping them. Hiring a minor without the checks and consent the law requires. A release that says nothing about replicas.

## In VR

Speech should come from the speaker's position, with subtitles that stay readable and follow the speaker or point to them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Breathing Life into Greek Myth: The Dialogue of 'Hades'](https://www.youtube.com/watch?v=m5KJSAj4afg) (Darren Korb and Greg Kasavin, 2021, 23:00-32:00 casting; 33:00-41:00 spreadsheet, sessions and file names). How a studio of under 20 people recorded more than 20,000 lines: casting sides, a script sheet with subtext, takes and naming.
- [Getting excellent voice acting into your indie game - part 2](https://www.gamedeveloper.com/audio/getting-excellent-voice-acting-into-your-indie-game---part-2) (Erik Hermansen, 2021). Running a casting call: finish the script, describe the parts, pick audition lines and set a deadline.
- [Getting excellent voice acting into your indie game - part 4](https://www.gamedeveloper.com/audio/getting-excellent-voice-acting-into-your-indie-game---part-4) (Erik Hermansen, 2021). Releases, paying, checking deliveries the day they arrive, retakes and editing.
- [Q&A: An indie dev's guide to hiring, casting, and directing voice actors](https://gamedeveloper.com/audio/q-a-an-indie-dev-s-guide-to-hiring-casting-and-directing-voice-actors) (Ashe Thurman, interviewed by Game Developer, 2018). From an actor who also ships games: budget early and cast late, short audition sides and how to direct.
- [Inside the New SAG-AFTRA Interactive Media Agreement: New Standards for AI and Digital Replicas](https://fkks.com/passle-post/inside-the-new-sag-aftra-interactive-media-agreement-new-standards-for-ai-and-digital-replicas/) (Emma C. Smizer, 2026). A law firm reads the US union agreement of 2025: consent, description of use, payment and reporting for replicas.
- [Stop AI Stealing the Show](https://www.equity.org.uk/campaigns-policy/stop-ai-stealing-the-show) (Equity). The UK actors' union on what rights over voice and likeness performers lack there.
- [Importing audio samples](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_audio_samples.html) (Godot Engine contributors). Speech settings: mono, a lower sample rate and which format to use.

Shipped games:

- **Hades**: Give every story event its own requirements, sort events into priority tiers so critical news beats small talk, pick at random inside what qualifies, and play through a whole bark table before any line comes back. [Breathing Life into Greek Myth: The Dialogue of 'Hades'](https://www.youtube.com/watch?v=m5KJSAj4afg)
