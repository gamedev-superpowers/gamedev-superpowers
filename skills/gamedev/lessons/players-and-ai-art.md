# Players and AI art

Also called: ai art backlash, player sentiment, review score, ai disclosure, placeholder assets, review bombing, generative ai survey, sales data.

Most who answer surveys dislike it, many still buy, and the kind of use changes the answer. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/players-and-ai-art/

## Symptoms

- will players hate my game if I use AI art
- do AI games sell less on Steam
- we got review bombed for AI
- can I use AI placeholder art
- do players care if the code was written with AI

## Use it when

When you choose between generating an asset and making or buying it, when a notice is about to go on your page, and when reviews turn to AI. Also before you change the opening of a game that already has a following.

## Not when

Do not quote a survey without its sample, do not present a review gap as caused by AI, do not call a named game's use of AI good or bad, and do not advise hiding a disclosure.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- what was generated: art and voices draw more objection than code
- where it shows: opening, capsule and trailer are seen first
- quality and consistency: visible errors get quoted in reviews
- expectation: what a demo or old trailer promised
- honesty: a clear notice against discovery later
- audience: keen story and design fans are harsher in one survey
- price and genre: free games showed a larger review gap
- response: replacing the asset, and how fast

## Targets and checks

Build the release and search it for placeholder names. Compare the notice with the asset list. Ask two or three people from the target audience to play the first ten minutes and say what, if anything, looks generated, without prompting them about AI.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When the project uses or plans generated content, list each use and class it as shipped art, audio or writing; store and marketing art; placeholder; or code and tooling. For each shipped or marketing use, say where a player meets it and whether a demo or earlier footage showed something else. Report the evidence with its method: who was asked or counted, when, and why it may not match this audience. Do not predict sales. Propose a check that blocks placeholders from a release build, and draft a plain notice naming what was generated. Leave the choice to use AI to the person.

- **Unity:** Give placeholders a naming prefix or asset label and fail the build from an IPreprocessBuildWithReport script while any remains referenced.
- **Unreal:** Keep placeholders in one content folder, exclude it from packaging, and check references into it with the Reference Viewer before cooking.
- **Godot:** Keep placeholders in one res:// folder, exclude it in the export preset, and search scenes and resources for paths into it.

## Traps

Reading a survey of keen players as your whole audience, or as proof that nobody minds. Comparing review scores of disclosing and other games as if nothing else differed. Changing the opening in the last week. Answering an angry review with a claim you cannot show. Hoping nobody notices an undisclosed asset.

## In VR

No VR-specific data was found. Do not carry PC review numbers over to a headset store.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Gamers Are Overwhelmingly Negative About Gen AI in Video Games](https://quanticfoundry.com/2025/12/18/gen-ai/) (Quantic Foundry, 2025). The survey of 1,799 gamers, by use, age and what they play for, with the earlier comparison.
- [What do Steam fans really think about AI in games?](https://newsletter.gamediscover.co/p/what-do-steam-fans-really-think-about) (Simon Carless, GameDiscoverCo, 2026). About 3,800 Steam players, the split of answers, what they accept, and the warning that the sample is keen.
- ["Lazy" and "soulless": Northeastern study finds Steam players recommend generative AI games less](https://www.invenglobal.com/articles/30476/lazy-and-soulless-northeastern-study-finds-steam-players-recommend-generative-ai-games-less) (Inven Global, 2026). A report of the Bazzaz and Cooper study of 508,192 reviews, with its limits.
- [Half of new Steam games now disclose AI](https://fragwyz.substack.com/p/half-of-new-steam-games-now-disclose) (Sulka Haro, 2026). Share of launches and of estimated sales, and notices added and removed, with the method.
- [Steam Week in Review: A touch of AI is all it takes to trigger backlash](https://www.pcgamer.com/gaming-industry/steam-week-in-review-a-touch-of-ai-is-all-it-takes-to-trigger-backlash-as-a-promising-new-indie-falls-afoul-of-slop-skeptics/) (PC Gamer, 2026). Vapor World's launch, the review that led, and the director's reply.
- [Embark CEO says 'a real professional actor is better than AI'](https://www.pcgamer.com/games/third-person-shooter/embark-ceo-says-a-real-professional-actor-is-better-than-ai-after-the-studio-re-records-some-arc-raiders-dialog-with-real-humans) (PC Gamer, 2026). A studio's own account of replacing some AI voice lines while keeping the tool.
- [ARC Raiders Crosses 17 Million Sales in Just Over a Year](https://beebom.com/arc-raiders-17-million-sales/) (Beebom, 2026). The publisher's sales figure from November 2026.
- [Game Developer Falsely Accused of Using AI](https://www.plagiarismtoday.com/2026/04/07/game-developer-falsely-accused-of-using-ai/) (Jonathan Bailey, Plagiarism Today, 2026). The other side: a studio that did not use AI and was accused over bought assets.
