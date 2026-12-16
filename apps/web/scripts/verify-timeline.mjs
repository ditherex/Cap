import { deepStrictEqual as same } from "node:assert";
import { execFileSync } from "node:child_process";
import { stripTypeScriptTypes } from "node:module";

const current = await import("../lib/video-edits.ts");

const revision = process.argv[2] ?? "ab926cd3fcdbfd83e6f52e276f8e8ff03cf9153c";
const original = execFileSync(
	"git",
	["show", `${revision}:apps/web/lib/video-edits.ts`],
	{ cwd: new URL("../", import.meta.url), encoding: "utf8" },
);
const baseline = await import(
	`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(original)).toString("base64")}`
);
let seed = 4132;
function random(limit) {
	seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
	return Math.floor((limit * seed) / 4294967296);
}
const time = () => random(8000) / 1000 - 1;
function ranges() {
	return Array.from({ length: random(14) }, () => {
		const start = time();
		return { start, end: start + (random(1100) - 200) / 1000 };
	});
}
const spec = (keepRanges) => ({ version: 1, sourceDuration: 6.5, keepRanges });
function outputPlayhead(t, s) {
	const value = baseline.mapSourceTimeToOutputTime(t, s);
	if (value !== null) return value;
	let offset = 0;
	for (const range of s.keepRanges) {
		if (t < range.start) return offset;
		if (t <= range.end) return offset + (t - range.start);
		offset += range.end - range.start;
	}
	return offset;
}
for (let iteration = 0; iteration < 10000; iteration++) {
	const raw = {
		duration: 6.5,
		trimStart: random(2) ? time() : 0,
		trimEnd: random(2) ? time() : 6.5,
		splitPoints: Array.from({ length: random(24) }, time),
		deletedRanges: ranges(),
		selectedSegmentId: null,
	};
	const base = ranges(),
		cuts = ranges();
	const state = iteration % 2 ? baseline.normalizeTimelineState(raw) : raw;
	if (iteration % 4 === 0)
		state.selectedSegmentId =
			baseline.getTimelineSegments(state)[0]?.id ?? null;
	const projection = baseline.getTimelineDisplaySegments(state);
	const compare = (method, ...args) => {
		const expected = baseline[method](...args);
		same(current[method](...args), expected, `case ${iteration} ${method}`);
	};
	compare("subtractRanges", base, cuts, 6.5);
	compare("composeEditSpecs", spec(base), spec(cuts));
	compare("normalizeTimelineState", state);
	compare("getTimelineKeepRanges", state);
	compare("removeSplitPoint", state, random(5));
	compare("deleteTimelineRanges", state, cuts);
	compare("removeTimelineDisplaySplitPoint", state, random(5));
	compare(
		"dragTimelineDisplaySplitPoint",
		state,
		random(5),
		["left", "right", "center"][random(3)],
		time(),
	);
	if (projection.length)
		compare(
			"trimTimelineClipEdge",
			state,
			projection[random(projection.length)].id,
			random(2) ? "start" : "end",
			time(),
		);
	if (!current.createTimelineView) {
		compare("getTimelineEditSpec", state);
		compare("getTimelineSegments", state);
		compare("getTimelineDisplaySegments", state);
		compare("getTimelineDisplaySplitPoints", state);
		continue;
	}
	const view = current.createTimelineView(state);
	same(view.editSpec, baseline.getTimelineEditSpec(state));
	same(view.segments, baseline.getTimelineSegments(state));
	same(view.displaySegments, projection);
	same(view.splitPoints, baseline.getTimelineDisplaySplitPoints(state));
	same(
		view.timeMap.displayDuration,
		baseline.getTimelineDisplayDuration(state),
	);
	const visible = view.segments.filter((segment) => !segment.deleted);
	const edges = [
		...state.deletedRanges.flatMap((r) => [r.start, r.end]),
		...state.splitPoints,
		...view.splitPoints.map((p) => p.time),
	];
	for (const t of [
		NaN,
		Infinity,
		-1,
		0,
		9,
		time(),
		...edges.flatMap((edge) => [edge - 0.001, edge, edge + 0.001]),
	]) {
		same(view.outputPlayhead(t), outputPlayhead(t, view.editSpec));
		same(
			view.timeMap.toDisplay(t),
			baseline.mapTimelineSourceTimeToDisplayTime(state, t),
		);
		same(
			view.timeMap.toSource(t),
			baseline.mapTimelineDisplayTimeToSourceTime(state, t),
		);
		same(
			current.findTimelineSegmentAt(visible, t),
			visible.find((s) => t >= s.start - 0.001 && t <= s.end + 0.001),
		);
	}
}
console.log("10,000 fixtures matched");
