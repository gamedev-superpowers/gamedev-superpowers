# Copyright and trademarks

Also called: copyright, trademark, likelihood of confusion, clearance search, MIT license, GPL, copyleft, SIL Open Font License, Creative Commons NC, fan game, DMCA, game name, game title, legal, sue, lawsuit, copyrighted, permission, free assets, logo, intellectual property.

What you may use, and what somebody else may stop. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/copyright-and-trademarks/

## Symptoms

- a letter or store takedown about the game's name
- nobody knows where a font, sound or model came from
- a library's license requires something the build does not include
- the game reuses another game's sprites or characters
- a free asset turns out to forbid commercial use
- is this game name already taken
- can I protect the name of my game
- can I use this song, font or picture
- can I make a fan game
- can somebody sue me over my game
- how do I register my game

## Use it when

Use it when you name the game, before you pay for a logo, each time something from outside enters the project, and before you make anything based on another work. It is a map, not an answer: law differs by country, and a real dispute or a valuable name needs a lawyer.

## Not when

Do not add an asset or dependency without a license you have read, do not copy another game's expression or name, and do not state that something is legal: say what the source says and when a lawyer is needed.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- originality of names, art, music and text
- which license each outside item carries
- where notices appear
- markets where the name is searched and registered
- dependence on another owner's work
- proof kept of purchases and permissions

## Targets and checks

Compare the build's contents with the license record and find files with no row. Open the credits screen and check each required notice. Keep the date and results of the name search.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep a license record for everything in the project that was not made for it: file or package, source address, license, what the license requires and proof. Add the row when the asset or dependency is added, and generate the in-game notices from it. Before suggesting a title, say that it needs a search of the trademark database of each market and of the stores for similar sounding, looking or meaning names, and do not call a name free because a web search found nothing. Flag copyleft and non-commercial licenses before adding them. When asked to reproduce another game's characters, art, music or levels, make original ones; general mechanics may be reimplemented.

- **Unity:** List packages and Asset Store assets with their licenses and include third-party notices in a credits screen.
- **Unreal:** Record Fab assets and plugins with their terms, and follow the engine license for what may be shared as source.
- **Godot:** Show Godot's MIT notice and the third-party notices its documentation lists, for example in a credits screen built from Engine.get_license_info and get_copyright_info.

## Traps

Reading royalty-free or free as no conditions. Using a font from your own computer whose license does not cover games. Checking only the exact spelling of a name. Believing a disclaimer, a free price or "fan made" makes a fan game allowed. Losing the receipt. Collecting the license notices in the last week.

## In VR

No difference.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Games](https://www.copyright.gov/register/tx-games.html) (U.S. Copyright Office). Three sentences that separate ideas, names and methods from the text and pictures that are protected.
- [Likelihood of confusion](https://www.uspto.gov/trademarks/search/likelihood-confusion) (United States Patent and Trademark Office). How similar is too similar, with examples of sound, look and meaning.
- [You need a lawyer even if you are the most "indie" game developer ever](https://gamedeveloper.com/business/you-need-a-lawyer-even-if-you-are-the-most-quot-indie-quot-game-developer-ever) (Stas Shostak, 2017). A developer prints the letters exchanged over a released game's name, and what was accepted.
- [ZeniMax pressures Prey for the Gods devs to make a name change](https://gamedeveloper.com/business/zenimax-pressures-i-prey-for-the-gods-i-devs-to-make-a-name-change) (Alex Wawro, 2017). A crowdfunded team explains why it added one letter instead of going to court.
- [Complying with licenses](https://docs.godotengine.org/en/stable/about/complying_with_licenses.html) (Godot Engine contributors). What an MIT license asks of a shipped game, where to put the notice, and third-party assets.
- [SIL Open Font License Official Text](https://openfontlicense.org/open-font-license-official-text/) (SIL Global). The conditions for shipping an open font inside a game.
- [GNU General Public License version 3](https://opensource.org/license/gpl-3-0) (Free Software Foundation). The source code and whole-work conditions to read before adding a GPL dependency.
- [Frequently Asked Questions](https://creativecommons.org/faq/) (Creative Commons). What the NC, ND and SA marks forbid or require, and why not to use these licenses for code.
- [Nintendo issues DMCA notice against that really good Metroid II fan remake](https://www.pcgamer.com/nintendo-issues-dmca-notice-against-that-really-good-metroid-ii-fan-remake) (Andy Chalk, 2016). What happened to a well-made fan remake within days of release.
