# Late, lost or ignored input

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Is the press lost or only late? A lost press needs a timing window. A late one needs you to find where the delay enters: display, animation, update order or network.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## What a game is made of

- the game freezes while it waits for input: [Turns, real time and hybrids](../lessons/time-space-and-game-logic.md)

## Genres

- the ship feels slippery or sluggish: [Bullet hell](../lessons/bullet-hell.md)
- the server lags with many players: [Battle royale](../lessons/battle-royale.md)

## Game feel

- players press buttons twice; rhythm inputs feel off on TVs; online shooting feels unresponsive: [Feedback latency](../lessons/feedback-latency.md)

## Moving a character

- turning around is sluggish: [Acceleration and friction](../lessons/acceleration-and-friction.md)
- players say 'I pressed jump!' at ledges; jumps at the end of platforms get eaten: [Coyote time](../lessons/coyote-time.md)
- inputs pressed slightly early are ignored; combos drop; game feels unresponsive while landing or recovering: [Input buffering](../lessons/input-buffering.md)
- I pressed jump just after leaving the wall and nothing happened: [Wall jumps and wall slides](../lessons/wall-jumps.md)
- I pressed dodge and nothing happened: [Dash and dodge roll](../lessons/dash-and-dodge-roll.md)
- swimming feels sluggish: [Swimming](../lessons/swimming.md)
- the game feels unresponsive on a phone but fine on a pad: [Touch controls](../lessons/touch-controls.md)

## Combat

- attacks feel sluggish or unresponsive; a dodge pressed during an attack is ignored: [Attack phases and cancel windows](../lessons/attack-phases-and-cancel-windows.md)

## Aiming and shooting

- turning feels floaty or laggy with the mouse: [Mouse look](../lessons/mouse-look.md)
- controller aim feels sluggish: [Stick dead zones](../lessons/stick-dead-zones.md)

## HUDs and menus

- the interface feels dead and unresponsive: [Interface sounds](../lessons/interface-sounds.md)
- menus feel slow and sluggish: [Menu motion](../lessons/menu-motion.md)
- menu input also moves the character behind the menu: [Menus with a controller](../lessons/controller-menus.md)
- inventory with hundreds of items lags: [UI architecture](../lessons/ui-architecture.md)

## Animation principles

- attacks feel sluggish: [Timing and spacing](../lessons/timing-and-spacing.md)

## Sound and music

- sound lags behind input: [Audio latency and buffer size](../lessons/audio-latency.md)

## Game loop and time

- the camera lags one frame behind the player; my input arrives a frame late: [What happens in a frame?](../lessons/anatomy-of-a-frame.md)
- the mouse feels laggy with VSync on; controls feel delayed on some computers; Aim lags behind the mouse when the GPU queue fills: [From click to photon](../lessons/input-latency.md)

## Math you can see

- camera gets sluggish when the frame rate drops: [Smooth damping](../lessons/smooth-damping.md)
- sword lags one frame behind the hand: [Transform hierarchies](../lessons/transform-hierarchies.md)

## Gameplay systems

- multiplayer abilities desync or feel laggy because prediction was added per ability: [Ability systems: tags, costs, cooldowns](../lessons/gameplay-ability-system.md)

## Architecture

- a weapon visibly lags one frame behind the hand: [Update order and tick groups](../lessons/update-order-and-tick-groups.md)

## A faster frame

- the game feels sluggish even at a good frame rate: [CPU-bound or GPU-bound: where did my frame go](../lessons/cpu-vs-gpu-bound.md)
- the frame counter is high but the game feels laggy: [Frame generation](../lessons/frame-generation.md)

## Big scenes

- the input assembler limits throughput: [Meshlets and mesh shaders](../lessons/mesh-shaders.md)

## Multiplayer

- your own character responds a ping-length after you press a key; movement feels fine on LAN but terrible at 100 ms: [Client-side prediction and reconciliation](../lessons/client-prediction.md)
- input feels delayed by a fixed amount even on a LAN: [Deterministic lockstep and input replays](../lessons/deterministic-lockstep.md)
- online inputs feel delayed: [Rollback netcode](../lessons/rollback-netcode.md)
- a shield or parry was pressed in time and did not count: [Who shot first: Halo: Reach networking](../lessons/who-shot-first.md)

## VR

- VR feels laggy: [Motion-to-photon latency](../lessons/motion-to-photon.md)

## Where engines come from

- scripts update in the wrong order and something lags a frame behind: [What a game engine does](../lessons/what-a-game-engine-does.md)
