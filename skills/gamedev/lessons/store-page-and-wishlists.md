# Store pages, wishlists and demos

Also called: store page, steam page, wishlist, coming soon, trailer, capsule art, demo, next fest, marketing.

Show what the player will do before they scroll past. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/store-page-and-wishlists/

## Symptoms

- the store page gets visits but few wishlists
- the trailer starts with studio logos
- people cannot tell what you do in the game
- the page is going up days before launch
- the demo is much worse than the game

## Use it when

Open the page once the art direction and the core of the game are settled enough to show, and well before release. A jam game that will not be sold may need no more than a web build and a short description.

## Not when

Do not fake footage or interface, add links or discount text where the store forbids them, or promise features that are not built.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- capsule: the first thing seen in lists
- short description: says the genre and the hook
- trailer: what the first seconds show
- screenshots and tags: confirm what kind of game it is
- timing: how long the page collects wishlists before launch
- demo: lets people try, and can also put them off
- events and posts: bring the visitors that the page has to convert

## Shipping bar

What a shipped version does that a first working version leaves out: A first trailer made as Valve advises: mainly gameplay seen as the player sees it, with the HUD where it helps, making its point within seconds and still clear with the sound off.

Signs of the first-try version, to look for in a render or a run:
- The trailer opens on a logo or a slow cinematic
- The trailer only makes sense with sound
- The page does not show what the player does

From [Trailers (Steamworks documentation)](https://partner.steamgames.com/doc/store/trailer).

## Targets and checks

Show the capsule, the short description and the first five seconds of the trailer to someone who does not know the game and ask what you do in it. Check every asset and sentence against the store's current rules. Install the demo from a clean account and play it to its end. Time how many seconds pass in the first trailer before the player is in control.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Ask which store, the planned date and what already exists. Read the store's current rules on its own page and note the date you read them. Draft the short description as genre, what the player does and what is different; propose a trailer order that starts on gameplay; capture screenshots from real play. Never invent review quotes, awards, player numbers or features. Leave publishing, pricing and submission to the person. Make each of the first four screenshots show a different main action with the interface visible. In the demo's menu and end screen, link to the full game's store page.

- **Unity:** Capture screenshots from real play with ScreenCapture.CaptureScreenshot behind a debug key, at the sizes the store asks for.
- **Unreal:** Use the HighResShot console command for screenshots from real play, with debug text hidden.
- **Godot:** For scripted trailer shots, Movie Maker mode (--write-movie with --fixed-fps) renders every frame offline. For live play, use a screen recorder.

## Traps

A trailer that opens with logos and a slow camera. Review quotes, awards or discount text on a capsule, which Steam's rules do not allow. Publishing the page the week of launch. A demo made as an afterthought. Reading a wishlist count as a sales forecast: Valve says there is no formula. Showing four beautiful landscapes and no play. Hiding the interface, which is what tells people the genre.

## In VR

Flat footage does not show what being inside the headset is like. Capture a smoothed spectator view for the trailer, since raw head movement is tiring to watch.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Coming Soon (Steamworks documentation)](https://partner.steamgames.com/doc/store/coming_soon) (Valve). When to publish the page, what it needs and how early wishlisters behave.
- [Wishlists (Steamworks documentation)](https://partner.steamgames.com/doc/marketing/wishlist) (Valve). Which emails wishlisters get, and why the count does not forecast sales.
- [Trailers (Steamworks documentation)](https://partner.steamgames.com/doc/store/trailer) (Valve). How little time a trailer has and what Valve advises it should show.
- [Graphical Asset Rules (Steamworks documentation)](https://partner.steamgames.com/doc/store/assets/rules) (Valve). What capsule art may and may not contain.
- [Demos (Steamworks documentation)](https://partner.steamgames.com/doc/store/application/demos) (Valve). When a demo helps, and what releasing one involves.
- [Steam Next Fest (Steamworks documentation)](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest) (Valve). Dates, eligibility and deadlines for the demo festival.
- [No Time, No Budget, No Problem: Finishing The First Tree](https://www.youtube.com/watch?v=g5f7yixtQPc) (David Wehle, 2019). How one small game gathered its wishlists, and what its developer would do earlier.
- [Attention web designers: You have 50 milliseconds to make a good first impression!](https://doi.org/10.1080/01449290500330448) (Gitte Lindgaard, Gary Fernandes, Cathy Dudek, J. Brown, 2006). How fast people judge the look of a page.
- [How Steam users see your game](https://www.gamedeveloper.com/business/how-steam-users-see-your-game) (Chris Zukowski). Notes from watching people shop: the four hover screenshots, skipped trailers, and the interface as a sign of genre.
- [Visibility on Steam](https://partner.steamgames.com/doc/marketing/visibility) (Valve, Steamworks). What does and does not affect where a game appears. Wishlists mostly do not, outside lists such as Popular Upcoming.
- [Store Page Written Description](https://partner.steamgames.com/doc/store/page/description) (Valve, Steamworks). How to write the short description: what is different first, details later, no dates.
- [Updates to the Pre-Release Review Process](https://steamcommunity.com/groups/steamworks/announcements/detail/696528162820984746) (Valve, 2026). How long a build review took in November 2026, for your timeline.
