#!/usr/bin/env python3
"""Verify and unpack the pinned workflow for a legacy MDT plan."""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory


ARCHIVE_DIR = Path(__file__).resolve().parent
BUNDLED = "0.11.1-beta"
TRACE_RELEASES = ("0.13.0-alpha", "0.13.0-alpha.1")


def compatible_releases(state):
    if isinstance(state, dict):
        if state.get("pipeline") == "mdt-pipeline-e2e" and state.get("version") == 4:
            return (BUNDLED,)
        if state.get("pipeline") == "mdt:pipeline-e2e" and type(state.get("schemaVersion")) is int:
            if state["schemaVersion"] == 1:
                return TRACE_RELEASES
    raise ValueError("Unsupported legacy pipeline state format.")


def prepare(release, destination):
    releases = json.loads((ARCHIVE_DIR / "releases.json").read_text())
    archive = ARCHIVE_DIR / f"{release}.tar.gz"
    if hashlib.sha256(archive.read_bytes()).hexdigest() != releases[release]["sha256"]:
        raise ValueError(f"Archive checksum mismatch for {release}.")
    if destination.exists() or destination.is_symlink():
        raise ValueError(f"Choose a new extraction directory. Already exists: {destination}")
    with TemporaryDirectory(prefix="mdt-legacy-", dir=destination.parent) as temp:
        extracted = Path(temp) / "release"
        extracted.mkdir()
        subprocess.run(["tar", "-xzf", str(archive), "-C", str(extracted)], check=True)
        extracted.rename(destination)

    if release == BUNDLED:
        return {
            "release": release,
            "package": str(destination / "prompts/mdt"),
            "pipeline": str(destination / ".agents/skills/mdt-pipeline-e2e/SKILL.md"),
        }

    package = destination / "mdt"
    pipeline = package / "skills/pipeline-e2e"
    return {
        "release": release,
        "package": str(package),
        "pipeline": str(pipeline / "SKILL.md"),
        "validator": str(pipeline / "scripts/validate-state.py"),
        "trace_bin": str(destination / "bin"),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state", type=Path, help="Existing pipeline state file")
    parser.add_argument("--release", choices=(BUNDLED, *TRACE_RELEASES), help="Known original workflow release")
    parser.add_argument("--output", type=Path, required=True, help="New directory under an existing parent")
    args = parser.parse_args()
    try:
        release = args.release
        if args.state:
            state = json.loads(args.state.read_text())
            compatible = compatible_releases(state)
            if release and release not in compatible:
                raise ValueError(f"Release {release} does not match the saved state format.")
            release = release or compatible[-1]
        if not release:
            raise ValueError("Pass --state or choose an explicit --release.")
        destination = args.output.absolute()
        print(json.dumps(prepare(release, destination), indent=2))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
