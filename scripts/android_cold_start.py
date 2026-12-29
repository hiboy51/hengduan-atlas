"""Measure Android's Fully drawn event for this release, on an isolated emulator."""
import argparse
import json
import math
from pathlib import Path
import re
import statistics
import subprocess
import time

APP = "com.hengduan.atlas"
COMPONENT = APP + "/atlas.mobile.AtlasActivity"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("serial", help="example: emulator-5572")
    parser.add_argument("--count", type=int, default=30)
    args = parser.parse_args()
    if not re.fullmatch(r"emulator-[0-9]+", args.serial) or not 1 <= args.count <= 100:
        parser.error("Specify a local test emulator and 1–100 runs")
    out = Path("dist/android-launch") / (args.serial + "-" + time.strftime("%Y%m%d-%H%M%S"))
    out.mkdir(parents=True)

    def adb(*cmd):
        return subprocess.check_output(["adb", "-s", args.serial, *cmd], timeout=20)

    def shell(*cmd):
        return adb("shell", *cmd).decode().strip()

    def drawn():
        log = adb("logcat", "-d", "-t", "100", "-s", "ActivityTaskManager:V").decode()
        hits = [line for line in log.splitlines() if "Fully drawn " + COMPONENT in line]
        return hits[-1] if hits else ""

    records = []
    webview = next(line.strip() for line in shell("dumpsys", "webviewupdate").splitlines()
                   if "Current WebView package" in line)
    result = {"serial": args.serial, "android": shell("getprop", "ro.build.version.release"),
              "size": shell("wm", "size"), "density": shell("wm", "density"),
              "webview": webview,
              "package": [line.strip() for line in shell("dumpsys", "package", APP).splitlines()
                          if line.strip().startswith(("versionCode=", "versionName="))],
              "airplane": shell("settings", "get", "global", "airplane_mode_on"), "cold": records}
    if result["airplane"] != "1":
        parser.error("Use an offline emulator for the reserved release channel")
    print(out, flush=True)
    for i in range(1, args.count+1):
        shell("am", "force-stop", APP)
        previous = drawn()
        launch = shell("am", "start", "-W", "-n", COMPONENT)
        if "Status: ok" not in launch or "LaunchState: COLD" not in launch:
            raise RuntimeError(launch)
        end = time.monotonic() + 14
        while time.monotonic() < end:
            time.sleep(.18)
            current = drawn()
            if current and current != previous:
                break
        else:
            (out / "timeout.png").write_bytes(adb("exec-out", "screencap", "-p"))
            raise TimeoutError("Missing Fully drawn")
        elapsed = re.search(r"\+(?:(\d+)s)?(?:(\d+)ms)?$", current)
        if not elapsed:
            raise RuntimeError(current)
        ms = int(elapsed[1] or 0)*1000 + int(elapsed[2] or 0)
        records.append({"id": i, "ms": ms, "event": current,
                        "windowMs": int(re.search(r"TotalTime: (\d+)", launch)[1])})
        if i in (1, args.count) or i % 10 == 0:
            (out / f"start-{i}.png").write_bytes(adb("exec-out", "screencap", "-p"))
            print(i, ms, flush=True)
        else:
            time.sleep(.22)
        (out / "report.json").write_text(json.dumps(result, indent=2)+"\n")
    values = sorted(r["ms"] for r in records)
    result["summaryMs"] = {"median": statistics.median(values), "p95": values[math.ceil(.95*len(values))-1],
                           "min": min(values), "max": max(values)}
    (out / "report.json").write_text(json.dumps(result, indent=2)+"\n")
    print(result["summaryMs"])


if __name__ == "__main__":
    main()
