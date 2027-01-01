# A tiny scripting VM

Also called: bytecode, program counter, instruction budget.

Pause a scripted patrol and resume at the right instruction. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/script-vm/

## Symptoms

- one script with an endless loop freezes the game
- one guard waiting stops all the others
- a resumed script starts its wait again
- designers need a programmer for every scripted scene
- I want players to write scripts for my game safely

## Use it when

Use a script machine when designers or players write behavior that must pause and resume, when a new script should not need a rebuild of the game, or when a broken script must not freeze everything. If programmers write all the behavior, coroutines in the engine's own language do the same with better tools. For a full language, embed Lua before you design one; writing your own pays off for a small set of commands such as move, wait, say and jump.

## Not when

Prefer a small state machine when behavior has only two fixed states.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The instruction budget: whether a runaway script can hold the frame.
- What yields: a wait or a walk that does not return control blocks everyone else.
- Cost of the functions a script calls: one path search costs more than thousands of instructions, so budget them separately.
- How often scripts run: most need a few ticks a second, not every frame.
- The language itself: a full scripting language with coroutines may remove the need for this.

## Targets and checks

Run two actors on one program from different points and assert each keeps its own index and timer. Run a script that jumps to itself: the tick must return within the budget, a warning must name the script, and the other actors must have moved. Assert that WAIT 1.0 takes one second at 30 and at 144 updates a second, within one tick. Load scripts with an unknown opcode, a jump outside the program and a wrong argument, and assert each is refused before it runs. Save in the middle of a wait, load, and assert the actor finishes the same wait. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First check whether Lua, the engine's coroutines or its visual scripting already covers the need. If not: compile scripts to an array of {opcode, argument} that all actors share, and keep per actor only an instruction index, a wait timer and a few variables. Each tick, subtract dt from the timer; when it is over, run at most 100 instructions, moving the index forward before each one takes effect. WAIT and long actions (walk there, play a line) return control until they finish. When the budget runs out, log the script and line, and continue from there next tick. Cap the total too, for example 1 ms for all scripts, and start the next frame with the actor that was skipped. Before running a script check every opcode, jump target and argument type once, and give scripts only the functions you list, never the file system or the network. Keep a table from instruction to source line for errors, and save index, timer and variables with the game.

- **Unity:** For behavior written by programmers use coroutines or async methods. For scripts loaded as data, tick your interpreter from one manager's Update, or embed a Lua interpreter written in C#; check that it works with IL2CPP on your targets.
- **Unreal:** Blueprint is already a bytecode machine with latent actions and a loop limit (Maximum Loop Iteration Count in Project Settings). For scripts from outside the project, tick your own interpreter from a World Subsystem or link Lua as a third-party module.
- **Godot:** GDScript with await covers scripts that ship with the game. Do not load GDScript written by players: it can do anything the game can. For those, keep the program in JSON or a Resource you build yourself, and the state per node.

## Traps

Thinking that a script which pauses is also safe: pausing shares time and protects nothing. Running scripts from strangers without first checking every instruction, every jump target and every game function they may call.

## In VR

Keep script work off the headset pose submission path.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Lua 5.4.9 source code - lvm.c](https://www.lua.org/source/5.4/lvm.c.html) (Lua). Trace instruction fetch, dispatch and jumps in a production register machine.
- [Bytecode](https://gameprogrammingpatterns.com/bytecode.html) (Robert Nystrom). Build a compact instruction set for game behavior.
- [Lua 5.4 Reference Manual](https://www.lua.org/manual/5.4/manual.html) (Lua). Check coroutine yields and instruction-count hooks for host supervision.
- [A Virtual Machine](https://craftinginterpreters.com/a-virtual-machine.html) (Robert Nystrom). Step through a dispatch loop and watch how the instruction pointer changes at each fetch.
- [The Implementation of Lua 5.0](https://www.lua.org/doc/jucs05.pdf) (Roberto Ierusalimschy, Luiz Henrique de Figueiredo, Waldemar Celes, 2005). The authors of a scripting language widely used in games explain its insides: a register-based virtual machine, tables used as arrays, closures and coroutines.
