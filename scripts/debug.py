"""Build and serve the streaming atlas only on the loopback interface."""
import argparse
import subprocess
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = ROOT / "dist" / "debug"


class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)

    def log_request(self, code="-", size="-"):
        if not getattr(self.server, "checking", False) or str(code).startswith(("4", "5")):
            super().log_request(code, size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--build-only", action="store_true", help="Update a running preview")
    mode.add_argument("--check", nargs="+", metavar="SUITE", help="Run browser checks on a temporary preview, then close it")
    parser.add_argument('--destination', type=Path, default=PREVIEW, help='Directory for the local web build')
    parser.add_argument("--port", type=int, help="Preview port (default 8890, automatic for --check)")
    args = parser.parse_args()
    preview = args.destination.resolve()
    for command in [
        ["scripts/build.py"],
        ["scripts/check.py"],
        ["scripts/build.py", "--streaming", "--output", str(preview / "index.html")],
        ["scripts/check.py", "--web", str(preview / "index.html")],
    ]:
        subprocess.run([sys.executable, *command], cwd=ROOT, check=True)
    if args.build_only:
        return
    handler = partial(PreviewHandler, directory=str(preview))
    port = args.port if args.port is not None else (0 if args.check else 8890)
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        base = f"http://127.0.0.1:{server.server_port}/"
        print(f"Preview {base}", flush=True)
        if args.check:
            server.checking = True
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                for suite in args.check:
                    result = subprocess.run(["bash", "scripts/run-browser-checks.sh", suite, base], cwd=ROOT)
                    if result.returncode:
                        raise SystemExit(result.returncode)
            finally:
                server.shutdown()
                thread.join()
            return
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
