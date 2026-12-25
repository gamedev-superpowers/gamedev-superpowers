# Building a community

Also called: discord server, player community, community management, onboarding, closed beta, moderators, retention, fans, followers, community server, fan community, hang out.

Open a place when you can give people something to do there, and when you can keep showing up. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/building-a-community/

## Symptoms

- should I make a discord for my game
- my discord server is dead
- nobody talks in my game's community
- how do I get the first members
- running the community takes all my time
- how do I find fans for my game
- get players talking to each other
- where should players hang out
- is it worth opening a server before release

## Use it when

When there is something people can do together now or within a few weeks: a playtest, a demo with choices to compare, a multiplayer game that needs partners, mods or levels to share. And when one named person has weekly hours for it. Wait if the game cannot be shown yet, or if the only plan is to post news. A short single-player game may do better with a mailing list and Steam announcements than with a server that goes quiet.

## Not when

Do not create the server, invite, message or post for the person, and never write as if a member or fake activity. Do not collect chat names or addresses in the game without saying why. Check the age rules of the platform and of your audience before inviting children, and do not put the invite in a game made for them. Do not promise members or sales. Do not propose a daily event or a custom bot to a team that has no hours for it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- reason to join: whether strangers bother
- timing: how long interest must be kept alive
- onboarding: whether a newcomer does anything
- weekly event: a reason to return
- developer replies: whether people feel heard
- number of channels: how alive each one looks
- moderators: your hours and the tone
- automation: repeated work you do not do by hand
- a playable build: something to talk about
- platform: Discord, Steam discussions or a forum

## Targets and checks

Click the invite on a signed-out device: it must not expire and must land in the rules channel. Join with a new account and time how long until the first thing to do: under 1 minute. At the review date, count people who wrote and people who came back a second week, and compare hours spent with the hours promised.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before proposing a community, ask: what a player could do there this month (playtest, demo, finding partners, sharing levels), the release date, who runs it and for how many hours in a bad month, and where players already talk. If there is no activity or no named person, say so and recommend store announcements and a mailing list instead. Otherwise draft a one-page plan: the reason to join, at most 5 channels, short rules with what leads to a timeout or a ban, a two-step onboarding (accept rules, pick one thing), one weekly event, a second moderator with covered hours, a review date 4 weeks after opening with the numbers to read, and what the place becomes after release. In the game, add an invite button on the title screen or credits that uses a permanent link stored in one config value, opens only on a click and can be removed per platform. The person creates the server, invites people and writes in it.

- **Unity:** Open the invite with Application.OpenURL from a menu button. Keep the address in a ScriptableObject or remote config so a changed invite needs no code change.
- **Unreal:** Call Launch URL (UKismetSystemLibrary::LaunchURL) from the menu widget, with the address in a config .ini entry.
- **Godot:** Call OS.shell_open(url) from a Button's pressed signal. Store the address as a custom project setting.

## Traps

Opening the server before there is anything to do. Twenty channels for forty people, so that each one looks dead. Counting members instead of people who write and come back. An invite link that expires. Running a daily game so large that it eats the time for the real one. Using the server only to push news. Waiting for a fight before writing rules or asking a second person to help.

## In VR

Do not throw the player out of the headset without warning: say that the link opens on the desktop, or show a short address and a code on a panel.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Game Discoverability Day: Building a Community for Your Game from Scratch](https://www.youtube.com/watch?v=Zg7tRh0k_a8) (Mike Rose, No More Robots, 2019, 16:48 the hook, 23:40 the beta, 50:22 when to open). A publisher walks through the whole setup, what a reason to join did, and what it cost in time.
- [Devs share tips on using Discord to build a pre-release community](https://www.gamedeveloper.com/business/devs-share-tips-on-using-discord-to-build-a-pre-release-community) (Game Developer, with Pocketwatch Games and Boss Key, 2017). How a three-person team gated an alpha, shared the work with volunteers and answered fewer repeat questions.
- [How Sabotage Studio Turned Their Discord Server Into an Interactive Game Universe](https://discord.com/blog/pushing-the-boundaries-of-discord-sabotage-studios-server-experience) (Discord, 2026). Keeping a single-player audience through a long gap, with bots doing the repeated work. Discord tells its own success story.
- [How Do I Create a Community For My Game?](https://docs.discord.com/developers/game-development/how-to-create-a-community-for-your-game) (Discord, 2026). Channels to start with, onboarding, moderation settings and where to put the invite, read in December 2026. Written by the platform, which wants you to use it.
- [A Marketing Double-Bill: Online Festivals and Free During Development](https://gdcvault.com/play/1035077/Independent-Games-Summit-A-Marketing) (Walt Destler and others, GDC, 2023). The summary tells how Cosmoteer was free to play through most of development before Early Access. Only the summary was read.
- [Pride and Professionalization in Volunteer Moderation](https://tsjournal.org/index.php/jots/article/download/34/16/117) (Joseph Seering, Brianna Dym, Geoff Kaufman and Michael Bernstein, 2022). Interviews with Discord moderators, some of whom spend dozens of hours a week on it.
- [Finding, Choosing, and Managing Moderators](https://gamedeveloper.com/business/finding-choosing-and-managing-moderators) (Victoria Tran, Kitfox Games). When a small studio needs a moderator, how to ask somebody and what you owe them.
