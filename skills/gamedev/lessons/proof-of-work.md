# Showing that people made it

Also called: provenance, process video, layered source file, effort heuristic, false ai accusation, content credentials, c2pa, credits.

Visible process helps people believe in the work, and it cannot prove a negative. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/proof-of-work/

## Symptoms

- players say my art is AI but it isn't
- how to prove I did not use AI
- should I post timelapses of my art
- is there a made by humans label for games
- how to answer an AI accusation on Steam

## Use it when

When your style is one people now doubt, when the capsule or a trailer goes public, when you hire outside art, and before answering an accusation. Not as a reason to hold the game back until every asset has a film of its making.

## Not when

Do not fabricate or restage process footage as if it were original, do not state that no AI was used unless every asset's source is verified, do not run an AI detector and report its answer as proof, and do not publish a contractor's files or name without permission.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- timing: process shown before an accusation is more believable than after
- specificity: names, files and purchases against a blanket denial
- honesty about gaps: bought assets you cannot verify
- consistency of the art itself: visible errors start the doubt
- who speaks: the artist, the studio or the publisher
- reply length: one clear post against a running argument
- labels: what they check and who checks it
- quality of the game: trust earned before the question

## Targets and checks

For five assets picked at random, trace each to a named person or a purchase record and a dated source file. Check the public reply against that record line by line. Ask someone who does not know the project to say what the shown evidence does and does not prove.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Set up provenance as part of production, not as a defense written later. Check that source art, audio and writing files are versioned with author and date, and that credits name people and bought assets with store and license. If the person is answering an accusation, first verify the asset: find its source file, history, seller and license, and report honestly what cannot be verified. Draft one short, specific reply with something a viewer can check. Never invent process material, dates or authorship.

- **Unity:** Version layered sources with Git LFS or Unity Version Control beside the imported assets, and keep credits in a ScriptableObject or text file that the credits screen reads.
- **Unreal:** Track source files with revision control and LFS or Perforce, and keep import source paths so an asset can be traced back to its file.
- **Godot:** Commit source files and their exports together, and keep a CREDITS file in the project that names authors and bought assets.

## Traps

Promising "no AI anywhere" without checking bought packs, plugins and contractors. Answering every comment. Calling the accuser names. Trusting an AI detector's verdict, for or against you. Making process videos for an audience that has not seen the game yet. Showing layers for one picture and implying it covers all.

## In VR

Process clips of VR art are often shot in a flat editor view. Say so, and include one capture from inside the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Effort heuristic](https://en.wikipedia.org/wiki/Effort_heuristic) (Wikipedia). The three 2004 experiments by Kruger and colleagues, with the hours each group was told.
- [Bias against AI art can enhance perceptions of human creativity](https://www.nature.com/articles/s41598-023-45202-3) (C. Blaine Horton Jr, Michael W. White, Sheena S. Iyengar, 2023). Six experiments with 2,965 people on labels and value, including human-AI collaboration.
- [Game Developer Falsely Accused of Using AI](https://www.plagiarismtoday.com/2026/04/07/game-developer-falsely-accused-of-using-ai/) (Jonathan Bailey, Plagiarism Today, 2026). Crime Scene Cleaner: the accusation, the bought assets and the studio's clarification.
- [RPG dev pushes back against Steam review AI accusations](https://www.pcgamer.com/games/rpg/rpg-dev-pushes-back-against-steam-review-ai-accusations-we-poured-years-of-our-lives-into-this-game-and-only-worked-with-real-human-artists-on-everything) (PC Gamer). Shrine's Legacy, and how a denial led to more scrutiny.
- [Blue Prince is 'the result of 8 years of development' not AI says publisher](https://www.pcgamer.com/games/puzzle/blue-prince-is-the-result-of-8-years-of-development-fuelled-my-imagination-and-creativity-not-ai-says-publisher) (PC Gamer). A publisher's short, flat answer after an article that was later corrected.
- [How should game developers respond to AI art accusations?](https://www.creativebloq.com/3d/video-game-design/how-should-game-developers-respond-to-ai-art-accusations) (Creative Bloq). Developers who changed art, showed process or lost coverage.
- [C2PA Explainer](https://spec.c2pa.org/specifications/specifications/2.2/explainer/Explainer.html) (Coalition for Content Provenance and Authenticity). What Content Credentials record and what they do not judge.
- [Steam Event Highlights Indie Games It Says Were Made Without AI](https://www.thebrief.news/en/standard/article/47674/steam-event-highlights-indie-games-it-says-were-made-without-ai) (The Brief, 2026). A label run by organizers, and how little is public about its checks.
