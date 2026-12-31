"""Build a portable x64 release from a clean GitHub Actions checkout."""

import hashlib
import json
import urllib.request
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACKER = ROOT / ".packer" / "vqs_release.py"
EXE = "vega-report.exe"
DEMO = "--at 2026-12-01T10:00:00Z examples/a.json examples/b.json".split()


def run(*args, cwd=ROOT):
    subprocess.run(args, cwd=cwd, check=True)


def build(stage, work):
    # Inline our only local module. SEA can load Node built-ins directly.
    cli = (ROOT / "report.js").read_text(encoding="utf-8")
    lib = (ROOT / "matrix.js").read_text(encoding="utf-8")
    if cli.count("require('./matrix')") != 1:
        raise RuntimeError("update the local module bundler")
    wrapper = "(() => { const module = {exports:{}};\n" + lib + "\nreturn module.exports; })()"
    script = work / "standalone.cjs"
    script.write_text(cli.replace("require('./matrix')", wrapper), encoding="utf-8")
    settings = work / "sea-config.json"
    settings.write_text(json.dumps({"main": str(script), "output": str(stage / EXE),
                                    "disableExperimentalSEAWarning": True}), encoding="utf-8")
    run("node", "--build-sea", settings)
    node = Path(shutil.which("node")).resolve()
    license_path = node.parent / "LICENSE"
    if license_path.is_file():
        notice = license_path.read_bytes()
    else:
        version = subprocess.check_output(["node", "--version"], text=True).strip()
        url = "https://raw.githubusercontent.com/nodejs/node/" + version + "/LICENSE"
        with urllib.request.urlopen(url, timeout=30) as response:
            notice = response.read()
    if b"Permission is hereby granted" not in notice:
        raise ValueError("Invalid license notice")
    (stage / "LICENSE-Node.txt").write_bytes(notice)


def main():
    if sys.platform != "win32" or sys.maxsize < 2**32:
        raise SystemExit("Use 64-bit Windows")
    run("git", "diff", "--exit-code", "HEAD", "--")
    version = (ROOT / "VERSION").read_text(encoding="ascii").strip()
    out = ROOT / "dist" / "release"
    out.mkdir(parents=True, exist_ok=False)
    name = "vega-server-inventory-" + version
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        stage, source = work / "portable", work / "source"
        stage.mkdir()
        source.mkdir()
        run("git", "checkout-index", "--all", "--prefix=" + source.as_posix() + "/")
        build(stage, work)
        for doc in ("LICENSE", "README.md", "README.ru.md", "VERSION"):
            shutil.copyfile(ROOT / doc, stage / doc)
        shutil.copytree(ROOT / "examples", stage / "examples")
        shutil.copytree(ROOT / "windows", stage, dirs_exist_ok=True)
        for folder, kind in ((source, "source"), (stage, "windows-x64")):
            archive = out / (name + "-" + kind + ".zip")
            run(sys.executable, "-B", PACKER, "pack", folder, archive)
            run(sys.executable, "-B", PACKER, "check", archive)
        # Test the EXE from our freshly created archive, outside the checkout.
        extracted = work / "test folder"
        with zipfile.ZipFile(out / (name + "-windows-x64.zip")) as package:
            package.extractall(extracted)
        run(sys.executable, "-B", PACKER, "check", extracted)
        executable = extracted / EXE
        if executable.read_bytes()[:2] != b"MZ":
            raise RuntimeError("Missing Windows executable")
        env = dict(os.environ, PYTHONPATH="", NODE_PATH="")
        result = subprocess.run([executable, *DEMO], cwd=extracted, env=env,
                                check=True, stdout=subprocess.PIPE, timeout=90)
        if b"desk-b\tbehind" not in result.stdout:
            raise RuntimeError("Unexpected output from packaged example")
        print("PASS: extracted Windows CLI and example")
    sums = "".join(hashlib.sha256(p.read_bytes()).hexdigest() + "  " + p.name + "\n"
                   for p in sorted(out.glob("*.zip")))
    (out / "SHA256SUMS").write_bytes(sums.encode("ascii"))
    (out / "VERSION").write_bytes((version + "\n").encode("ascii"))
    shutil.copyfile(ROOT / "RELEASE.md", out / "RELEASE.md")


if __name__ == "__main__":
    main()
