# Cap web editor performance

## Combined results for pull requests #1–5

All five code changes were applied together to `ab926cd3fcdbfd83e6f52e276f8e8ff03cf9153c` in a temporary local checkout. The baseline uses the same commit without the changes. The independent PRs keep the public range-subtraction function in the timeline view, so already ordered deletion ranges pass through normalization again. We repeated the measurements after separating the branches.

The tables show median milliseconds before → after and the speedup for each operation. Each sample uses 400 ms cuts spaced eight seconds apart. The largest synthetic recording lasts 2 h 13 min 20 s. The React harness measures synchronous editor work with a local video element. It excludes decoding, painting, encoding and export.

| Cuts | Apply cuts in React | Update within a clip | Seek across clips |
| ---: | ---: | ---: | ---: |
| 1 | 4.65 → 8.95 · 0.52× | 1.055 → 1.253 · 0.84× | 1.22 → 1.91 · 0.64× |
| 50 | 19.65 → 22.15 · 0.89× | 2.435 → 0.94 · 2.59× | 2.44 → 0.94 · 2.60× |
| 250 | 68.9 → 68.8 · 1.00× | 7.283 → 0.59 · 12.34× | 9.905 → 1.23 · 8.05× |
| 500 | 171.8 → 86.35 · 1.99× | 15.57 → 0.65 · 23.95× | 15.41 → 1.045 · 14.75× |
| 1,000 | 420.2 → 223.8 · 1.88× | 33.63 → 0.585 · 57.48× | 33.14 → 1.48 · 22.40× |

| Cuts | Rebuild timeline and map 48 thumbnails | 120 sets of playback time conversions | Subtract cuts | Compose edits |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0.2188 → 0.175 · 1.25× | 0.6938 → 0.04531 · 15.31× | 0.005273 → 0.001245 · 4.24× | 0.002191 → 0.001154 · 1.90× |
| 50 | 12.95 → 1.538 · 8.42× | 7.9 → 0.1 · 79.00× | 0.1371 → 0.03755 · 3.65× | 0.06445 → 0.02891 · 2.23× |
| 250 | 32.45 → 3.225 · 10.06× | 7.1 → 0.1375 · 51.64× | 0.8719 → 0.07969 · 10.94× | 0.2844 → 0.1031 · 2.76× |
| 500 | 67.2 → 3.325 · 20.21× | 14.1 → 0.06562 · 214.86× | 4.35 → 0.06094 · 71.38× | 0.8875 → 0.1437 · 6.17× |
| 1,000 | 245.7 → 8.25 · 29.78× | 24.75 → 0.0418 · 592.15× | 13.9 → 0.07773 · 178.81× | 2.381 → 0.2781 · 8.56× |

At 1,000 cuts the two runs measured 25.17× and 52.38× for timeline calculations and 2.10× and 1.45× for the React bulk edit. Timings varied substantially between runs, including slowdowns at smaller sizes. Ratios below 1× indicate a slowdown. Compare versions within a run because machine load varied between sessions. The calculations and React tests overlap, so their speedups cannot be combined.

## Historical measurements before separating the branches

The following measurements describe the earlier implementation with a separate helper for previously normalized cuts. The tables above are the measurements for the current PRs.

Applying 1,000 transcript cuts took **216.25 ms before and 100.35 ms after** in the isolated React editor. That saves about 116 ms per bulk edit. The timeline calculation inside this workflow improved **50.71×**. Creating thousands of DOM elements still costs time. For a single cut the median React time stayed at 0.90 ms.

During playback on the same long timeline, the cost of updating the editor within one clip fell from **9.46 ms to 0.29 ms**. Jumping between the first and last clips fell from **8.88 ms to 0.76 ms**. These measurements cover synchronous JavaScript and DOM updates. Video decoding, painting, encoding, export, storage services and desktop recording are outside the measurements.

### Original results

The baseline is Cap main at `ab926cd3fcdbfd83e6f52e276f8e8ff03cf9153c`. Both versions used the same locked dependencies and host. Each cell shows median milliseconds before → after and the speedup calculated before rounding. Each input has one 400 ms deletion per eight seconds of source footage. The 1,000-cut case represents a synthetic 2 h 13 min 20 s stress test.

| Cuts | Apply cuts in React | Update within a clip | Seek across clips |
| ---: | ---: | ---: | ---: |
| 1 | 0.90 → 0.90 · 1.00× | 0.313 → 0.218 · 1.44× | 0.360 → 0.290 · 1.24× |
| 50 | 6.80 → 4.55 · 1.49× | 0.745 → 0.225 · 3.31× | 0.885 → 0.295 · 3.00× |
| 250 | 32.25 → 22.70 · 1.42× | 2.165 → 0.253 · 8.57× | 2.100 → 0.425 · 4.94× |
| 500 | 79.85 → 43.15 · 1.85× | 4.145 → 0.265 · 15.64× | 4.075 → 0.465 · 8.76× |
| 1,000 | 216.25 → 100.35 · 2.15× | 9.460 → 0.288 · 32.90× | 8.875 → 0.755 · 11.75× |

### Timeline calculations in isolation

