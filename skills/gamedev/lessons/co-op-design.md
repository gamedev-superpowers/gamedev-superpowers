# Co-op design

Also called: co-op, cooperative multiplayer, couch co-op, revive, downed state, player scaling, quarterbacking, alpha player, asymmetric co-op, ping system, friendly fire, drop-in drop-out.

Give each player moments that only somebody else can get them out of. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/co-op-design/

## Symptoms

- one player does everything and the others just follow
- my friend keeps telling everyone what to do
- everyone runs off on their own
- it is trivial with four players
- it gets harder the more friends join
- when I die I watch for ten minutes
- my friend cannot join mid game
- nobody talks while playing
- friendly fire just causes fights
- the co-op feels like two single players side by side

## Use it when

Build it in from the first prototype when friends playing together is the point. Hazelight designs two different characters from the start and treats that as different work from adding a second player to a solo game. If your game is about mastery at your own pace, a shared world or leaderboards may serve friends better than co-op.

## Not when

Do not add co-op late to a game whose levels and abilities assume one player and expect it to create teamwork. Do not require a partner for progress if most buyers will play alone and you have no bot. Do not scale enemy damage, enemy health and enemy count all at once.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- what one player cannot do alone: whether partners matter
- who knows what: talking, and one player directing the rest
- role differences: whether each player has a job
- downed time, revive time and limits: how tense a rescue is
- return after death: how long anyone sits out
- enemy health, count and damage per player: difficulty by group size
- shared or personal loot and ammo: cooperation or quarrels
- friendly fire: care against griefing
- pings and voice: whether strangers can coordinate
- camera, split screen and distance: whether players see each other
- join, leave and bot rules: whether a session survives

## Shipping bar

What a shipped version does that a first working version leaves out: Straying from the group is made dangerous by the enemies, with no invisible leash or teleport to pull stragglers back.

Signs of the first-try version, to look for in a render or a run:
- one player can clear a room while the rest watch
- a wall or a warping teammate holds the group together
- a downed player can only wait
- the fight is the same for two players and for four

From [Replayable Cooperative Game Design: Left 4 Dead](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ReplayableCooperativeGameDesign_Left4Dead.pdf).

## Targets and checks

Test with pairs who know each other and with strangers. Record who issues instructions and who acts, how often each player is downed and by what, seconds spent dead or waiting, and clear rate and time for every group size. Have one player leave mid-fight and join mid-fight. Play once with voice off and check the game can still be finished. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make at least one situation a single player cannot resolve: a grab only a teammate breaks, information only one screen shows, or two actions needed at once. Add a downed state before death with a hold-to-revive that damage interrupts, a limit on how often one player can be downed, and a later return for the dead. Add a context ping that works without voice. Recount players on every join and leave and scale enemy health or count from that number, keeping the share of health a wounded enemy has left. Keep damage per hit unchanged at first (Diablo III settled on +75% monster health per extra player). Let a bot or nothing replace a leaver without breaking the objective. Log revives, damage share, distance between players and deaths by group size.

- **Unity:** Netcode for GameObjects with health and down state in server-written NetworkVariables; the Input System's PlayerInputManager for local players joining; rescale in the client connected and disconnected callbacks.
- **Unreal:** Replicate down state from the server, model revive as a Gameplay Ability System ability with a cancel tag on damage, and rescale in the GameMode's PostLogin and Logout.
- **Godot:** MultiplayerSpawner for players and MultiplayerSynchronizer for their state; rescale on the multiplayer peer_connected and peer_disconnected signals.

## Traps

Two copies of the same character with the same job. A required partner action that only waits for both to stand on a button. Forcing the group together with invisible walls. Raising enemy damage with player count, so bigger groups die faster. A downed or dead player with nothing to do for minutes. Friendly fire or shared loot that starts arguments you did not mean to start. No way to talk without a microphone.

## Build it in this order

1. One problem that neither player can solve alone, with two players on one machine. Done when the stuck one calls out.
2. Downed and revive. Done when a rescuer sometimes decides to wait.
3. A ping that works without a voice. Done when a pair finishes with microphones off.
4. Scaling. Time the same fight with one, two, three and four players.
5. Joining, leaving and coming back from death. Drop a player in the middle of a fight and see that it can still be won.
6. A second character with another job. Done when testers argue about who plays which.

## In VR

Hands make good co-op: passing an item or pulling a friend up reads at once. Never drag or tip a downed player's camera, and give a ping that works with a pointing hand for players who will not speak to strangers.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Replayable Cooperative Game Design: Left 4 Dead](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ReplayableCooperativeGameDesign_Left4Dead.pdf) (Michael Booth, 2009, The slides headed Requiring Cooperation). How enemies, shared supplies and helpless states make cooperating the only way to win.
- [Keep it Together: Encouraging Cooperative Behavior During Co-op Play](https://www.youtube.com/watch?v=uViXS7ozcM8) (Patrick Redding (Ubisoft Toronto), 2011, Minutes 19 to 35). A range of co-op devices, from tethers the player cannot avoid to help that is offered freely.
- [It Takes Two lovingly marries story and gameplay together](https://www.unrealengine.com/developer-interviews/it-takes-two-lovingly-marries-story-and-gameplay-together) (Unreal Engine, with Josef Fares, 2021). Why a studio designs two different characters from the start instead of adding a second player.
- [Finding the fun in bomb defusal with Keep Talking and Nobody Explodes](https://gamedeveloper.com/design/finding-the-fun-in-bomb-defusal-with-i-keep-talking-and-nobody-explodes-i-) (Game Developer, on Ben Kane's GDC talk, 2016). Splitting information so that talking is the game.
- [Mitigating quarterbacking in cooperative games](https://donteatthemeeples.substack.com/p/mitigating-quarterbacking-cooperative-games) (Don't Eat the Meeples). Ways board games stop one player from taking over, from hidden cards to real time.
- [Diablo 3 hotfix removes monster damage boost in co-op](https://www.pcgamer.com/diablo-3-hotfix-removes-monster-damage-boost-in-co-op-inferno-teams-breathe-sigh-of-relief) (PC Gamer, 2012). A shipped game dropping damage scaling while keeping health scaling.
- [1.0.4 Systems Preview](https://news.blizzard.com/en-us/article/6923456) (Blizzard Entertainment, 2012, So Happy Together). Blizzard's own figures for monster health per extra player, before and after, with the reason.
