import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const web = fileURLToPath(new URL("../", import.meta.url));
const root = resolve(web, "../..");
const revision = process.argv[2] ?? "ab926cd3fcdbfd83e6f52e276f8e8ff03cf9153c";
const samples = 9;
const warmups = 3;
const sizes = [1, 50, 250, 500, 1000];

const fixtures = {
	"@cap/ui":
		"export const Button=()=>null,Dialog=Button,DialogContent=Button,DialogDescription=Button,DialogFooter=Button,DialogHeader=Button,DialogTitle=Button",
	"next/navigation": "export const useRouter=()=>({})",
	"@/actions/videos/save-edits":
		"export const saveVideoEdits=()=>{},restoreVideoToOriginal=()=>{}",
	"../_components/CapVideoPlayer":
		"export const CapVideoPlayer=({videoRef})=><video ref={videoRef}/>",
	"../_components/VideoDownloadMenu": "export const VideoDownloadMenu=()=>null",
	"./TranscriptSidebar":
		"export function TranscriptSidebar({onDeleteRanges}){window.cut=onDeleteRanges;return null}",
};

async function bundle(before) {
	const result = await build({
		absWorkingDir: web,
		stdin: {
			resolveDir: web,
			contents: `
				import { createRoot } from "react-dom/client";
				import { flushSync } from "react-dom";
				import { EditVideoClient } from "./app/s/[videoId]/edit/EditVideoClient";
				import * as edits from "./lib/video-edits";
				window.edits = edits;
				window.mount = duration => {
					localStorage.clear();
					const root = createRoot(document.querySelector("main"));
					const video = {id:"test",ownerId:"local",name:"Test",duration,width:1920,height:1080,transcriptionStatus:"COMPLETE"};
					flushSync(()=>root.render(<EditVideoClient video={video} hasExistingEdits={false}/>));
					const media = document.querySelector("video");
					return {
						apply: ranges => flushSync(()=>window.cut(ranges)),
						tick: time => flushSync(()=>{media.currentTime=time; media.dispatchEvent(new Event("timeupdate"))}),
						close: ()=>root.unmount()
					};
				};
			`,
			loader: "jsx",
		},
		bundle: true,
		write: false,
		jsx: "automatic",
		minify: true,
		alias: {
			react: resolve(web, "node_modules/react"),
			"react-dom": resolve(web, "node_modules/react-dom"),
		},
		define: { "process.env.NODE_ENV": '"production"' },
		plugins: [
			{
				name: "isolated-editor",
				setup(api) {
					api.onResolve({ filter: /.*/ }, ({ path }) =>
						Object.hasOwn(fixtures, path)
							? { path, namespace: "fixture" }
							: undefined,
					);
					api.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => ({
						contents: fixtures[path],
						loader: "jsx",
						resolveDir: web,
					}));
					if (before)
						api.onLoad(
							{ filter: /(EditVideoClient\.tsx|video-edits\.ts)$/ },
							({ path }) => ({
								contents: execFileSync(
									"git",
									["show", `${revision}:${relative(root, path)}`],
									{ cwd: root, encoding: "utf8" },
								),
								loader: "tsx",
								resolveDir: dirname(path),
							}),
						);
				},
			},
		],
	});
	return result.outputFiles[0].text;
}

