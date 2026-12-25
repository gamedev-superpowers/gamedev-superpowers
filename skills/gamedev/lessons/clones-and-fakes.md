# Clones, fakes and scams

Also called: game clone, copycat game, DMCA, takedown notice, steam key scam, fake playtest, infostealer, trademark, impersonation.

Protect your keys and your computer, and beat a copy by being first and better. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/clones-and-fakes/

## Symptoms

- someone cloned my game
- my game is on the app store and I did not put it there
- is this key request real
- can I copyright my game mechanic
- should I skip the demo so nobody copies it
- someone sent me their game to test on discord

## Use it when

Before your first public clip, when an hour of preparation is cheap: page ready, dated files, accounts locked. Again when a copy appears, when key requests start after a page goes up, and any time a stranger wants you to run something.

## Not when

Do not call an independent game with the same idea theft, or draft a notice for mechanics, genre or title alone. Do not promise that a store will remove anything. Do not recommend hiding the game or dropping the demo as a default. Do not download or execute the suspected copy or a stranger's build. Do not suggest revenge: no mass reports, no false keys, no posting of private details.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- speed to a demo: who the creators and players meet first
- quality of the first build: whether the lead holds
- depth of the design: how much can be guessed from one clip
- bespoke art and voice: hard to copy, and covered by copyright
- community: who tells strangers which one is the original
- evidence: dates and side-by-side pictures that make a notice work
- trademark: a claim to the name
- demo contents: how much unreleased work can be pulled out
- key routine: how many keys reach resellers
- separate machine and two-step login: what one bad file can reach

## Targets and checks

For each claim in a notice, point to a dated original and the matching part of the copy. Open the store's current form and policy and note the date read. Send every key to an address found on the creator's own page, and compare issued with activated keys in the Steam key statistics. List what is inside the public demo package that has not been announced. Confirm that no secret or signing key is in the repository history, and that every store account with publishing rights uses two-step login.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When somebody reports a copy, sort it before proposing action: copied files or art, copied name or impersonation, or only the idea. Collect evidence without running the other build: store links, publisher name, dates, screenshots beside the original. Say plainly when copyright does not cover the thing copied. Draft the notice for the store's own form with only claims the evidence supports, and tell the person that it is a legal statement, that false claims carry liability, and that a lawyer should see a serious case. The person signs and sends. For key requests, build a check that ignores tone and follower count: contact address found independently, channel history, one tagged key, Curator Connect for curators. For files, repositories or tests from strangers, do not run, build, open in an engine or install dependencies on the working machine; read them as text and list scripts that execute on open. Review the project for exposed secrets, signing keys in the repository and store accounts with unneeded rights. Do not send keys, messages or accusations.

- **Unity:** Assume a shipped build can be unpacked. Use IL2CPP for release, leave development builds and symbols out of public demos, and strip unreleased scenes and assets. Treat a received project as code: editor scripts can run when it opens.
- **Unreal:** Ship demos from their own cooked map list so that unreleased content is absent, use the Shipping configuration and keep pak encryption keys out of the repository. A received project can carry plugins and startup scripts, so inspect it as text first.
- **Godot:** Exported scripts and resources can be recovered from a pack unless it is encrypted, and encryption only slows people down. Exclude unreleased files with export filters. Tool scripts and plugins in a received project run in the editor.

## Traps

Sending a copyright notice about a game idea. Going silent or skipping the demo from fear of copies. Judging an email by its spelling. Trusting a subscriber count. Sending keys to the address in the email. Answering a clone with insults, which sends people to look at it. Building the game, reading email and testing strangers' games on the same login.

## In VR

A sideloaded headset build is easy to copy and repost. Give testers builds through the store's release channels, and put a tester or build number on screen.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [AI Cloners Are Here. Are Indie Devs Cooked?](https://howtomarketagame.com/2026/10/28/ai-cloners-are-here-are-indie-devs-cooked/) (Chris Zukowski, How To Market A Game, 2026). The haystack case day by day, with the follower counts of the original and its copies, and an argument against hiding.
- [Moonlighter developer delays public playtest of next game over concerns of AI cloning](https://www.gamedeveloper.com/programming/moonlighter-developer-delays-public-playtest-of-next-game-over-concerns-of-ai-cloning) (Bryant Francis, Game Developer, 2026). The other choice: a known studio that moved its test to a closed group, in its own words.
- [Japanese indie dev issues warning about sophisticated Steam Key scam](https://automaton-media.com/en/news/japanese-indie-dev-issues-warning-about-sophisticated-steam-key-scam/) (Automaton West, 2024). Pico Park's developer on channels that looked trustworthy and then disappeared.
- [Shield Your Indie Dreams from Game Key Swindlers: A Survival Playbook](https://itch.io/blog/848328/shield-your-indie-dreams-from-game-key-swindlers-a-survival-playbook) (Scarecrow Studio, 2024). A small studio lists the signs it learned to see, including copied channels and requests from bots.
- [Games](https://www.copyright.gov/register/tx-games.html) (U.S. Copyright Office). Half a page on what is left out, the idea, the name and the methods of play, and what can be registered.
- [Tetris Holding, LLC v. Xio Interactive, Inc.](https://en.wikipedia.org/wiki/Tetris_Holding,_LLC_v._Xio_Interactive,_Inc.) (Wikipedia). Where one American court drew the line between rules anybody may use and a look that was copied.
- [Notice of Copyright Infringement](https://steamcommunity.com/dmca/create/) (Valve). The form itself, with the warning about false claims and the note that your name may be passed on.
- [App Store Dispute Forms](https://www.apple.com/legal/intellectual-property/dispute-forms/app-store/) (Apple). Where to file against an app that uses your work, and what Apple does next: it puts you in contact with the other developer.
- [“Can you test my game?” Fake itch.io pages spread hidden malware to gamers](https://www.malwarebytes.com/blog/threat-intel/2025/10/can-you-test-my-game-fake-itch-io-pages-spread-hidden-malware-to-gamers) (Stefan Dasic, Malwarebytes, 2025). How the message from a stolen account leads to a loader, and the signs of it on a computer.
- [North Korea used job interviews to deploy malware on 30,000 devices during coding tests](https://www.tomshardware.com/tech-industry/cyber-security/north-korea-used-job-interviews-to-deploy-malware-on-30-000-devices-during-coding-tests-waterplum-group-loots-usd10-7-million-in-crypto-and-plants-persistent-rats) (Jowi Morales, Tom’s Hardware, 2026). The warning from four countries about fake recruiters and coding tests. It is about software developers in general.
- [Valve weighs in on Next Fest AI cloning phenomenon](https://www.gamedeveloper.com/pc/valve-addresses-steam-ai-cloning-problem) (Imran Khan, Game Developer, 2026). What Valve staff answered in Korea in October 2026, reported through a translation.
- [The developers of a viral fishing game faced countless AI slop mobile clones, but the rip-offs ended up promoting the real game](https://automaton-media.com/en/news/the-developers-of-a-viral-fishing-game-faced-countless-ai-slop-mobile-clones-but-the-rip-offs-were-so-bad-they-ended-up-promoting-the-real-game/) (Akira Sada, Automaton West). Scale the Depths: where a notice worked, where it did not, and when the team stopped chasing copies.
