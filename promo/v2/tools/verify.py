"""Final delivery checks for the V2 trailer."""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
V2 = ROOT / "promo" / "v2"
FINAL = ROOT / "promo" / "战斗序列-战线-宣传片V2.mp4"
FFMPEG = Path(r"D:\FormatFactory\ffmpeg.exe")
FORBIDDEN = re.compile(r"中国|苍龙|dragon|六大阵营|6选1|六选一", re.I)
REQUIRED = ["机动", "掩护", "烟幕", "协同", "反坦", "维修", "防空", "扫射", "空优",
            "坦猎", "补给", "群伤", "游击", "压制", "制空", "炮击", "固定", "隐蔽",
            "反人员", "重甲", "迟滞", "奋战"]
SECTIONS = ["title", "interface", "factions", "units1", "units2", "frontline", "keywords", "outro"]


def main():
    data = json.loads((V2 / "script.json").read_text(encoding="utf-8"))
    timeline = json.loads((V2 / "build" / "timeline.json").read_text(encoding="utf-8"))
    errors = []

    if timeline["total_duration"] < 60:
        errors.append(f"duration too short: {timeline['total_duration']}")
    if [s["id"] for s in timeline["sections"]] != SECTIONS:
        errors.append("section list mismatch")

    words = [k["n"] for k in data["keywords"]]
    if len(words) != 22 or words != REQUIRED:
        errors.append(f"keyword list mismatch: {words}")

    visible = "\n".join([s["narration"] for s in data["sections"]] +
                       [k["n"] + k["d"] for k in data["keywords"]])
    forbidden = FORBIDDEN.findall(visible)
    if forbidden:
        errors.append(f"forbidden wording in narration/keywords: {forbidden}")

    renderer = (V2 / "tools" / "render.py").read_text(encoding="utf-8")
    # Strip source comments; all actual rendered strings still remain.
    renderer_code = "\n".join(line.split("#", 1)[0] for line in renderer.splitlines())
    forbidden_ui = FORBIDDEN.findall(renderer_code)
    if forbidden_ui:
        errors.append(f"forbidden wording in renderer strings: {forbidden_ui}")

    if not FINAL.exists():
        errors.append(f"missing final video: {FINAL}")
    else:
        probe = subprocess.run([str(FFMPEG), "-hide_banner", "-i", str(FINAL)],
                               capture_output=True, text=True, errors="replace")
        out = probe.stderr
        dur = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", out)
        if not dur:
            errors.append("cannot read final duration")
        else:
            h, m, s = dur.groups()
            sec = int(h) * 3600 + int(m) * 60 + float(s)
            if sec < 60:
                errors.append(f"final video too short: {sec:.2f}s")
            print(f"final duration: {int(h):02d}:{int(m):02d}:{float(s):05.2f} ({sec:.2f}s)")
        if "1920x1080" not in out:
            errors.append("final video is not 1920x1080")
        if "Audio: aac" not in out or "48000 Hz, stereo" not in out:
            errors.append("final audio is not AAC 48k stereo")

    print(f"timeline: {timeline['total_duration']:.2f}s / {timeline['total_frames']} frames")
    print(f"keywords: {len(words)} / 22")
    if errors:
        print("FAIL")
        for e in errors:
            print(" -", e)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
