"""Start BriefReady.

Runs the Next.js development server: frontend and API routes in one
process (http://localhost:3000). For production, build and run the
standalone server instead (see README). Run from the project root:

    python main.py
"""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main() -> int:
    node = shutil.which("node")
    next_bin = ROOT / "node_modules" / "next" / "dist" / "bin" / "next"
    if node is None:
        print("node was not found on PATH. Install Node.js, then run this again.", file=sys.stderr)
        return 1
    if not next_bin.is_file():
        print("Next.js is not installed. Run npm install in the project root.", file=sys.stderr)
        return 1

    print("Starting BriefReady frontend and API at http://localhost:3000")
    print("Stop the server with Ctrl+C.")
    try:
        completed = subprocess.run(
            [node, str(next_bin), "dev"],
            cwd=ROOT,
            check=False,
        )
    except KeyboardInterrupt:
        return 0
    return completed.returncode


if __name__ == "__main__":
    raise SystemExit(main())
