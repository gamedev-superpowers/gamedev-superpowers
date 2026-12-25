# What is hard to copy

Also called: ai game clone, game depth, game feel, community, moat, differentiation, polish, systemic design.

A picture and a mechanic are cheap now, while care, depth and trust still take time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hard-to-copy/

## Symptoms

- how to make my game hard to clone
- someone copied my game with AI
- should I cancel my demo because of AI clones
- what can AI not copy in a game
- is it still worth making a small indie game

## Use it when

When you pick what to build, when a clone appears, and before you decide to hide a demo. It matters most for a game whose whole idea fits in one short clip.

## Not when

Do not advise obscuring code or withholding a demo as the main defense, do not present a surviving game's story as a recipe, and do not use a developer's claim about clones or sales as a general rate.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- idea: visible in a clip, easy to take
- feel: tuned by iteration and playtests
- depth: systems that interact over hours
- character and voice: who players come back to
- community: involvement before launch
- speed: a demo and store page before a copy
- updates: the original keeps moving
- price: a low price lowers the pull of a free copy

## Targets and checks

Give a new player ten minutes and ask what they would tell a friend it has. Ask someone who saw only one clip to describe the game, and compare. Check that the named hard-to-copy part has a task, an owner and a playtest.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before proposing features, split the project into parts: look, core rule, control feel, content, systems that interact, characters and voice, community and record of trust. For each say how much of it a short video shows. Name the weakest part that is hard to copy and propose one small, testable piece of work on it. Where the game is one gimmick, say so plainly and suggest either a fast demo or a second system that changes how the first is played. Do not promise that anything prevents cloning, and do not add depth by multiplying items that play the same.

- **Unity:** Signature feel lives in tuned values and animation curves (ScriptableObjects, AnimationCurve); tune and playtest them, since a copy from video has to guess them.
- **Unreal:** Put the tuning a copy would miss in Data Assets and curve assets, and playtest it; do not treat packaging as protection.
- **Godot:** Keep tuning in custom Resources and Curve assets, and spend on playtests. An exported project can be unpacked, so do not rely on secrecy.

## Traps

Hiding the demo to stop copiers and losing the players a demo would have brought. Betting the whole game on one gimmick that fits in a clip. Calling a game deep because it has many items. Starting a community only after the copy appears. Arguing with the copier in public instead of shipping.

## In VR

Hand interaction and comfort are hard to judge from a video, so a copy from a clip gets them wrong easily. Test them with people in a headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [AI Made Cloning Games Easier Than Ever](https://www.404media.co/ai-made-cloning-games-easier-than-ever/) (404 Media, 2026). Freya Holmér's account of copies of a prototype, and what the copies missed.
- [Tiny Glade Developers on Bevy, Proceduralism, Publishers & Cozy Games](https://80.lv/articles/exclusive-tiny-glade-developers-discuss-bevy-proceduralism-publishers-cozy-games) (Anastasia Opara, Tomasz Stachowiak (80 Level)). The developers on how many rounds some interactions took.
- [How Shapez 2 surged to 250k copies sold in under a month](https://newsletter.gamediscover.co/p/how-shapez-2-surged-to-250k-copies) (Simon Carless with Tobias Springer, GameDiscoverCo). Surveys, playtests, the art style vote and sales, from the game's creator.
- [Drunken Goddess Reflux gets over 200,000 Wishlists on Steam](https://automaton-media.com/en/indie-games/puke-or-be-puked-on-for-your-soul-russian-roulette-drinking-game-drunken-goddess-reflux-gets-over-200000-wishlists-on-steam/) (Automaton West, 2026). A game announced through its own character, with material for fan art.
- [The developers of a viral fishing game faced countless AI slop mobile clones, but the rip-offs ended up promoting the real game](https://automaton-media.com/en/news/the-developers-of-a-viral-fishing-game-faced-countless-ai-slop-mobile-clones-but-the-rip-offs-were-so-bad-they-ended-up-promoting-the-real-game/) (Akira Sada, Automaton West). Scale the Depths: how it was copied, what failed to stop it and why the team thinks the copies helped.
- [AI Cloners Are Here. Are Indie Devs Cooked?](https://howtomarketagame.com/2026/10/28/ai-cloners-are-here-are-indie-devs-cooked/) (Chris Zukowski, How To Market A Game, 2026). Follower charts for a cloned game, and when a clone is likely to matter.
- [Valve weighs in on Next Fest AI cloning phenomenon](https://www.gamedeveloper.com/pc/valve-addresses-steam-ai-cloning-problem) (Imran Khan, Game Developer, 2026). Valve's advice: trust, community and games that are harder to copy.
- [Indie dev quits game development after $11 ChatGPT clone](https://www.tomshardware.com/tech-industry/artificial-intelligence/indie-dev-quits-game-development-after-usd11-chatgpt-clone-copies-half-decade-labor-of-love-in-20-minutes-rozz-games-also-complains-of-abuse-and-threats-from-the-vibe-coding-community) (Tom's Hardware, 2026). One developer's account of the worst case.