| Cuts | Apply cuts, save history, rebuild timeline and map 48 thumbnails | 120 sets of playback time conversions |
| ---: | ---: | ---: |
| 1 | 0.041 → 0.0085 · 4.80× | 0.036 → 0.0054 · 6.70× |
| 50 | 2.20 → 0.0977 · 22.53× | 0.831 → 0.0157 · 52.87× |
| 250 | 10.55 → 0.725 · 14.55× | 4.10 → 0.0196 · 208.88× |
| 500 | 27.95 → 1.063 · 26.31× | 7.90 → 0.0238 · 331.54× |
| 1,000 | **103.95 → 2.05 · 50.71×** | **16.15 → 0.0252 · 640.99×** |

At 1,000 cuts, subtracting deletions alone went from 8.65 ms to 0.0377 ms (229.47×). Composing two edit specifications went from 1.56 ms to 0.1004 ms (15.56×). These operations overlap with other measurements. Their speedups cannot be added or multiplied.

The two original 1,000-cut calculation runs measured 103.4 → 1.95 ms and 105.8 → 2.10 ms. For the corresponding React operation they measured 219.6 → 91.1 ms and 212.9 → 103.1 ms. The ratios depend on hardware, warmup and cut distribution. Short operations are especially sensitive to timer resolution and garbage collection.

## What changed

- In `apps/web/lib/video-edits.ts`, subtraction used to rebuild an array of surviving fragments for every cut. It now walks normalized ranges in order. A deletion spanning multiple clips stays in consideration until it ends. Edit composition similarly advances through the two sorted sets of intervals.
- Split filtering, segment classification, marker construction and merging now use ordered passes. Sorting arbitrary input still costs O(n log n). The scans over sorted intervals take linear time plus their output size.
- `createTimelineView` shares the edit specification, display segments and markers. Prefix offsets record removed and visible time separately so trimming and compressed gaps retain their distinct meanings. The editor pays O(n) extra storage per current view for O(log n) lookups. The index lives outside undo history and serialized drafts.
- In `apps/web/app/s/[videoId]/edit/EditVideoClient.tsx`, edits replace the memoized view. Playback reuses the time map, thumbnail strip and cut controls. Individual clip components reuse their rendered elements when the active clip changes. New clips still require DOM nodes.

## How to audit the numbers

[Raw measurements](web-timeline-samples.csv) contain 2,520 normalized timings, batch sizes and output hashes. Runs 1 and 2 cover the original implementation. Runs 3 and 4 cover the independent PRs combined. For each cut count, operation and version, pool the nine timing columns from the relevant pair of runs and take the median of those 18 values. Divide the before median by the after median. All times are milliseconds per operation. The playback calculation is one batch of 120 sets per operation.

- Linux x86-64, AMD EPYC 9V45 host, four CPU quota, 16 GiB limit, Node 24.22.3, Bun 1.4.4 and headless Chromium 156.0.8078.79. Builds and tests had stopped for both recorded runs.
- The [benchmark](../apps/web/scripts/benchmark-timeline.mjs) loads both original source files directly from Git for the baseline. It bundles both versions with production React, isolates them in fresh browser pages and alternates execution order by input size. Each run discards three warmups. Calculation batches grow until they reach 8 ms or 8,192 iterations. The playback calculation reuses the prepared view. The apply calculation includes preparation.
- The editor harness mounts the real edit component with a local video element. It supplies ranges through the transcript callback, isolates routing, dialogs, downloads and server actions, and blocks outgoing requests. React commits are forced synchronously. Per sample it applies all cuts once, sends 20 time updates inside the first clip and alternates ten times between the end and beginning. This excludes async work, actual media seeks, layout and paint. These results cannot predict full-page latency or frame rate.
- Each pair must agree on calculated outputs, rendered cut count, editor text and serialized draft. The harness also checks the clock after seeking. The separate [differential check](../apps/web/scripts/verify-timeline.mjs) uses seed 4132 and 10,000 fixtures covering unordered ranges, edits, trim edges, selection, collapsed cuts, nonfinite query times and ±1 ms boundaries.

## Reproduce locally

Run from the root of a checkout containing the baseline commit, the five code changes and these scripts. Running the benchmark on the documentation branch alone compares the baseline against itself. The benchmark uses the workspace Playwright installation. Set `CHROMIUM_PATH` to an installed browser or omit it for Playwright's own Chromium. Run the measurements without concurrent builds.

```sh
bun install --frozen-lockfile
node apps/web/scripts/verify-timeline.mjs
CHROMIUM_PATH=/usr/bin/chromium node apps/web/scripts/benchmark-timeline.mjs > run-1.json
CHROMIUM_PATH=/usr/bin/chromium node apps/web/scripts/benchmark-timeline.mjs > run-2.json
```

Use the project's local build settings for the production build. This run used localhost URLs, placeholder storage and database settings, a temporary secret and `NODE_USE_ENV_PROXY=1`. Rebuild referenced TypeScript declarations after the production build because the package bundlers clean their distribution directories.

```sh
bun run build
bun run tsc-rs -b apps/web --force
cd apps/web
bun run test __tests__/unit/{video-edit*,web-editor-playback,edit-transcript*,save-video-edits*,use-active-transcript-word-index,transcript-sidebar-search}.test.ts
```

Before separating the branches, the Turbo production build completed all 13 tasks, including the web editor route. The web type check passed separately. The focused run passed 135 tests in 16 files with one unrelated opt-in transcript benchmark skipped. The differential check matched all 10,000 fixtures both before and after separating the branches. The native Rust validation was limited to `cargo check --locked -p cap-project`.
