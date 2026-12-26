# The code is hard to change

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** List the files you touch to add one new item of the same kind. Copied code points to composition or data, scattered flags to states, and unrelated files to events or services.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Ideas and prototypes

- Every interaction requires bespoke level scripting: [Systemic toys & emergence](../lessons/emergent-play-systems.md)

## Story and dialogue

- writers need a programmer to add a line: [Dialogue scripting](../lessons/dialogue-scripting.md)

## HUDs and menus

- UI code is tangled with gameplay code: [UI architecture](../lessons/ui-architecture.md)

## Gameplay systems

- boolean flags like isJumping && !isAttacking everywhere: [Finite state machine](../lessons/state-machine.md)
- every new ability needs changes to the character class; cooldowns, costs and stuns are implemented slightly differently in each ability; abilities check each other with long chains of booleans or casts: [Ability systems: tags, costs, cooldowns](../lessons/gameplay-ability-system.md)

## Architecture

- a new enemy type needs copy-pasted code from two existing classes; base classes full of flags like canFly, isPickup, isDestructible; changing a base class breaks unrelated objects; one script file is thousands of lines and every bug fix touches it; designers wait on programmers for every new object variant: [Component composition over inheritance](../lessons/component-composition.md)
- every balance change needs a programmer and a rebuild; the same numbers appear as magic constants in many scripts: [Data-driven design](../lessons/data-driven-design.md)
- rebinding controls requires changing gameplay code; AI uses different code paths than the player and behaves inconsistently: [Command pattern](../lessons/command-pattern.md)
- porting to a new platform means editing dozens of files that call platform APIs: [Service locator and dependency injection](../lessons/service-locator-and-dependency-injection.md)
- hard to multithread because every object touches every other: [Data-oriented design and ECS](../lessons/data-oriented-design.md)
- designers need a programmer for every scripted scene: [A tiny scripting VM](../lessons/script-vm.md)

## AI and navigation

- AI logic is a huge if/else nobody can change: [Behavior trees and utility AI](../lessons/behavior-trees.md)

## Big scenes

- deleting an unused asset breaks references in unrelated levels: [Soft references and async loading](../lessons/async-asset-loading.md)
- moving doors or platforms need special-case code to draw and collide: [BSP trees](../lessons/bsp-trees.md)

## Making the game

- the designer and the programmer each assumed the other had decided how it behaves: [Who does what on a game team](../lessons/roles-on-a-game-team.md)

## Money and contracts

- paying a freelance artist or programmer: [Game contracts](../lessons/game-contracts.md)

## Where engines come from

- writers cannot add dialogue without a programmer: [How one game's code became an engine](../lessons/first-game-engines.md)
