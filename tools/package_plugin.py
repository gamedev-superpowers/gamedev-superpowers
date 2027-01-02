"""Write the plugin on its own: the folder CI copies to the gamedev-superpowers-plugin repository.
Usage:
  python tools/package_plugin.py <folder>
  python tools/package_plugin.py <folder> --openai plugin.zip

The folder holds what an agent installs and nothing of the website. It is what Claude Code, Codex and
Gemini CLI install from. The ZIP is the upload for OpenAI's plugin directory, which refuses hooks."""
import argparse
import json
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COPIED = ("skills", "hooks", "assets", ".claude-plugin", ".codex-plugin", ".antigravity-plugin", ".cursor-plugin", ".agents", "gemini-extension.json", "LICENSE")
OPENAI = ("skills", "assets", "LICENSE")
CODEX = ".codex-plugin/plugin.json"
MANIFESTS = (".claude-plugin/plugin.json", CODEX, ".cursor-plugin/plugin.json", ".antigravity-plugin/plugin.json", "gemini-extension.json")


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def dump(fields):
    return json.dumps(fields, indent=2, ensure_ascii=False) + "\n"


def write_folder(folder):
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    for name in COPIED:
        source = ROOT / name
        if source.is_dir():
            shutil.copytree(source, folder / name, ignore=shutil.ignore_patterns("__pycache__"))
        else:
            shutil.copy2(source, folder / name)
    shutil.copy2(ROOT / "tools/plugin-readme.md", folder / "README.md")


def write_zip(target):
    manifest = load(CODEX)
    del manifest["hooks"]
    del manifest["mcpServers"]  # nobody has confirmed that the directory takes a server that runs on the machine
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(CODEX, dump(manifest))
        for name in OPENAI:
            source = ROOT / name
            files = sorted(source.rglob("*")) if source.is_dir() else [source]
            for file in files:
                if file.is_file() and "__pycache__" not in file.parts:
                    archive.write(file, file.relative_to(ROOT).as_posix())


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, help="Emptied first, then written")
    parser.add_argument("--openai", type=Path, help="Also write the ZIP for OpenAI's plugin directory")
    args = parser.parse_args()
    assert ROOT != args.folder.resolve() and args.folder.resolve() not in ROOT.parents, "Give a folder of its own"
    assert not args.folder.exists() or (args.folder / "gemini-extension.json").exists(), f"{args.folder} is not a packaged plugin"

    versions = {path: load(path)["version"] for path in MANIFESTS}
    assert len(set(versions.values())) == 1, f"The manifests disagree on the version: {versions}"
    write_folder(args.folder)
    if args.openai:
        write_zip(args.openai)
    files = [file for file in args.folder.rglob("*") if file.is_file()]
    print(f"{args.folder}: {len(files)} files, {sum(file.stat().st_size for file in files) / 1048576:.1f} MiB")


if __name__ == "__main__":
    main()
