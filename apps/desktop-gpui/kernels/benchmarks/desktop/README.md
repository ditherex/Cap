# GPUI editor and screenshot benchmarks

Linux x86-64, one CPU, 20 paired runs on each of 41 fixtures. These timings cover specific CPU operations called by the Rust desktop app. They exclude window presentation, video decoding, speech recognition and PNG encoding. No recording, project data or user screenshot was used.

## Findings

The largest multiplier belongs to the coverage check at the end of caption generation. With 4,096 disjoint ranges it measured **661.48× (3.644110 → 0.005508 ms, 3.638601 ms saved, 20/20 wins)**. This is a one-time validation step. At eight ranges the same comparison was 21.02 → 13.28 ns, 19/20 wins.

The larger absolute savings occurred when opening older projects. With 4,096 clips and key groups the migration without a log measured **16.84× (35.935414 → 2.133016 ms, 33.802398 ms saved, 20/20 wins)**. With the saved log the result was **7.38× (42.248744 → 5.717703 ms, 36.531040 ms saved, 20/20 wins)**. The highest clip counts represent stress tests.

For screenshot work, demultiplying a 4K buffer with varied RGBA bytes measured **2.87× (36.938894 → 12.837842 ms, 24.101051 ms saved, 20/20 wins)**. The table below includes sparse and opaque frames so the dense case can be put in context.

The pending-build check for 512 masks measured 50.12×, saving 1.096872 ms. At 128 masks it measured 12.73× and saved 0.064587 ms. The 512-mask ratio only just clears 50× on this run. The dispersion in both measurements means the exact threshold should not be expected on another run.

**Limits and regressions.** Opaque 4K premultiplication and demultiplication had slower medians by 0.276735 ms and 0.072825 ms respectively, with 9 and 8 wins in 20 pairs. The original opacity check still returns immediately for those images. Both 32-key migrations had slower medians by 1.331 and 0.683 microseconds respectively. The two-marker and four-mask results are also too noisy to claim an improvement. The high ratios apply to specific input sizes and data distributions.

## Where the time goes

- **Caption validation** in [editor_tabs.rs](../../../src/editor_tabs.rs) checks whether an edit made during transcription needs new audio. Source ranges are already sorted and merged. Reusing the last match reduces a successful ordered comparison from quadratic to linear. An earlier range can still match on arbitrary input, so unsorted requests can still take quadratic time. Building ranges and generating captions are outside this timing.
- **Timeline markers** in [editor_window/markers.rs](../../../src/editor_window/markers.rs) now locate nearby spans by binary search. The existing mapping still handles cut boundaries, end tolerance, transitions and holds. Source-ordered clips use the existing span array. Shuffled clips may need a sorted copy, which keeps original playback offsets and takes extra time and space. Overlaps, ambiguous shuffled endpoints, invalid spans and fewer than eight markers use a scan. Building spans and sorting placed markers still cost time.
- **Opening older projects** in [editor_instance.rs](../../../../../crates/editor/src/editor_instance.rs) can migrate keyboard overlays. Without a log, ordered track endpoints bound the keys that could overlap a clip. With a matching saved log, migration skips reconstructing every possible cut, narrows the source lookup and indexes saved styles by first ID. It still reads, groups and regenerates events. Authored tracks with unsorted endpoints and stale cut tracks can still trigger scans. Already migrated projects bypass this work.
- **Dragging redactions** in [screenshot_annotations.rs](../../../src/screenshot_annotations.rs) checks whether to cancel a pending mask build. At 16 or more previous masks, unique current IDs can be consumed once from a hash set. Duplicate current IDs keep the stricter full-request matching behavior. This uses temporary space proportional to current IDs. The measurement excludes filtering and rendering the masks.
- **Grain previews** in [editor_sidebar.rs](../../../src/editor_sidebar.rs) now compute coordinates and interpolation weights once per column and row and reuse them across both seeds. Four octaves still require corner hashes and interpolation for each channel. Each cached column holds four pairs of 32-bit values. A cached preview that already exists will see no benefit.
- **Text and transparency** in [screenshot_export.rs](../../../src/screenshot_export.rs) use integer source-over blending, direct opaque writes, a 16-pixel opacity check and a 64 KiB read-only table for rounded, clamped division. On x86-64 with SSE2, premultiplication uses four pixels at once. Other targets and the tail use scalar arithmetic. The original full-frame opacity check still runs first, so an opaque image gets no algorithmic speedup. With late transparency there can be two scans. Dense transparency still requires per-pixel conversion. The table trades binary size and cache space for fewer integer divides.

