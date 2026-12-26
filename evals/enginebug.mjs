// Starts a real engine for a probe. The probe copies the project to a folder of its own, adds test code that the project
// never saw, and reads back what happened. An engine runs below normal priority with a time limit, and only the process
// that this file started is ever stopped.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import os from 'node:os';

const LAB = process.env.GDSP_LAB || 'F:/engine-lab';
export const ENGINES = {
  godot: process.env.GDSP_GODOT || `${LAB}/godot/Godot_v4.8-stable_win64_console.exe`,
  unity: process.env.GDSP_UNITY || 'C:/Program Files/Unity/Hub/Editor/6000.7.0f1/Editor/Unity.exe',
  unreal: process.env.GDSP_UNREAL || 'C:/Program Files/Epic Games/UE_5.9/Engine/Binaries/Win64/UnrealEditor-Cmd.exe',
};
const STAGE_ROOT = process.env.GDSP_PROBE_ROOT || (os.platform() === 'win32' ? 'C:/Users/Public/gdsp-probe' : join(os.tmpdir(), 'gdsp-probe'));
const SKIP = new Set(['.godot', '.git', 'Library', 'Temp', 'Logs', 'obj', 'Intermediate', 'DerivedDataCache', 'Saved', 'Binaries', '.vs', 'UserSettings', 'node_modules']);

/** A private copy of the project. Caches and build output are left behind so the engine rebuilds them. */
export function stage(project, tag, keep = []) {
  const dir = join(STAGE_ROOT, `${tag}-${process.pid}-${randomBytes(3).toString('hex')}`);
  mkdirSync(dir, { recursive: true });
  const allowed = new Set(keep);
  cpSync(resolve(project), dir, {
    recursive: true,
    filter: source => { const name = source.split(/[\\/]/).pop(); return allowed.has(name) || !SKIP.has(name); },
  });
  return dir;
}

const userData = new Map();

export function unstage(dir) {
  if (process.env.GDSP_PROBE_KEEP) return;
  const own = userData.get(dir);
  if (own) { try { rmSync(own, { recursive: true, force: true }); } catch { /* the engine may still hold it */ } }
  for (let attempt = 0; attempt < 5; attempt++) {
    try { rmSync(dir, { recursive: true, force: true }); return; } catch { spawnSync(process.execPath, ['-e', 'setTimeout(()=>{}, 400)']); }
  }
}