function measure({ count, samples, warmups }) {
	const e = window.edits;
	const duration = count * 8;
	const cuts = Array.from({ length: count }, (_, i) => ({
		start: i * 8 + 3.1,
		end: i * 8 + 3.5,
	}));
	const initial = e.createTimelineState(duration);
	const history = e.createTimelineHistory(initial);
	const state = e.deleteTimelineRanges(initial, cuts);
	const spec = e.getTimelineEditSpec(state);
	const nextSpec = {
		version: 1,
		sourceDuration: count * 7.6,
		keepRanges: cuts,
	};
	function view(s) {
		if (e.createTimelineView) return e.createTimelineView(s);
		const editSpec = e.getTimelineEditSpec(s);
		const keepRanges = e.getTimelineKeepRanges(s);
		return {
			editSpec,
			keepRanges,
			segments: e.getTimelineSegments(s),
			displaySegments: e.getTimelineDisplaySegments(s),
			splitPoints: e.getTimelineDisplaySplitPoints(s),
			timeMap: {
				displayDuration: e.getTimelineDisplayDuration(s),
				toSource: (t) => e.mapTimelineDisplayTimeToSourceTime(s, t),
				toDisplay: (t) => e.mapTimelineSourceTimeToDisplayTime(s, t),
			},
			outputPlayhead(t) {
				const mapped = e.mapSourceTimeToOutputTime(t, editSpec);
				if (mapped !== null) return mapped;
				let offset = 0;
				for (const range of editSpec.keepRanges) {
					if (t < range.start) return offset;
					if (t <= range.end) return offset + (t - range.start);
					offset += range.end - range.start;
				}
				return offset;
			},
		};
	}
	function apply() {
		const updated = e.deleteTimelineRanges(initial, cuts);
		const playable = e.findNextPlayableTime(0, e.getTimelineEditSpec(updated));
		const committed = e.pushTimelineHistory(history, updated).entries[1];
		const v = view(committed);
		const thumbnails = Array.from({ length: 48 }, (_, i) =>
			v.timeMap.toSource(((i + 0.5) / 48) * v.timeMap.displayDuration),
		);
		return [
			playable,
			committed,
			v.editSpec,
			v.keepRanges ?? v.editSpec.keepRanges,
			v.segments,
			v.displaySegments,
			v.splitPoints,
			v.timeMap.displayDuration,
			thumbnails,
		];
	}
	const ready = view(state);
	function playback() {
		const points = [];
		for (let i = 0; i < 120; i++) {
			const t = (duration * (i + 0.5)) / 120;
			points.push(
				ready.timeMap.toDisplay(state.trimStart),
				ready.timeMap.toDisplay(state.trimEnd),
				ready.timeMap.toDisplay(t),
				ready.outputPlayhead(t),
			);
		}
		return points;
	}
	const jobs = {
		apply,
		playback,
		subtract: () =>
			e.subtractRanges([{ start: 0, end: duration }], cuts, duration),
		compose: () => e.composeEditSpecs(spec, nextSpec),
	};
	const results = {};
	for (const [name, fn] of Object.entries(jobs)) {
		const value = fn();
		let batch = 1;
		for (let i = 0; i < warmups; i++) fn();
		for (;;) {
			const start = performance.now();
			for (let j = 0; j < batch; j++) window.sink = fn();
			if (performance.now() - start >= 8 || batch >= 8192) break;
			batch *= 2;
		}
		const ms = [];
		for (let i = 0; i < samples; i++) {
			const start = performance.now();
			for (let j = 0; j < batch; j++) window.sink = fn();
			ms.push((performance.now() - start) / batch);
		}
		results[name] = { batch, ms, value };
	}
	const commit = [],
		ticks = [],
		jumps = [];
	let snapshot;
	for (let i = -warmups; i < samples; i++) {
		const editor = window.mount(duration);
		const start = performance.now();
		editor.apply(cuts);
		const end = performance.now();
		const buttons = document.querySelectorAll(
			'[aria-label="Remove cut"]',
		).length;
		if (buttons !== count) throw new Error(`Missing cuts: ${buttons}`);
		const tickStart = performance.now();
		for (let j = 0; j < 20; j++) editor.tick(0.1 * (j + 1));
		const tickEnd = performance.now();
		if (i >= 0) {
			commit.push(end - start);
			ticks.push((tickEnd - tickStart) / 20);
		}
		snapshot = [
			buttons,
			document.body.textContent,
			localStorage.getItem("cap:edit-timeline-draft:test"),
		];
		if (!snapshot[1].includes("00:02.00") || !snapshot[2])
			throw new Error("Playhead or draft did not update");
		const jumpStart = performance.now();
		for (let j = 0; j < 10; j++) editor.tick(j % 2 === 0 ? duration - 1 : 1);
		const jumpEnd = performance.now();
		if (i >= 0) jumps.push((jumpEnd - jumpStart) / 10);
		if (!document.body.textContent.includes("00:01.00"))
			throw new Error("Seek failed");
		editor.close();
	}
	results.reactCut = { batch: 1, ms: commit, value: snapshot };
	results.reactTick = { batch: 20, ms: ticks, value: snapshot };
	results.reactSeek = { batch: 10, ms: jumps, value: snapshot };
	return results;
}

const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH,
});
const report = {
	revision,
	browser: browser.version(),
	node: process.version,
	samples,
	warmups,
	results: [],
};
try {
	const bundles = await Promise.all([bundle(true), bundle(false)]);
	for (const count of sizes) {
		const pair = [];
		for (const index of sizes.indexOf(count) % 2 ? [1, 0] : [0, 1]) {
			const page = await browser.newPage();
			await page.route("**/*", (route) =>
				route.request().isNavigationRequest()
					? route.fulfill({ contentType: "text/html", body: "<main></main>" })
					: route.abort(),
			);
			await page.goto("http://localhost/");
			await page.addScriptTag({ content: bundles[index] });
			pair[index] = await page.evaluate(measure, { count, samples, warmups });
			await page.close();
		}
		for (const name of Object.keys(pair[0])) {
			const [before, after] = pair.map((r) => r[name]);
			assert.deepEqual(after.value, before.value);
			const hash = createHash("sha256")
				.update(JSON.stringify(before.value))
				.digest("hex");
			const summary = ({ ms, batch }) => ({
				median: ms.toSorted((a, b) => a - b)[Math.floor(samples / 2)],
				ms,
				batch,
			});
			const row = {
				count,
				name,
				before: summary(before),
				after: summary(after),
				hash,
			};
			row.speedup = row.before.median / row.after.median;
			report.results.push(row);
			console.error(
				count,
				name,
				row.before.median.toFixed(4),
				row.after.median.toFixed(4),
				row.speedup.toFixed(2),
			);
		}
	}
	console.log(JSON.stringify(report, null, 2));
} finally {
	await browser.close();
}
