"""Measure two desktop-hotpaths executables, or summarize a saved CSV."""

import argparse
import csv
import subprocess
from collections import defaultdict
from fractions import Fraction
from pathlib import Path
from statistics import median


def measure(filename, before, after, rounds):
    sides = [("before", before), ("after", after)]
    with open(filename, "x", newline="") as out:
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(["pair", "side", "case", "size", "iterations", "elapsed_ns"])
        for i in range(rounds):
            for side, binary in sides:
                lines = subprocess.check_output([str(binary.resolve())], text=True)
                for line in lines.splitlines():
                    writer.writerow([i + 1, side, *line.split(",")])
                out.flush()
            sides.reverse()
            print(f"Finished pair {i + 1} of {rounds}", flush=True)


def floor_text(value, digits=2):
    scale = 10**digits
    n = int(value * scale)
    return f"{'-' if n < 0 else ''}{abs(n) // scale}.{abs(n) % scale:0{digits}d}"


def summary(filename):
    grouped = defaultdict(lambda: defaultdict(dict))
    pairs = set()
    with open(filename, newline="") as file:
        for row in csv.DictReader(file):
            key = row["case"], int(row["size"])
            index, side = int(row["pair"]), row["side"]
            pairs.add(index)
            entry = grouped[key][index]
            if side in entry or side not in ("before", "after"):
                raise ValueError(f"Bad sample for {key} in pair {index}")
            entry[side] = Fraction(int(row["elapsed_ns"]), int(row["iterations"]))
    for key, data in grouped.items():
        if data.keys() != pairs or any(len(entry) != 2 for entry in data.values()):
            raise ValueError(f"Incomplete pairs for {key}")
        a = [entry["before"] for entry in data.values()]
        b = [entry["after"] for entry in data.values()]
        x, y = median(a), median(b)
        dx = median(abs(v - x) for v in a)
        dy = median(abs(v - y) for v in b)
        yield key, x, y, dx, dy, sum(u > v for u, v in zip(a, b)), len(a)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv")
    parser.add_argument("--before", type=Path)
    parser.add_argument("--after", type=Path)
    parser.add_argument("--pairs", type=int, default=20)
    args = parser.parse_args()
    if args.before or args.after:
        if not (args.before and args.after and args.pairs > 0):
            parser.error("Provide both executables and a positive pair count")
        measure(args.csv, args.before, args.after, args.pairs)
    print("case size before_ns after_ns saved_ns ratio before_MAD% after_MAD% wins")
    for key, x, y, dx, dy, w, n in summary(args.csv):
        fields = x, y, x - y, x / y, 100 * dx / x, 100 * dy / y
        print(*key, *(floor_text(v) for v in fields), f"{w}/{n}")