## Measurements

Each time is **nanoseconds per operation**. Saved time is the before median minus the after median. A negative value means a slower median. The ratio divides the two medians. MAD is median absolute deviation as a percent of that side's median. Wins count pairs in which the new version took less time. All calculations use rational numbers until display, truncated toward zero to two decimal places. Small differences with split wins should be treated as inconclusive.

| Case          | Size |   Before ns |    After ns |    Saved ns |   Ratio | MAD before | MAD after |  Wins |
| ------------- | ---: | ----------: | ----------: | ----------: | ------: | ---------: | --------: | ----: |
| grain         |  300 |  4599448.00 |  1737792.06 |  2861655.93 |   2.64× |     11.34% |    17.08% | 20/20 |
| grain         |  900 |  4731434.25 |  1675017.00 |  3056417.25 |   2.82× |     12.03% |    14.98% | 20/20 |
| grain         | 1500 |  4019272.12 |  1700923.43 |  2318348.68 |   2.36× |     11.89% |    23.34% | 19/20 |
| missing-log   |   32 |    17287.96 |    18619.29 |    -1331.33 |   0.92× |     18.41% |    21.33% |  8/20 |
| saved-log     |   32 |    37801.22 |    38484.48 |     -683.25 |   0.98× |     13.41% |    20.93% | 10/20 |
| missing-log   |  512 |   806906.31 |   231721.71 |   575184.59 |   3.48× |     17.50% |    14.63% | 20/20 |
| saved-log     |  512 |  1129693.75 |   575302.84 |   554390.90 |   1.96× |     16.53% |    21.04% | 19/20 |
| missing-log   | 2048 |  9202520.25 |   938614.78 |  8263905.46 |   9.80× |     11.64% |     9.58% | 20/20 |
| saved-log     | 2048 | 10518715.50 |  2406054.87 |  8112660.62 |   4.37× |     16.76% |    24.12% | 19/20 |
| missing-log   | 4096 | 35935414.50 |  2133016.12 | 33802398.37 |  16.84× |     14.99% |    21.95% | 20/20 |
| saved-log     | 4096 | 42248744.00 |  5717703.50 | 36531040.50 |   7.38× |     11.31% |    25.73% | 20/20 |
| coverage      |    8 |       21.02 |       13.28 |        7.74 |   1.58× |      8.29% |    10.11% | 19/20 |
| markers       |    8 |       61.04 |       60.72 |        0.31 |   1.00× |     12.93% |    10.83% | 10/20 |
| reordered     |    8 |       65.16 |       64.80 |        0.35 |   1.00× |     18.44% |    16.92% |  8/20 |
| coverage      |  256 |    18742.35 |      345.04 |    18397.30 |  54.31× |     13.38% |    13.54% | 20/20 |
| markers       |  256 |     7211.41 |     2674.42 |     4536.99 |   2.69× |     10.78% |     7.71% | 20/20 |
| reordered     |  256 |     8245.73 |     3388.51 |     4857.22 |   2.43× |     12.99% |    13.44% | 19/20 |
| coverage      | 1024 |   258435.21 |     1289.90 |   257145.31 | 200.35× |     16.82% |    11.58% | 20/20 |
| markers       | 1024 |    94351.19 |    11963.54 |    82387.65 |   7.88× |     16.75% |     9.92% | 20/20 |
| reordered     | 1024 |   109877.71 |    15186.51 |    94691.19 |   7.23× |      7.71% |    18.05% | 20/20 |
| coverage      | 4096 |  3644110.25 |     5508.97 |  3638601.27 | 661.48× |     13.37% |    10.94% | 20/20 |
| markers       | 4096 |  1293762.28 |    58738.55 |  1235023.72 |  22.02× |     12.29% |    14.87% | 20/20 |
| reordered     | 4096 |  1764438.56 |    76206.26 |  1688232.29 |  23.15× |      8.23% |    16.72% | 20/20 |
| mask-drag     |    4 |       98.20 |       87.76 |       10.43 |   1.11× |     14.91% |    12.74% | 12/20 |
| mask-drag     |   32 |     5185.23 |     1411.61 |     3773.62 |   3.67× |     14.31% |     8.71% | 20/20 |
| mask-drag     |  128 |    70091.72 |     5504.20 |    64587.51 |  12.73× |     10.39% |    10.78% | 20/20 |
| mask-drag     |  512 |  1119200.31 |    22328.01 |  1096872.29 |  50.12× |     12.43% |    16.11% | 20/20 |
| glyphs        |  255 |  1749769.25 |   448417.50 |  1301351.75 |   3.90× |     11.22% |    10.51% | 20/20 |
| glyphs        |  128 |  1697788.12 |   598301.65 |  1099486.46 |   2.83× |     14.12% |    15.96% | 20/20 |
| premul-opaque | 3840 |  1286575.37 |  1563310.50 |  -276735.12 |   0.82× |     12.63% |    13.80% |  9/20 |
| demul-opaque  | 3840 |  1448209.50 |  1521035.00 |   -72825.50 |   0.95× |     12.12% |    22.83% |  8/20 |
| premul-border | 3840 |  3030791.37 |  1346664.50 |  1684126.87 |   2.25× |     13.93% |    15.13% | 20/20 |
| demul-border  | 3840 |  3143179.87 |  1363223.50 |  1779956.37 |   2.30× |     11.34% |    11.37% | 19/20 |
| premul-sparse | 3840 |  2959497.75 |  1354515.25 |  1604982.50 |   2.18× |     13.24% |    18.04% | 18/20 |
| demul-sparse  | 3840 |  2866543.87 |  1748484.25 |  1118059.62 |   1.63× |     14.83% |    22.99% | 19/20 |
| premul-late   | 3840 |  4207437.12 |  2850165.37 |  1357271.75 |   1.47× |     13.40% |    21.23% | 16/20 |
| demul-late    | 3840 |  4311455.62 |  2761330.12 |  1550125.50 |   1.56× |     13.73% |    19.08% | 16/20 |
| premul-mixed  | 3840 | 18598892.75 |  3011897.25 | 15586995.50 |   6.17× |     13.07% |    19.20% | 20/20 |
| demul-mixed   | 3840 | 36267192.25 | 12441556.25 | 23825636.00 |   2.91× |     14.70% |    10.69% | 20/20 |
| premul-hashed | 3840 | 19584571.75 |  2775013.00 | 16809558.75 |   7.05× |     14.55% |    16.32% | 20/20 |
| demul-hashed  | 3840 | 36938894.25 | 12837842.50 | 24101051.75 |   2.87× |     14.03% |    14.12% | 20/20 |

