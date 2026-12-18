"""Verify the V3 trailer: duration, streams, rulebook coverage and content counts."""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
V3 = ROOT / "promo" / "v3"
FINAL = ROOT / "promo" / "战斗序列-战线-宣传片V3.mp4"
FFMPEG = Path(r"D:\FormatFactory\ffmpeg.exe")


def norm(s):
    return re.sub(r"\s+", "", str(s))


def main():
    data = json.loads((V3 / "build" / "rulebook.json").read_text(encoding="utf-8"))
    slides = json.loads((V3 / "build" / "slides.json").read_text(encoding="utf-8"))
    errors = []

    if slides["total_duration"] < 120:
        errors.append(f"slides too short: {slides['total_duration']}")
    if len(slides["slides"]) < 60:
        errors.append("too few slides")
    if len(data["meta"]["factions"]) != 10:
        errors.append("faction count is not 10")
    if len(data["meta"]["campaigns"]) != 14:
        errors.append("campaign count is not 14")
    if len(data["meta"]["keywords"]) != 32:
        errors.append("keyword count is not 32")
    if len(data["meta"]["traps"]) != 5:
        errors.append("trap count is not 5")

    # 所有规则手册文本必须按原顺序出现在 rule 幻灯片中
    rule_slides = [s for s in slides["slides"] if s["kind"] == "rule"]
    for tab in data["rules"]:
        parts = [norm(s.get("text", "")) for s in rule_slides if s.get("title", "").endswith(tab["title"])]
        if norm(tab["text"]) not in "".join(parts):
            errors.append(f"rulebook text missing/incomplete: {tab['title']}")

    all_text = norm("".join((s.get("title", "") + "\n" + s.get("text", "")) for s in slides["slides"]))
    for k in data["meta"]["keywords"]:
        if norm(k["desc"]) not in all_text:
            errors.append(f"keyword missing: {k['name']}")
    for t in data["meta"]["traps"]:
        if norm(t["desc"]) not in all_text:
            errors.append(f"trap missing: {t['name']}")
    for c in data["meta"]["campaigns"]:
        if norm(c["title"]) not in all_text:
            errors.append(f"campaign missing: {c['title']}")

    if not FINAL.exists():
        errors.append(f"missing final video: {FINAL}")
    else:
        probe = subprocess.run([str(FFMPEG), "-hide_banner", "-i", str(FINAL)],
                               capture_output=True, text=True, errors="replace")
        out = probe.stderr
        dur = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", out)
        if not dur:
            errors.append("cannot read video duration")
        else:
            h, m, s = dur.groups()
            sec = int(h) * 3600 + int(m) * 60 + float(s)
            print(f"final duration: {int(h):02d}:{int(m):02d}:{float(s):05.2f} ({sec:.2f}s)")
            if sec < 120:
                errors.append(f"final video too short: {sec:.2f}s")
        if "1920x1080" not in out:
            errors.append("final video is not 1920x1080")
        if "Audio: aac" not in out or "48000 Hz, stereo" not in out:
            errors.append("final audio is not AAC 48k stereo")
        if "30 fps" not in out:
            errors.append("final video is not 30 fps")

    print(f"slides: {len(slides['slides'])} / rules: {len(rule_slides)} / duration: {slides['total_duration']:.2f}s")
    if errors:
        print("FAIL")
        for e in errors:
            print(" -", e)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
