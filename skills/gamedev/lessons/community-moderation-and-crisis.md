# Moderation, review bombs and saying sorry

Also called: moderation, review bomb, crisis, apology, off-topic reviews, code of conduct, harassment, rollback, angry players, toxic, ban, backlash, drama, hate, community rules.

Decide who does what while it is quiet, answer with a change, and keep people out of the line of fire. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/community-moderation-and-crisis/

## Symptoms

- we are getting review bombed
- how do I apologize to players
- our steam reviews turned negative overnight
- how to moderate a game discord
- players are harassing our developers
- players are fighting in our chat
- people are angry about the last update
- toxic players in the discord server
- how to answer hate and threats
- should we ban this person

## Use it when

Write the guide before you open a chat or a discussion board, and read it again before a launch, a price change, a change to the terms or a large patch. Use the crisis steps when complaints arrive faster than you can read them. A handful of angry posts is ordinary: fix the bug and say so. A game with no community space yet needs only a way to report problems and a name for who answers.

## Not when

Do not draft an apology that admits facts nobody has confirmed, or one that says sorry for how players felt. Do not advise removing critical reviews or posts, asking fans to counter-review, or using extra accounts. Do not put a team member's name or face on a post without their agreement. Do not promise a date without the person who does the work. Do not treat every negative wave as off topic.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- the change itself: the cause of most waves
- speed of the first honest post
- what is promised and whether it ships
- rollback ability: how fast harm stops
- written rules: consistency between moderators
- number of moderators and shifts
- who is visible: who gets targeted
- what is left standing: whether people trust the space

## Targets and checks

Give the rules and three borderline messages to somebody new: they should reach the same action as you, or ask. Trigger each switch in a test build and confirm the old behavior returns. For an incident, record before and after each post: reviews per day and share positive, open reports by cause, and who has read for how long.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Ask where players gather, who moderates, who can post for the studio and whether anything is happening now. For preparation, write one page: public rules in plain words, a ladder of responses with examples from this game including what to leave alone, the second-opinion route, who decides, what goes to the platform or police, and a reading rota. Check which recent changes can be switched off without a new build and add a switch for risky ones. During an incident, first separate what is confirmed from what is reported, read a sample of the complaints and group them by cause, then draft a short holding post and a follow-up with a concrete change and date that the people named have agreed to. Do not post, delete, ban or reply yourself. Where law is involved (threats, personal data, refunds, children), say a lawyer or the authorities are needed.

- **Unity:** Show Application.version on the settings or pause screen and put it in bug reports, so that reports can be tied to a build.
- **Unreal:** Set Project Version in the project settings, show it in game and include it with crash and bug reports.
- **Godot:** Set application/config/version in ProjectSettings, read it in game and attach it to reports.

## Traps

Writing rules during the fire. Deleting criticism, which people notice and repeat. Answering from a developer's personal account. Arguing about whether players are right to feel it. Promising a date nobody has checked. An apology for how people reacted instead of for what you did. Calling every bad review a bomb. Leaving unpaid moderators alone over a weekend with no one to ask.

## In VR

Voice and body are part of the abuse in shared VR: give mute, block, personal space and report controls within reach, and test them while another player is close.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [A Moderation Guide for Successful Brand Livestreams and Digital Events](https://www.youtube.com/watch?v=AyBw3jBtzio) (Kat Lo and Victoria Tran, 2023, Action levels at 13:53, second opinions at 22:12, caring for moderators at 23:42). A moderation guide built level by level, including what not to remove, by Innersloth's community director and a moderation researcher.
- [User Reviews (Steamworks Documentation)](https://partner.steamgames.com/doc/store/reviews) (Valve). Which reviews Steam removes or hides, what to do about a review bomb, and how to protect your team, read in December 2026.
- [Community Moderation (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/community_moderation) (Valve, 2026). Warnings, merging threads, not answering everything and posting under a shared account, read in December 2026.
- [Steam user reviews will no longer count 'off-topic review bombs'](https://gamedeveloper.com/business/steam-user-reviews-will-no-longer-count-off-topic-review-bombs-) (Game Developer, 2019). Valve's definition of off topic and how flagged periods are left out of the score.
- [Helldivers 2 CEO reflects on Arrowhead's "summer of pain"](https://www.gamesradar.com/games/third-person-shooter/games-that-get-19-percent-user-score-do-not-generally-recover-helldivers-2-ceo-reflects-on-arrowheads-summer-of-pain-and-no-mans-sky-inspired-redemption-arc) (GamesRadar+, 2025). A recovery over months: a plan, updates players could feel, and the studio head's account.
- [Unity U-turns on controversial runtime fee and begs forgiveness](https://techcrunch.com/2023/09/22/unity-u-turns-on-controversial-runtime-fee-and-begs-forgiveness) (TechCrunch, 2023). The apology, what changed with it, and how long it took.
- [Unity is Canceling the Runtime Fee](https://unity.com/blog/unity-is-canceling-the-runtime-fee) (Matt Bromberg, 2024). A year later, under a new chief executive: the change of course itself.
- [Devs pull Devotion from Steam following review bombing spree](https://www.gamedeveloper.com/game-platforms/devs-pull-i-devotion-i-from-steam-following-review-bombing-spree) (Game Developer, 2019). A case where a fix within the hour and apologies did not save the release.
- [No Man's Sky's Sean Murray says devs should be quiet after a rough launch](https://www.pcgamer.com/au/no-mans-skys-sean-murray-says-devs-should-be-quiet-after-a-rough-launch/) (PC Gamer, 2019). The case for silence and work, and the article's reply that live games cannot do the same.
- [Finding, Choosing, and Managing Moderators](https://gamedeveloper.com/business/finding-choosing-and-managing-moderators) (Victoria Tran, Kitfox Games). A studio's own practice: written guidelines, and what happens if a moderator is targeted.
- [Pride and Professionalization in Volunteer Moderation](https://tsjournal.org/index.php/jots/article/download/34/16/117) (Joseph Seering, Brianna Dym, Geoff Kaufman and Michael Bernstein, 2022). Research on what volunteer moderation takes: shifts, limits on who can post and many hours.
- [Empowering the Gaming Industry: Addressing Hate, Harassment, and Extremism in Online Communities](https://www.takethis.org/wp-content/uploads/2024/02/EMPOWERING-GAME-INDUSTRY.pdf) (Elizabeth D. Kilmer and Rachel Kowert, Take This, 2024). What community staff said in focus groups, including a studio whose silence about a harassment campaign backfired.