### Fixtures

- **coverage, markers, reordered** use N clips from one recording, 1.75 s each at 2 s intervals. Coverage compares N required ranges trimmed by 125 ms on each end with N original ranges. Markers place one point per four clips. Reordered reverses the clips with marker inputs unchanged.
- **missing-log, saved-log** use N clips and N key presses with individual color overrides. Timings include cloning a fresh input, migration, dropping the result and filesystem access with a warm page cache. The saved case reads a real temporary keyboard.bin. Fixture setup verifies every migrated start time by bits and every color.
- **mask-drag** changes one region by one pixel among N unique 32-character IDs at a fixed frame revision.
- **grain** generates the complete 374 × 112 sidebar noise texture. Size is 1,000 times the base frequency.
- **glyphs** blends 32,768 one-pixel rectangles onto a 1920 × 1080 canvas. Size is source alpha. Text shaping and rasterization are excluded.
- **premul, demul** each convert one 3840 × 2160 RGBA buffer. Opaque is the control. Border has two 16-pixel translucent side strips. Sparse sets the alpha of every hundredth pixel to the low byte of its index. Late changes only the final pixel. Mixed repeats a deterministic 256-pixel pattern. Hashed varies all four bytes using a deterministic integer hash. Inputs exercise the full byte domain, including RGB greater than alpha for demultiplication. They are synthetic stress cases.

## Protocol and checks

Both executables used the same [Rust example](../../examples/desktop-hotpaths.rs) and Cargo.lock. Before uses the production code at `ab926cd3fcdbfd83e6f52e276f8e8ff03cf9153c` with the harness added. After includes all the changes here. Each row targets the corresponding function or migration branch. Both builds use the same fixtures. No incremental commit-to-commit timings were taken. Ratios cannot be added or multiplied to predict application speed.

