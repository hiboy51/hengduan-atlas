"""Build and serve the streaming atlas only on the loopback interface."""
import argparse
import subprocess
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = ROOT / "dist" / "debug"


class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build-only", action="store_true", help="Update a running preview")
    parser.add_argument("--port", type=int, default=8890)
    args = parser.parse_args()
    for command in [
        ["scripts/build.py"],
        ["scripts/check.py"],
        ["scripts/build.py", "--streaming", "--output", "dist/debug/index.html"],
        ["scripts/check.py", "--web", "dist/debug/index.html"],
    ]:
        subprocess.run([sys.executable, *command], cwd=ROOT, check=True)
    if args.build_only:
        return
    handler = partial(PreviewHandler, directory=str(PREVIEW))
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Preview http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
