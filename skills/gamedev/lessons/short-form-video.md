# Short videos that bring wishlists

Also called: short-form video, TikTok, Instagram Reels, YouTube Shorts, average watch time, views per wishlist, engaged views, UTM link, vertical video.

Judge a clip by who stays and who comes to the store, and only then by views. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/short-form-video/

## Symptoms

- my TikTok got views but no wishlists
- how many views do I need for a wishlist
- my shorts are stuck at a few hundred views
- is TikTok worth it for an indie game
- what should I post about my game
- Steam does not show where the wishlists came from

## Use it when

When something in your game can be understood in a few seconds without sound, and the store page is already open. It suits games that move, surprise or make people laugh. A slow or text heavy game can still work, but needs a clear idea for each clip. If one clip a week would take the time you need to finish the game, post less.

## Not when

Do not present views per wishlist as a forecast or a benchmark. Do not add up views from different platforms without saying that they are counted differently. Do not suggest bought views, engagement groups or clips of features that do not exist. Do not use songs without checking that the license covers a business account.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- the moment shown: whether it says anything about playing the game
- audience fit: how many viewers buy this kind of game
- opening: how many stay long enough to understand
- length: how many finish
- name and call to action: whether they can find the store
- platform: the same clip can do well on one and nothing on another
- number of clips: how many chances luck gets
- store page: how many visitors become wishlists
- demo: something to do right away for people who arrive

## Targets and checks

Recompute views per wishlist from the raw export and show the baseline that was subtracted. Check that each clip has the game name on screen or in the caption and a working tagged link. Watch each clip muted on a phone with the platform buttons over it. Compare groups of ten or more clips, and list sales, festivals and press in the same days.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Ask which platforms the person uses and whether the store page is live. If it is not, say that first. Build a clip log with one row per post and the fields: date, platform, idea, length, views, average watch time, finish rate, shares, store visits, wishlists above the normal day. Read exports the person provides and compute views per wishlist over groups of at least ten clips. Label it an estimate, because Steam cannot attribute most of it. Find candidate moments in the build that read without sound, and prepare tall captures with the interface inside the safe area. Draft captions and tagged store links. The person chooses, posts and answers comments. Never post, buy views or run accounts.

- **Unity:** Add a 1080x1920 Game view preset and record it with the Unity Recorder. Frame with a second camera for tall clips, and move interface elements with a tall Canvas layout instead of cropping the wide one.
- **Unreal:** Set a 1080x1920 output in Movie Render Queue, or run the game in a tall window with -ResX=1080 -ResY=1920 -windowed. Check the field of view: the horizontal one becomes very narrow.
- **Godot:** Override the window size to 1080x1920 and record with --write-movie. Use a separate export preset or feature tag so that the capture layout never ships by accident.

## Traps

Posting before the store page exists, so that nobody can wishlist. Chasing a trend that has nothing to do with the game. Leaving out the name of the game. Comparing views between platforms as if they counted the same thing. Trusting link statistics alone: Steam says few people are logged in inside a social app's own browser, and it cannot follow someone who later searches for the game. Giving up after three clips, or changing everything after one.

## In VR

Show the player and what they see together, because a headset view alone hides the body movement. Smooth the head motion, keep the hands in the tall frame, and leave out shots with fast turns.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [This game used TikTok to get 120m views, 60k Steam wishlists!](https://www.gamedeveloper.com/game-platforms/this-game-used-tiktok-to-get-120m-views-60k-steam-wishlists-) (Simon Carless, with Alex Estevan of Round Toast Studios, 2022). Full account numbers, the types of clip that worked, hours per clip and the rate of about one wishlist in 2,000 views.
- [From 400 to 20,000 wishlists with 1 video: How Tiktok can make your game go viral](https://www.gamedeveloper.com/game-platforms/from-400-to-20-000-wishlists-with-1-video-how-tiktok-can-make-your-game-go-viral) (Adrien Laurent, 2022). The Matriarch: two nearly equal cuts with 10,000 and 7 million views, and the help of a demo and a Steam festival.
- [Seven great tips for marketing your indie game on Tiktok](https://howtomarketagame.com/2022/02/07/seven-great-tips-for-marketing-your-indie-game-on-tiktok/) (Chris Zukowski, with the developer of I Just Want to be Single!!, 2022). 571,000 views and about 2,900 wishlists from one clip, and the Steam searches that followed it.
- [Real data: how CloverPit hit 750k sales in 2 weeks](https://newsletter.gamediscover.co/p/real-data-how-cloverpit-hit-750k) (Simon Carless, GameDiscoverCo, 2025). A publisher compares the same clips on Reels, TikTok and Shorts, and says how much they mattered.
- [UTM Analytics (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/utm_analytics) (Valve). What a tagged link can measure, and why visits from social apps mostly cannot be tied to a wishlist.
- [What are 'Engaged' Views on YouTube?](https://blog.youtube/inside-youtube/engaged-views-youtube-explained/) (YouTube, 2026). The change of August 24, 2026: a view counts from the first frame, and an engaged view is the older, stricter count.
- [Instagram media insights (Instagram Platform reference)](https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights) (Meta). How Instagram defines views, average watch time and skip rate.
- [Winning at game discovery on TikTok (& Instagram Reels!)](https://newsletter.gamediscover.co/p/winning-at-game-discovery-on-tiktok) (Simon Carless, with Adriaan de Jongh, 2023). Secret Shuffle: one clip with 6.9 million views on TikTok, later posted on Reels, and the installs that followed.
- [Indie Dev Timeline for How Many Dudes](https://blog.bscotch.net/post/indie-game-dev-timeline-for-how-many-dudes/) (Butterscotch Shenanigans, 2026). Views and wishlists for each YouTube Short of one game, from the first prototype on.
  - Verified fact: First week of each Short in 2025: 40,000 views and 293 wishlists, 113,000 and 446, two together 17,000 and 113, 941,000 and over 2,000. For older Shorts that got new views in 2026, the team guessed about 1 wishlist per 1,000 views.