The host was Debian 13 on an AMD EPYC 9V45 virtual CPU, Rust 1.100.1 (20ddd0171), Python 3.12.14. Compilation finished before timing. The process was pinned to logical CPU 2. Each pair starts two fresh processes, alternating AB and BA. Each process runs all cases in fixed order. The harness doubles a warm-up batch until it takes at least 10 ms, then times a fresh batch of that size with Instant and black_box. The 4K conversions instead use two warm-ups and four timed conversions per process, restoring input outside the timed interval. No samples were removed. The VM has shared hardware. These repetitions capture local variation. They say nothing about differences across machines.

Release optimization level 3 was used for the example, both measured crates, image and bincode. LTO was disabled and other external dependencies used optimization level 0 to limit build cost. The two measured crates each used one codegen unit. This differs from the shipping thin-LTO profile and can affect absolute timings, particularly migration. There was no full desktop build, interactive UI measurement or macOS/Windows run.

Both crate checks and scoped format checks passed. The project suite passed 454 tests on the base and 457 on the branch, plus 6 passing integration tests on the branch. The kernel suite passed 121 tests on the branch. Seven project and one kernel benchmark tests remained ignored by default. The added checks cover

- comparing 262,144 marker queries and 4,096 coverage cases against independent scans across generated timelines
- comparing marker indices and exact floating-point time bits against individual queries for tiny clips, cut boundaries, gaps and overlapping edits
- checking repeated, reordered and invalid transcript ranges and comparing serialized authored key projections across key orders
- checking duplicate mask consumption and comparing grain output byte for byte with the scalar octave loop
- comparing integer glyph blending against floating point over all 16,777,216 source, alpha and destination byte triples
- comparing both alpha conversions with scalar arithmetic for all 65,536 channel and alpha pairs, plus tail, unaligned and sparse-block cases

SHA-256 of the measured artifacts for this run

| Artifact          | SHA-256                                                            |
| ----------------- | ------------------------------------------------------------------ |
| Rust example      | `bfb779ca3ad3a631e40bdc4329d7b34774ea1e27d5d8dd8a2858ae7e818b7324` |
| Before executable | `eb43e1b12ce2710e073d8a0ea768895cf801e4e6ecf55c5cbf44787e627850cb` |
| After executable  | `07f8238df93cd5f25cd562f53ae90eb6c5bf8d3cb091a24e7167bf6ba6fae868` |

## Reproduce

From the repository root on this branch, use a Linux development environment with Rust 1.100.1, Python 3, pkg-config, libclang, FFmpeg and ALSA development packages. The two worktrees share the prepared sibling zed-cap directory. Choose an allowed logical CPU if CPU 2 is unavailable. The commands leave both binaries and new samples under the temporary directory.

```bash
set -euo pipefail
root=$PWD
bench=apps/desktop-gpui/kernels/benchmarks/desktop
example=apps/desktop-gpui/kernels/examples/desktop-hotpaths.rs
tmp=$(mktemp -d)
before="$(dirname "$root")/cap-before-$$"
bash scripts/prepare-gpui-dependency.sh
git worktree add --detach "$before" ab926cd3fcdbfd83e6f52e276f8e8ff03cf9153c
cp "$example" "$before/$example"

flags=(
  --locked -p cap-gpui-kernels --profile release
  --config 'profile.release.lto=false'
  --config 'profile.release.codegen-units=16'
  --config 'profile.release.package."*".opt-level=0'
  --config 'profile.release.package.cap-project.opt-level=3'
  --config 'profile.release.package.cap-project.codegen-units=1'
  --config 'profile.release.package.cap-gpui-kernels.codegen-units=1'
  --config 'profile.release.package.image.opt-level=3'
  --config 'profile.release.package.bincode.opt-level=3'
)
build() (
  cd "$1/apps/desktop-gpui"
  cargo +1.100.1 build "${flags[@]}" --example desktop-hotpaths --target-dir "$tmp/target"
  cp "$tmp/target/release/examples/desktop-hotpaths" "$tmp/$2"
)
build "$before" before
build "$root" after
taskset -c 2 python3 "$bench/run.py" "$tmp/new.csv" \
  --before "$tmp/before" --after "$tmp/after" --pairs 20
python3 "$bench/run.py" "$bench/samples.csv"
cargo +1.100.1 check --locked -p cap-project
cargo +1.100.1 test --locked -p cap-project --tests
(
  cd apps/desktop-gpui
  cargo +1.100.1 check --lib "${flags[@]}" --target-dir "$tmp/target"
  cargo +1.100.1 test --lib "${flags[@]}" --target-dir "$tmp/target"
)
```

[Raw batch timings](samples.csv) · [Paired runner and statistics](run.py)