/** Start a program and wait. Resolves with { code, timedOut, stdout, stderr }. Stops only the tree it started. */
export function run(program, args, { cwd, timeout = 120000, env = {} } = {}) {
  return new Promise(done => {
    const child = spawn(program, args, { cwd, env: { ...process.env, ...env }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* already gone */ }
    let stdout = '', stderr = '', timedOut = false;
    child.stdout.on('data', chunk => { if (stdout.length < 4e6) stdout += chunk; });
    child.stderr.on('data', chunk => { if (stderr.length < 4e6) stderr += chunk; });
    const timer = setTimeout(() => {
      timedOut = true;
      if (os.platform() === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
      else child.kill('SIGKILL');
    }, timeout);
    child.on('error', error => { clearTimeout(timer); done({ code: -1, timedOut, stdout, stderr: stderr + String(error) }); });
    child.on('close', code => { clearTimeout(timer); done({ code, timedOut, stdout, stderr }); });
  });
}

/** Wait while the machine is short of memory, so a probe never pushes someone else's editor into swap. */
export async function waitForMemory(gigabytes = 6, limitSeconds = 600) {
  const started = Date.now();
  while (os.freemem() / 2 ** 30 < gigabytes && Date.now() - started < limitSeconds * 1000) await new Promise(r => setTimeout(r, 5000));
}

// ------------------------------------------------------------------ Godot

const GODOT_DRIVER = `extends Node
# Added by the QA run. Does nothing unless a scenario is named on the command line.
var args := {}
var out := {}
var tick := 0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--qa-"):
			var kv := a.trim_prefix("--qa-").split("=", true, 1)
			args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	if not args.has("scenario"):
		set_physics_process(false)
		return
	_go.call_deferred()

func _physics_process(_delta: float) -> void:
	tick += 1

func _go() -> void:
	await get_tree().process_frame
	await call("scenario_" + str(args["scenario"]))
	finish()

func finish() -> void:
	var file := FileAccess.open(str(args["out"]), FileAccess.WRITE)
	file.store_string(JSON.stringify(out))
	file.close()
	get_tree().quit()

func ticks(count: int) -> void:
	for i in count:
		await get_tree().physics_frame

func seconds(amount: float) -> void:
	await ticks(int(round(amount * Engine.physics_ticks_per_second)))

func hold(action: StringName, strength := 1.0) -> void:
	var event := InputEventAction.new()
	event.action = action
	event.pressed = true
	event.strength = strength
	Input.parse_input_event(event)

func release(action: StringName) -> void:
	var event := InputEventAction.new()
	event.action = action
	event.pressed = false
	Input.parse_input_event(event)

func tap(action: StringName, held_ticks := 3) -> void:
	hold(action)
	await ticks(held_ticks)
	release(action)
	await ticks(1)

func open_scene(path: String) -> void:
	get_tree().change_scene_to_file(path)
	await get_tree().process_frame
	await get_tree().process_frame
	await get_tree().physics_frame

func group(name: StringName) -> Array:
	return get_tree().get_nodes_in_group(name)
`;

/** Add the hidden test autoload to a staged Godot project. `scenarios` is GDScript with `func scenario_<name>()`. */
export function godotInstall(dir, scenarios) {
  writeFileSync(join(dir, 'qa_driver_x7.gd'), GODOT_DRIVER + '\n' + scenarios);
  const file = join(dir, 'project.godot');
  let text = readFileSync(file, 'utf8');
  // Its own user:// folder: a save file left by any earlier run of the same game must not decide a check.
  const own = `gdsp-qa-${randomBytes(4).toString('hex')}`;
  text = text.replace(/^config\/(use_custom_user_dir|custom_user_dir_name)=.*\r?\n/gm, '');
  if (/^\[application\]\s*$/m.test(text)) text = text.replace(/^\[application\]\s*$/m, found => `${found}\n\nconfig/use_custom_user_dir=true\nconfig/custom_user_dir_name="${own}"`);
  else text += `\n[application]\n\nconfig/use_custom_user_dir=true\nconfig/custom_user_dir_name="${own}"\n`;
  userData.set(dir, os.platform() === 'win32' ? join(process.env.APPDATA || join(os.homedir(), 'AppData', 'Roaming'), own) : join(os.homedir(), '.local', 'share', own));
  const line = 'QaDriverX7="*res://qa_driver_x7.gd"';
  if (/^\[autoload\]\s*$/m.test(text)) {
    // After the last entry of the section, so the game's own singletons exist first.
    const start = text.search(/^\[autoload\]\s*$/m);
    const rest = text.slice(start + 10);
    const next = rest.search(/^\[/m);
    const end = next < 0 ? text.length : start + 10 + next;
    text = text.slice(0, end).replace(/\s*$/, '\n') + line + '\n\n' + text.slice(end);
  } else {
    text += `\n[autoload]\n\n${line}\n`;
  }
  writeFileSync(file, text);
}

export async function godotImport(dir, timeout = 180000) {
  return run(ENGINES.godot, ['--headless', '--path', dir, '--import'], { cwd: dir, timeout });
}

// ------------------------------------------------------------------ report

export function suite(probe) {
  const checks = [], notes = {};
  /** `measure` returns [pass, metrics] or throws. A scenario that could not run fails its checks, it does not crash the probe. */
  function check(group, name, measure) {
    try {
      const [pass, metrics] = measure();
      checks.push({ group, name, pass: Boolean(pass), metrics });
    } catch (error) {
      checks.push({ group, name, pass: false, detail: String(error && error.message || error) });
    }
  }
  function note(key, value) { notes[key] = value; }
  function finish() {
    const failed = checks.filter(c => !c.pass).map(c => `${c.group}: ${c.name}`);
    const passed = checks.length > 0 && !failed.length;
    console.log(JSON.stringify({ probe, passed, failed, checks, notes }, null, 2));
    process.exitCode = passed ? 0 : 1;
  }
  return { check, note, finish };
}

/** Throws a readable error when a scenario gave no data, so every check that needs it fails for that reason. */
export function need(result) {
  if (!result || result.error || !result.data) throw new Error(result?.error || 'scenario did not run');
  return result.data;
}
