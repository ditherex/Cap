# Cap web editor benchmarks on GitHub Actions

[Run 49713626318](https://github.com/ditherex/Cap/actions/runs/49713626318) · [Baseline ab926cd3](https://github.com/ditherex/Cap/commit/ab926cd3fcdbfd83e6f52e276f8e8ff03cf9153c) · [All medians](medians.csv) · [Commit IDs and runner details](manifest.json)

At 1,000 cuts, the five changes together reduced the time for a within-clip playhead update by **43.3–87.0×** over six measurements on three operating systems. Seeking across clips improved **14.14–18.55×**, and applying all cuts in React improved **2.52–4.17×**. These measurements cover the web editor. They exclude media playback, export and desktop recording.

GitHub marked both original runs as failed because it could not assign four Apple silicon jobs to a runner. The [macOS recovery](https://github.com/ditherex/Cap/actions/runs/49716448956) used Intel Macs with macOS 15 for PRs #3, #4 and #6. The remaining macOS rows used Apple silicon with macOS 26. The [Intel Mac repeat](https://github.com/ditherex/Cap/actions/runs/49716563373) used one runner for all seven variants. Every timed comparison keeps the baseline and candidate on the same host.

Each cell shows **main → candidate in milliseconds** followed by the ratio of the two medians. A ratio above 1 means the candidate took less time. Compare within each cell because runners used different CPUs.

## What each PR changes at 1,000 cuts

Click a timing to open its job. The first five rows isolate one change at a time. PR #6 supplies the measurement scripts and documentation. Both sides of that comparison run identical editor code. The last row uses the first five changes together.

Change | Linux | macOS | Windows
--- | ---: | ---: | ---:
[#1](https://github.com/ditherex/Cap/pull/1) Combine edits | [1.8875 → 0.11094 · 17.01×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924123) | [2.0625 → 0.17188 · 12.00×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924021) | [2.825 → 0.17031 · 16.59×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924070)
[#2](https://github.com/ditherex/Cap/pull/2) Subtract cuts | [8.4 → 0.052344 · 160.48×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139923687) | [11.9 → 0.041797 · 284.71×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924276) | [13.6 → 0.038672 · 351.68×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924068)
[#3](https://github.com/ditherex/Cap/pull/3) Classify segments | [13.3 → 0.4 · 33.25×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924333) | [18.1 → 0.35625 · 50.81×](https://github.com/ditherex/Cap/actions/runs/49716448956/job/153149227203) | [13.8 → 0.275 · 50.18×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924138)
[#4](https://github.com/ditherex/Cap/pull/4) Convert playback times | [23.3 → 0.042578 · 547.23×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924496) | [61 → 0.053906 · 1131.59×](https://github.com/ditherex/Cap/actions/runs/49716448956/job/153149227329) | [23.8 → 0.052344 · 454.69×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924245)
[#5](https://github.com/ditherex/Cap/pull/5) Reuse React controls | [13.495 → 0.555 · 24.32×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924167) | [9.755 → 0.285 · 34.23×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924210) | [13.47 → 0.545 · 24.72×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924367)
[#6](https://github.com/ditherex/Cap/pull/6) Unchanged editor control | [13.105 → 13.16 · 1.00×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924891) | [23.015 → 18.635 · 1.24×](https://github.com/ditherex/Cap/actions/runs/49716448956/job/153149226707) | [14.285 → 14.39 · 0.99×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924296)
PRs #1–5 together | [14.035 → 0.25 · 56.14×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924215) | [15.665 → 0.18 · 87.03×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924251) | [15.8 → 0.365 · 43.29×](https://github.com/ditherex/Cap/actions/runs/49713626318/job/153139924435)

The last three rows measure a playhead update within a clip. PR #4 measures 120 sets of timestamp conversions after building the view. That operation accounts for only part of a React update. On the first Intel Mac measurement, PR #4 accelerated those conversions by 1,132× and the complete within-clip update by 1.27×. The conversion speedup was 673× on the repeat. PR #5 removes much of the React rendering work that the faster time map leaves in place. The ratios overlap and cannot be multiplied.

## Combined editor interactions

The editor applies 400 ms cuts spaced eight seconds apart. The largest fixture represents 2 h 13 min 20 s of source footage. The benchmark measures synchronous React work in a production bundle with a local video element and stubbed services. It excludes decoding, paint, networking, recording and export.

### Update the playhead within a clip

Cuts | Linux | macOS | Windows
--- | ---: | ---: | ---:
1 | 0.36 → 0.26 · 1.38× | 0.22 → 0.215 · 1.02× | 0.355 → 0.315 · 1.13×
50 | 0.935 → 0.285 · 3.28× | 0.995 → 0.42 · 2.37× | 1.225 → 0.33 · 3.71×
250 | 3.165 → 0.22 · 14.39× | 3.3 → 0.17 · 19.41× | 3.765 → 0.35 · 10.76×
500 | 6.215 → 0.245 · 25.37× | 7.095 → 0.175 · 40.54× | 6.615 → 0.345 · 19.17×
1000 | 14.035 → 0.25 · 56.14× | 15.665 → 0.18 · 87.03× | 15.8 → 0.365 · 43.29×


### Jump between distant clips

Cuts | Linux | macOS | Windows
--- | ---: | ---: | ---:
1 | 0.41 → 0.35 · 1.17× | 0.16 → 0.26 · 0.62× | 0.39 → 0.39 · 1.00×
50 | 0.94 → 0.38 · 2.47× | 0.81 → 0.31 · 2.61× | 1.05 → 0.42 · 2.50×
250 | 3.15 → 0.41 · 7.68× | 3.41 → 0.25 · 13.64× | 4.12 → 0.71 · 5.80×
500 | 6.17 → 0.61 · 10.11× | 6.26 → 0.6 · 10.43× | 6.66 → 0.74 · 9.00×
1000 | 12.25 → 0.81 · 15.12× | 13.73 → 0.74 · 18.55× | 15.28 → 1.06 · 14.42×


### Apply all cuts in React

Cuts | Linux | macOS | Windows
--- | ---: | ---: | ---:
1 | 1.1 → 1.1 · 1.00× | 0.7 → 1.2 · 0.58× | 1.2 → 1.1 · 1.09×
50 | 6.7 → 5.6 · 1.20× | 5.5 → 6.7 · 0.82× | 7.7 → 6.3 · 1.22×
250 | 37 → 23.2 · 1.59× | 38.2 → 17.6 · 2.17× | 48.3 → 29.8 · 1.62×
500 | 95.8 → 47.4 · 2.02× | 104.3 → 41.8 · 2.50× | 109 → 58 · 1.88×
1000 | 416.1 → 99.8 · 4.17× | 354.9 → 87.3 · 4.07× | 341.8 → 132.3 · 2.58×

## Does the order change the result?

Each cell below shows the **first run / repeat** at 1,000 cuts. The [repeat](https://github.com/ditherex/Cap/actions/runs/49714616008) measured the candidate before the baseline. Each OS used one machine for all seven comparisons. Runner availability and CPU models can differ between runs. The repeat used macOS 15 on Intel. The repeat ran only the largest fixture, so the two runs also differ in warmup history.

On Windows, the unchanged control measured subtraction at 29.4 → 15.4 ms in the first run. That 1.91× difference with identical code shows why a single timing ratio needs a cross-check. On the repeat the same control measured 14.6 → 15.6 ms (0.94×). The CSV files contain all operations, including slowdowns.

Comparison | Linux | macOS | Windows
--- | ---: | ---: | ---:
[#1](https://github.com/ditherex/Cap/pull/1) Combine edits | 17.01× / 16.91× | 12.00× / 11.76× | 16.59× / 15.61×
[#2](https://github.com/ditherex/Cap/pull/2) Subtract cuts | 160.48× / 272.23× | 284.71× / 295.88× | 351.68× / 198.96×
[#3](https://github.com/ditherex/Cap/pull/3) Classify segments | 33.25× / 43.10× | 50.81× / 30.37× | 50.18× / 37.96×
[#4](https://github.com/ditherex/Cap/pull/4) Convert playback times | 547.23× / 585.85× | 1131.59× / 673.08× | 454.69× / 557.79×
[#5](https://github.com/ditherex/Cap/pull/5) Reuse React controls | 24.32× / 26.25× | 34.23× / 22.77× | 24.72× / 28.38×
[#6](https://github.com/ditherex/Cap/pull/6) Unchanged editor control | 1.00× / 1.01× | 1.24× / 0.95× | 0.99× / 1.04×
PRs #1–5 together | 56.14× / 46.23× | 87.03× / 51.33× | 43.29× / 56.80×


PRs #1–5 together | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 16.80× / 16.91× | 14.29× / 21.51× | 16.74× / 15.74×
Subtract cuts from the original clip | 225.78× / 265.01× | 238.14× / 459.52× | 259.37× / 185.47×
Build and classify timeline segments | 41.93× / 46.77× | 48.00× / 23.28× | 42.56× / 37.90×
Normalize timeline state | 16.17× / 14.63× | 11.68× / 14.45× | 14.09× / 13.69×
Convert 120 sets of timestamps using a prepared view | 485.97× / 532.39× | 481.28× / 1011.51× | 586.87× / 555.71×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 41.89× / 50.97× | 65.85× / 70.13× | 52.82× / 46.19×
Apply all cuts in React | 4.17× / 2.78× | 4.07× / 3.80× | 2.58× / 2.52×
Update the playhead within a clip | 56.14× / 46.23× | 87.03× / 51.33× | 43.29× / 56.80×
Jump between distant clips | 15.12× / 16.30× | 18.55× / 14.14× | 14.42× / 17.51×

The [repeat measurements](repeat.csv) use the same units as the [first run](medians.csv).
## Combined calculations at 1,000 cuts

Operation | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 2.625 → 0.15625 · 16.80× | 1.875 → 0.13125 · 14.29× | 2.825 → 0.16875 · 16.74×
Subtract cuts from the original clip | 12.7 → 0.05625 · 225.78× | 16 → 0.067188 · 238.14× | 15.4 → 0.059375 · 259.37×
Build and classify timeline segments | 11.4 → 0.27187 · 41.93× | 15.6 → 0.325 · 48.00× | 13.7 → 0.32187 · 42.56×
Normalize timeline state | 4.7 → 0.29063 · 16.17× | 4.6 → 0.39375 · 11.68× | 4.8 → 0.34063 · 14.09×
Convert 120 sets of timestamps using a prepared view | 22.4 → 0.046094 · 485.97× | 18.8 → 0.039062 · 481.28× | 24.3 → 0.041406 · 586.87×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 177 → 4.225 · 41.89× | 238.7 → 3.625 · 65.85× | 206 → 3.9 · 52.82×

## How to interpret the results

Each job tested one pinned candidate and the common baseline in separate pages in the same Chromium instance. For each cut count the harness alternated which page ran first. It warmed up three times and collected nine samples per operation and version. The two pages must produce equal values, including the checked React text and saved draft. Playback updates average 20 events per sample and seeks average 10. The five timeline sizes are synthetic, so a change in timing does not predict every recording. Each system and variant used a single runner. Small differences can reflect scheduling, garbage collection or timer precision.

The harness comes from PR #6. It adds two isolated calculations for segment classification and state normalization, and normalizes Windows paths for Git. Each job runs 16 web test files and compares 10,000 seeded inputs against the baseline.

## All changes by operation at 1,000 cuts

### [#1](https://github.com/ditherex/Cap/pull/1) Combine edits

Operation | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 1.8875 → 0.11094 · 17.01× | 2.0625 → 0.17188 · 12.00× | 2.825 → 0.17031 · 16.59×
Subtract cuts from the original clip | 9.7 → 9.2 · 1.05× | 15.9 → 11.6 · 1.37× | 15.5 → 15.4 · 1.01×
Build and classify timeline segments | 8.7 → 9.3 · 0.94× | 12 → 14.3 · 0.84× | 13.8 → 13.9 · 0.99×
Normalize timeline state | 3.5 → 3.45 · 1.01× | 4.9 → 4.6 · 1.07× | 4.85 → 4.85 · 1.00×
Convert 120 sets of timestamps using a prepared view | 17.9 → 16.1 · 1.11× | 19.9 → 29.6 · 0.67× | 24.5 → 24.1 · 1.02×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 134.4 → 135.1 · 0.99× | 214.6 → 213.4 · 1.01× | 203.6 → 202.9 · 1.00×
Apply all cuts in React | 232.1 → 212.2 · 1.09× | 337.9 → 449.9 · 0.75× | 323.1 → 311.3 · 1.04×
Update the playhead within a clip | 8.49 → 9.05 · 0.94× | 12.79 → 13.815 · 0.93× | 14.07 → 15.42 · 0.91×
Jump between distant clips | 8.25 → 8.61 · 0.96× | 12.23 → 16.56 · 0.74× | 13.68 → 15.1 · 0.91×


### [#2](https://github.com/ditherex/Cap/pull/2) Subtract cuts

Operation | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 1.55 → 1.575 · 0.98× | 1.6875 → 1.675 · 1.01× | 1.575 → 1.5875 · 0.99×
Subtract cuts from the original clip | 8.4 → 0.052344 · 160.48× | 11.9 → 0.041797 · 284.71× | 13.6 → 0.038672 · 351.68×
Build and classify timeline segments | 8.4 → 8.3 · 1.01× | 11.9 → 12 · 0.99× | 8.8 → 8.8 · 1.00×
Normalize timeline state | 3.2 → 3.275 · 0.98× | 4.075 → 4 · 1.02× | 3.275 → 3.45 · 0.95×
Convert 120 sets of timestamps using a prepared view | 15.9 → 15.9 · 1.00× | 19.4 → 17.9 · 1.08× | 21.4 → 15.4 · 1.39×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 119.1 → 68.9 · 1.73× | 191.8 → 91.5 · 2.10× | 130.6 → 72 · 1.81×
Apply all cuts in React | 197.9 → 148.7 · 1.33× | 237.3 → 157.5 · 1.51× | 235.5 → 144.1 · 1.63×
Update the playhead within a clip | 9.88 → 9.36 · 1.06× | 9.365 → 9.655 · 0.97× | 9.5 → 9.26 · 1.03×
Jump between distant clips | 9.87 → 8.83 · 1.12× | 9.1 → 9.48 · 0.96× | 8.49 → 8.22 · 1.03×


### [#3](https://github.com/ditherex/Cap/pull/3) Classify segments

Operation | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 2.775 → 2.775 · 1.00× | 3.275 → 3.375 · 0.97× | 2.85 → 2.9 · 0.98×
Subtract cuts from the original clip | 14.9 → 14.9 · 1.00× | 18.9 → 20 · 0.95× | 15.6 → 15.8 · 0.99×
Build and classify timeline segments | 13.3 → 0.4 · 33.25× | 18.1 → 0.35625 · 50.81× | 13.8 → 0.275 · 50.18×
Normalize timeline state | 4.7 → 0.3125 · 15.04× | 6 → 0.35938 · 16.70× | 4.7 → 0.32187 · 14.60×
Convert 120 sets of timestamps using a prepared view | 23.2 → 23.4 · 0.99× | 26.9 → 27.4 · 0.98× | 24.1 → 23.9 · 1.01×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 197.4 → 101.7 · 1.94× | 250.1 → 135.6 · 1.84× | 203.1 → 105 · 1.93×
Apply all cuts in React | 452.5 → 198.6 · 2.28× | 508.1 → 246.9 · 2.06× | 310.3 → 201.4 · 1.54×
Update the playhead within a clip | 13.93 → 12.71 · 1.10× | 18.48 → 19.21 · 0.96× | 13.73 → 14.665 · 0.94×
Jump between distant clips | 13.03 → 12.58 · 1.04× | 18.5 → 18.63 · 0.99× | 13.53 → 13.55 · 1.00×


### [#4](https://github.com/ditherex/Cap/pull/4) Convert playback times

Operation | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 2.775 → 2.775 · 1.00× | 7.25 → 3.8 · 1.91× | 2.7 → 3.575 · 0.76×
Subtract cuts from the original clip | 14.7 → 14.8 · 0.99× | 46.4 → 24.2 · 1.92× | 13.4 → 13.8 · 0.97×
Build and classify timeline segments | 13.2 → 13.5 · 0.98× | 39.9 → 22.9 · 1.74× | 12.3 → 16.8 · 0.73×
Normalize timeline state | 4.7 → 15.9 · 0.30× | 15.1 → 7.7 · 1.96× | 4.9 → 15.1 · 0.32×
Convert 120 sets of timestamps using a prepared view | 23.3 → 0.042578 · 547.23× | 61 → 0.053906 · 1131.59× | 23.8 → 0.052344 · 454.69×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 197.5 → 86.5 · 2.28× | 626.3 → 164.9 · 3.80× | 184.4 → 95.6 · 1.93×
Apply all cuts in React | 310.7 → 240.2 · 1.29× | 990.8 → 459.8 · 2.15× | 334.5 → 280.5 · 1.19×
Update the playhead within a clip | 14.005 → 13.27 · 1.06× | 29.725 → 23.365 · 1.27× | 15.005 → 16.875 · 0.89×
Jump between distant clips | 13.73 → 12.91 · 1.06× | 32.07 → 23.56 · 1.36× | 14.46 → 15.5 · 0.93×


### [#5](https://github.com/ditherex/Cap/pull/5) Reuse React controls

Operation | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 2.575 → 2.55 · 1.01× | 1.5 → 1.475 · 1.02× | 2.9 → 2.975 · 0.97×
Subtract cuts from the original clip | 12.4 → 12.4 · 1.00× | 11.5 → 11.1 · 1.04× | 15.5 → 15.9 · 0.97×
Build and classify timeline segments | 10.9 → 11 · 0.99× | 11.4 → 11.5 · 0.99× | 13.6 → 13.6 · 1.00×
Normalize timeline state | 4.6 → 4.65 · 0.99× | 4.075 → 4.25 · 0.96× | 5 → 4.9 · 1.02×
Convert 120 sets of timestamps using a prepared view | 22.4 → 22.3 · 1.00× | 18 → 16.6 · 1.08× | 24.2 → 24.4 · 0.99×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 174.2 → 172.1 · 1.01× | 156.9 → 161.4 · 0.97× | 203.8 → 205.8 · 0.99×
Apply all cuts in React | 412.3 → 280.9 · 1.47× | 229.5 → 212.1 · 1.08× | 330.4 → 333.2 · 0.99×
Update the playhead within a clip | 13.495 → 0.555 · 24.32× | 9.755 → 0.285 · 34.23× | 13.47 → 0.545 · 24.72×
Jump between distant clips | 12.45 → 1.4 · 8.89× | 9.1 → 0.75 · 12.13× | 13.17 → 1.31 · 10.05×


### [#6](https://github.com/ditherex/Cap/pull/6) Unchanged editor control

Operation | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 2.775 → 2.775 · 1.00× | 3.25 → 3.3 · 0.98× | 2.9 → 2.9 · 1.00×
Subtract cuts from the original clip | 14.8 → 14.8 · 1.00× | 20.2 → 20.7 · 0.98× | 29.4 → 15.4 · 1.91×
Build and classify timeline segments | 13.2 → 13.9 · 0.95× | 11.7 → 19.9 · 0.59× | 15 → 13.7 · 1.09×
Normalize timeline state | 4.75 → 4.7 · 1.01× | 6.2 → 8.8 · 0.70× | 5.6 → 5.2 · 1.08×
Convert 120 sets of timestamps using a prepared view | 23.3 → 23.5 · 0.99× | 33.3 → 31.9 · 1.04× | 25.3 → 24.1 · 1.05×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 197 → 197 · 1.00× | 284.8 → 261.8 · 1.09× | 239.5 → 207 · 1.16×
Apply all cuts in React | 303.3 → 305.5 · 0.99× | 508.9 → 426.8 · 1.19× | 370.6 → 327.4 · 1.13×
Update the playhead within a clip | 13.105 → 13.16 · 1.00× | 23.015 → 18.635 · 1.24× | 14.285 → 14.39 · 0.99×
Jump between distant clips | 12.57 → 12.49 · 1.01× | 21.99 → 18.03 · 1.22× | 13.62 → 14.05 · 0.97×


### PRs #1–5 together

Operation | Linux | macOS | Windows
--- | ---: | ---: | ---:
Combine two sets of edits | 2.625 → 0.15625 · 16.80× | 1.875 → 0.13125 · 14.29× | 2.825 → 0.16875 · 16.74×
Subtract cuts from the original clip | 12.7 → 0.05625 · 225.78× | 16 → 0.067188 · 238.14× | 15.4 → 0.059375 · 259.37×
Build and classify timeline segments | 11.4 → 0.27187 · 41.93× | 15.6 → 0.325 · 48.00× | 13.7 → 0.32187 · 42.56×
Normalize timeline state | 4.7 → 0.29063 · 16.17× | 4.6 → 0.39375 · 11.68× | 4.8 → 0.34063 · 14.09×
Convert 120 sets of timestamps using a prepared view | 22.4 → 0.046094 · 485.97× | 18.8 → 0.039062 · 481.28× | 24.3 → 0.041406 · 586.87×
Apply cuts, save history, rebuild the view and map 48 thumbnails | 177 → 4.225 · 41.89× | 238.7 → 3.625 · 65.85× | 206 → 3.9 · 52.82×
Apply all cuts in React | 416.1 → 99.8 · 4.17× | 354.9 → 87.3 · 4.07× | 341.8 → 132.3 · 2.58×
Update the playhead within a clip | 14.035 → 0.25 · 56.14× | 15.665 → 0.18 · 87.03× | 15.8 → 0.365 · 43.29×
Jump between distant clips | 12.25 → 0.81 · 15.12× | 13.73 → 0.74 · 18.55× | 15.28 → 1.06 · 14.42×

## Reproduce the checks

Use the [original workflow](https://github.com/ditherex/Cap/blob/c99a2c11b71e5a2a315553b59ac5cb4569c5dd7a/.github/workflows/cap-timeline.yml) to see how the changes were applied. GitHub stores the raw timing arrays, batch sizes, output hashes, revision list and test logs as 21 artifacts with 30-day retention across the original and recovery runs. The reverse-order runs save one artifact per OS. The CSV files keep 945 comparisons from the first run and 189 from the repeat at full precision.

With GitHub CLI access, run these commands from this directory while the artifacts are available.

```sh
gh run download 49713626318 --repo ditherex/Cap --dir raw
gh run download 49716448956 --repo ditherex/Cap --dir raw
gh run download 49716563373 --repo ditherex/Cap --dir raw
gh run download 49714616008 --repo ditherex/Cap --dir raw
python3 audit.py raw
```
