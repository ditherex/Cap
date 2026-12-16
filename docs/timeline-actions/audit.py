"""Recompute the published medians from GitHub Actions runs on the fork."""
import csv
import json
import math
import os
import re
import sys
from pathlib import Path
from statistics import median

def annotate_error(kind, error, tb):
    import traceback
    frame = traceback.extract_tb(tb)[-1]
    detail = f"{globals().get('path', '')} {frame.filename}:{frame.lineno} {frame.line} {kind.__name__} {error}"
    print("::error title=Report audit::" + detail[:1000].replace("%", "%25").replace("\n", "%0A").replace("\r", "%0D"))
    sys.__excepthook__(kind, error, tb)


sys.excepthook = annotate_error
root = Path(sys.argv[1])
docs = Path(__file__).parent
manifest = json.loads((docs / "manifest.json").read_text())
commits = manifest["commits"]
assert len(commits) == 7
hashes = {}
checks = []
for group, filename, count in [("jobs", "medians.csv", 45), ("repeats", "repeat.csv", 9)]:
    with (docs / filename).open() as f:
        published = list(csv.DictReader(f))
    remaining = {(r["os"], r["variant"], int(r["cuts"]), r["operation"]): r for r in published}
    assert len(published) == len(remaining) == 21 * count
    for job in manifest[group]:
        os_label, variant = job["os"], job["variant"]
        path = root / f"cap-{os_label}-latest-{variant}"
        if "/49716448956/" in job["url"]:
            path = root / f"cap-macos-15-intel-{variant}"
        if group == "repeats":
            suffix = "15" if os_label == "macos" else "latest"
            if "/49716563373/" in job["url"]:
                suffix = "15-intel"
            path = root / f"repeat-{os_label}-{suffix}" / variant
        # Some artifact clients flatten the only artifact in a run.
        if not path.is_dir() and group == "repeats" and (root / variant).is_dir():
            path = root / variant
        meta = json.loads((path / "revisions.json").read_text())
        report = json.loads((path / "timings.json").read_text())
        targets = commits[1:6] if variant == "combined" else [commits[int(variant[-1])]]
        assert report["variant"] == meta["variant"] == variant
        assert report["targets"] == meta["targets"] == targets
        assert report["revision"] == meta["base"] == commits[0]
        assert meta["harness"] == commits[6]
        assert job["system"] == report["system"], (job["system"], report["system"])
        assert report["samples"] == 9 and report["warmups"] == 3
        assert len(report["results"]) == count
        if group == "jobs":
            assert "10,000 fixtures matched" in (path / "verify.txt").read_text(), (path / "verify.txt").read_text()[:350]
            tests = re.sub(r"\x1b\[[0-9;]*m", "", (path / "tests.txt").read_text())
            assert re.search(r"Test Files\s+16 passed", tests), tests[-600:]
            counts = re.search(r"Tests\s+(\d+) passed\s*\|\s*1 skipped", tests)
            assert counts, tests[-600:]
            checks.append([os_label, variant, report["node"], report["browser"], counts[1]])
        for r in report["results"]:
            key = (os_label, variant, r["count"], r["name"])
            csv_row = remaining.pop(key)
            assert csv_row["job_url"] == job["url"]
            assert re.fullmatch("[0-9a-f]{64}", r["hash"])
            hashes.setdefault(key[2:], set()).add(r["hash"])
            for side in ["before", "after"]:
                s = r[side]
                assert len(s["ms"]) == 9 and s["batch"] > 0
                assert all(math.isfinite(x) and x >= 0 for x in s["ms"])
                assert 0 < median(s["ms"]) == s["median"] == float(csv_row[side + "_ms"]), (key, s, csv_row)
            ratio = r["before"]["median"] / r["after"]["median"]
            assert math.isclose(ratio, r["speedup"]) and math.isclose(ratio, float(csv_row["speedup"]))
    assert not remaining
assert len(checks) == 21 and len(hashes) == 45
assert all(len(h) == 1 for h in hashes.values()), [key for key, h in hashes.items() if len(h) != 1]
lines = ["## Verified 1,134 comparisons from 20,412 timings",
         "All 45 output hashes match across candidates and systems, including the repeat. Each of the 21 initial jobs matched 10,000 seeded inputs and skipped the optional transcript benchmark.",
         "", "System | Candidate | Node | Chromium | Unit tests passed", "---|---|---|---|---:"]
for row in checks:
    lines.append(" | ".join(row))
print("::notice title=Verified test counts::" + str(sorted(set(tuple(row[1:]) for row in checks))))
if "GITHUB_STEP_SUMMARY" in os.environ:
    Path(os.environ["GITHUB_STEP_SUMMARY"]).write_text("\n".join(lines) + "\n")
