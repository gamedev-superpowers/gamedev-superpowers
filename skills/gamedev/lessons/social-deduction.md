# Social deduction

Also called: social deduction, hidden roles, hidden traitor, impostor, Mafia game, Werewolf game, Among Us like, emergency meeting, ghosts, player elimination, proximity voice chat, fake tasks.

A few players know the secret, the rest argue about it, and the dead need something to do. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/social-deduction/

## Symptoms

- impostors always get caught
- impostors always win
- nobody says anything in the meeting
- the vote feels random
- players leave when they die
- players quit when they are not the impostor
- cheaters can see who the impostor is
- new players get voted out first
- dead players tell the living who did it
- the chores are boring busywork

## Use it when

Choose it when your players will talk, by voice or face to face, and enjoy accusing friends. It works with simple art and short rounds. It is the wrong choice for a solo game, for a pair, or for strangers with no way to speak. For a group that wants to work together without a traitor, make a co-op game.

## Not when

Do not build it for solo or two-player play, or for platforms where your players cannot talk or type quickly. Do not add many special roles before the plain two-sided round produces arguments. Do not trust clients with hidden roles.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- number of impostors per player count: which side wins
- what a player can see: how much can be checked
- kill cooldown: pace and chances to be witnessed
- chore length and visible chores: alibis and time to watch
- meeting and vote timers: how far an argument gets
- what a vote-out reveals: how fast suspicion narrows
- meeting calls allowed: who can force a talk
- map layout and sight lines: where kills can hide
- powers and chat for the dead: whether they stay
- voice, proximity or text: who speaks up
- lobby and matchmaking: whether friends and newcomers fit

## Targets and checks

Record win rate per team for every player count, meeting length, share of votes skipped, how often each player speaks, and how many leave after dying or after role reveal. Inspect network traffic of a crew client for other players' roles and unseen positions. Play with one group of strangers as well as friends and ask after each round what evidence they used. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make the server (or host) the only owner of roles and of who can see whom; replicate to each client only what its character may know. Build the round as a state machine: role reveal, action, meeting, vote, result, and check for a winner after every kill and vote. Action phase: movement, chores that can be faked, kill with cooldown, report and a call-meeting button. Meeting: who reported, where, who is dead, discussion timer, then a vote with a skip option. Allow 4 to 10 players at first, one impostor at small tables and a second from 8, and expose every timer and cooldown as a lobby setting. Give the dead a separate channel and something that still affects the outcome. Log each death, vote and winner by player count.

- **Unity:** Netcode for GameObjects: keep roles on the server and send them by targeted RPC or an owner-read NetworkVariable; hide and reveal players with NetworkObject.NetworkHide and NetworkShow as sight changes, because CheckObjectVisibility only runs when a client connects or the object spawns.
- **Unreal:** Keep roles in server state or owner-only replicated properties on PlayerState; cull what a client receives by overriding IsNetRelevantFor; drive phases from GameMode and GameState.
- **Godot:** The server holds roles and sends them with rpc_id; MultiplayerSynchronizer with add_visibility_filter or set_visibility_for decides which peers receive each player.

## Traps

Sending every role or position to every client, so a modified game shows the impostor. Chores so hard or urgent that nobody has time to watch each other. Leaving the dead with nothing to do, or letting them tell the living whom they saw. Clocktower's dead may talk, because dying there does not show them the killer. One clue that proves guilt outright. Balancing only one player count. No way to mute or report, in a game that asks strangers to accuse each other.

## Build it in this order

1. A paper version with friends. Done when somebody defends a claim about who was where.
2. Roles, meeting and vote, with the roles kept on the server. Done when the traffic of a crew client holds no other role.
3. Movement, sight and killing with a cooldown. Done when bodies are found that nobody saw fall.
4. Chores in separate rooms that can win the game. Done when accusations name a place or a time.
5. Something that counts for the dead. Done when most of them stay until the result.
6. Settings and a win log for each table size, and mute and report before strangers play.

## In VR

Proximity voice makes overheard lies part of the game, and ghosts need their own audio so the dead can tell who is alive. Voting by pointing or pressing a large button works better than small menus, and mute and block must be reachable at once.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Emergency Meeting! It's the 'Among Us VR' Postmortem](https://www.youtube.com/watch?v=m6c3y6MK-AU) (Schell Games, 2023, Minutes 14 to 17 and 42 to 46). Ghosts, proximity voice and why matches emptied out, from the team that rebuilt the game.
- [Innersloth reveals how Among Us changed during development and more](https://nintendoeverything.com/innersloth-reveals-how-among-us-changed-during-development-and-more/) (Nintendo Everything, with Forest Willard, 2021). How a party game became a ship with chores, and the crisis version that was dropped.
- [Secret Hitler: Designing Conflict & High-Tension Moments](https://www.youtube.com/watch?v=6-IJZrrMFpE) (Mike Boxleiter, 2017, Minutes 9 to 19). What each side knows, how a random deck gives liars cover and how tension is kept to the end.
- [Blood on the Clocktower: Rules Explanation](https://wiki.bloodontheclocktower.com/Rules_Explanation) (The Pandemonium Institute). A full answer to player elimination: the dead still talk, win and vote once.
- [A mathematical model of the Mafia game](https://arxiv.org/pdf/1009.1031) (Piotr Migdał, 2013). How the winning chance moves with team sizes, including the odd and even effect.
- ['Among Us' developers promise to fix the most boring part of the game](https://www.inverse.com/gaming/among-us-ghost-update) (Inverse, 2020). The developers on how dull it was to die first and why changing ghosts is hard to balance.
- [Among Us on Steam](https://store.steampowered.com/app/945360/Among_Us/) (Innersloth). The rules of the best known video game version in a few lines, with its player counts.
