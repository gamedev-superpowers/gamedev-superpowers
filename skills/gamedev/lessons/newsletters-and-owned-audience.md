# Newsletters and the audience you own

Also called: mailing list, newsletter, owned audience, double opt-in, consent, open rate, click rate, anti-spam law, steam followers.

A feed decides who sees you today, and a list of people who asked to hear from you goes where you go. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/newsletters-and-owned-audience/

## Symptoms

- should I start a newsletter for my game
- how do I get email signups
- my posts reach nobody anymore
- my newsletter open rate is high but nothing happens
- my emails go to spam
- can I email people who entered my giveaway

## Use it when

From the moment you have anything a stranger might want to hear about again, and above all if you plan to make a second game: the list carries over. Put the form where interest peaks: the end of a demo, your site, the description of a video. Skip it if you will not write at least every few months, or if your players are children and you are not ready for the rules on their data.

## Not when

Do not import, scrape or buy addresses, add people who did not ask, pre-tick a box, or send anything yourself. Do not make signup a condition for playing the game. Do not report open rate as readers. Do not state that one country's rule covers another, and do not give legal conclusions. Do not collect more than the address without a stated reason.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- where the form sits: how many see it at the moment of interest
- reason to join: how many sign up and who they are
- frequency: whether people remember you
- content: clicks and replies
- authentication and spam reports: whether mail arrives
- one tagged link: whether you can tell what worked
- store wishlists and followers: reach that needs no list
- export: whether you can leave a service

## Targets and checks

Sign up with a test address: the confirmation arrives, the record holds time and source, and no mail goes out before confirming. Click unsubscribe and check that the address stops receiving. Check the authentication results (SPF, DKIM, DMARC) in the test message's headers. Open the tagged link and confirm the store's traffic report shows it. Search the build for API keys.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before building anything, ask: where signups come from, which countries, whether children are in the audience, which sending service, how often the person can write, and what a subscriber gets. Set up: a form with one email field, an unticked consent box stating content and frequency, double opt-in, and a stored record of when and where each person agreed. Use a sending service; never send a list from a personal mailbox or from game code. In the game, add an optional signup button on the demo's end screen or the menu that opens the hosted form, or posts to the service only after an explicit tick, with no API secret in the build. Draft a welcome email and a release email with one tagged link, a postal address and an unsubscribe link. Read the current law for each country and the sender rules of the mail providers, write the date next to each, and flag questions for a lawyer. The person reviews and sends.

- **Unity:** A button that calls Application.OpenURL with the hosted form and a utm tag. Never embed the sending service's private API key in the build.
- **Unreal:** Launch URL (UKismetSystemLibrary::LaunchURL) to the hosted form from the end-of-demo widget. Keep the address in config.
- **Godot:** OS.shell_open to the hosted form. If posting in-game with HTTPRequest, send to an endpoint that holds no secret in the client and requires the consent flag.

## Traps

Adding people who never asked, such as press contacts or every address from a contest. One email a year, so that nobody remembers joining. Judging by open rate. Only ever writing “buy it”. A giveaway that brings people who want free keys and nothing else. Letting the list live in one person's account with no export. Counting on Steam followers as if they were addresses.

## The law, briefly

Read in December 2026. This is not legal advice, and children, contests or several countries are reasons to ask a lawyer.

- European Union: the ePrivacy Directive (2002/58/EC, article 13) asks for consent before marketing email to a person, with a narrow exception for your own customers who can object. Each country writes it into its own law.
- Canada: the anti-spam law (CASL) asks for express or implied consent that you can prove, your name and mailing address, and an unsubscribe honored within 10 business days.
- United States: the CAN-SPAM Act asks for honest headers, a postal address and an opt-out honored within 10 business days.

Mail providers have rules too. Gmail asks every sender to keep its spam rate below 0.3%, and anyone sending more than 5,000 messages a day to Gmail to sign mail with SPF, DKIM and DMARC and offer one-click unsubscribe.

## In VR

Typing an address in a headset is slow and error-prone: show a short link or code and let people sign up on a phone.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Build Your Own Fan Club: How to Use Your Email List](https://www.youtube.com/watch?v=jZ5H6DeaKKs) (Chris Zukowski, 2019, 7:40 consent, 10:42 the Pixel Jam comparison, 18:16 what to send). Why a list, how to grow one and what to put in it, from a developer who studies game marketing.
- [Boyfriend Dungeon: the secrets of their email marketing strategy](https://www.gamedeveloper.com/business/boyfriend-dungeon-the-secrets-of-their-email-marketing-strategy) (Chris Zukowski, with Kitfox Games, 2018). Weekly letters from the game's characters during a Kickstarter, with what worked and how few new signups it brought. The author advised the campaign.
- [How my old flop helped me to get 40 000 Newsletter Subscribers](https://www.gamedeveloper.com/business/how-my-old-flop-helped-me-to-get-40-000-newsletter-subscribers) (Nikolas Crisci, 2021). A giveaway that worked far too well, with the technical scramble, the cost and the regret.
- [Shy of 150: A part-time solo dev's first two weeks of collecting Steam wishlists](https://gamedeveloper.com/design/shy-of-150-a-part-time-solo-dev-s-first-two-weeks-of-collecting-steam-wishlists-) (Robert Seidel, Tall Tide Games, 2024). A very small list measured next to every other channel.
- [Followers](https://partner.steamgames.com/doc/marketing/followers) (Steamworks Documentation, 2026). Where a follower sees your posts and where you find the count, read in December 2026.
- [Wishlists (Steamworks documentation)](https://partner.steamgames.com/doc/marketing/wishlist) (Valve). Which emails Steam sends to people who wishlisted, and the two-week pause between them, read in December 2026.
- [Directive 2002/58/EC on privacy and electronic communications](https://eur-lex.europa.eu/eli/dir/2002/58/oj) (European Union, 2002, Article 13). The consent rule for marketing email in the EU, and its exception.
- [Getting consent to send email](https://fightspam-combattrelepourriel.ised-isde.canada.ca/site/canada-anti-spam-legislation/en/getting-consent-send-email) (Government of Canada, 2026). Express and implied consent, what each message must carry and how fast to stop, read in December 2026.
- [15 U.S. Code § 7704: Other protections for users of commercial electronic mail](https://www.law.cornell.edu/uscode/text/15/7704) (US Code, Legal Information Institute, 2026). The American requirements in the law itself (CAN-SPAM), read in December 2026.
- [Email sender guidelines](https://support.google.com/a/answer/81126?hl=en) (Google, 2026). What Gmail asks of senders, so that your mail arrives, read in December 2026.
- [About Open and Click Rates](https://mailchimp.com/help/about-open-and-click-rates/) (Mailchimp, 2026). How an open is counted and why the count can be inflated.
- [Use Mail Privacy Protection on iPhone](https://support.apple.com/guide/iphone/use-mail-privacy-protection-iphf084865c7/ios) (Apple, 2026). The setting that keeps a sender from seeing whether an email was opened.
