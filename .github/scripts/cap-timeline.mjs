import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, arch, platform, release } from 'node:os';
import assert from 'node:assert/strict';

const commits = [
  "ab926cd3fcdbfd83e6f52e276f8e8ff03cf9153c",
  "da6e180d938ce3ff5e3e7774185ada487d927761",
  "390c8c16388067643facbde3c7fb64f060caf48c",
  "6f292d5647fd857a4c633b7b9edbd420251ebbdc",
  "ce8403d6e92b8962ec5adb233871e4822416dc3b",
  "5f99ebc718f5bd3118fc7b9111fb2e228f86a950",
  "14c815eef5c17aa5b99460e30dd62f3ab5903213"
];
const [base] = commits;
const variant = process.env.VARIANT;
assert(/^(pr[1-6]|combined)$/.test(variant));
const targets = variant === 'combined' ? commits.slice(1,6) : [commits[Number(variant.slice(2))]];
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
const bench = 'apps/web/scripts/benchmark-timeline.mjs';
const verify = 'apps/web/scripts/verify-timeline.mjs';

if (process.argv[2] === 'prepare') {
  mkdirSync('results', {recursive:true});
  const required = [...new Set([...targets, commits[6]])];
  git('fetch','--no-tags','--depth=2','https://github.com/ditherex/Cap.git',...required);
  for (const sha of required) assert.equal(git('rev-parse',sha+'^'),base);
  assert.equal(git('diff','--name-only',base,'HEAD','--','apps/web','bun.lock','package.json'),'');
  for (const sha of targets) {
    console.log('Applying',sha);
    git('-c','user.name=Benchmark','-c','user.email=benchmark@localhost','cherry-pick','--no-commit',sha);
  }
  if (variant !== 'combined') assert.equal(git('diff','--name-only',targets[0],'--','apps/web'),'');
  git('restore','--source='+commits[6],'--',bench,verify);
  // Git revision paths require forward slashes even on Windows.
  const source = readFileSync(bench,'utf8')
    .replace('relative(root, path)',String.raw`relative(root, path).replaceAll("\\","/")`)
    .replace('const jobs = {', 'const jobs = {\n\t\tsegments: () => e.getTimelineSegments(state),\n\t\tnormalize: () => e.normalizeTimelineState(state),');
  assert(source.includes('segments: () =>'));
  writeFileSync(bench,source);
  writeFileSync('results/revisions.json',JSON.stringify({variant,base,targets,harness:commits[6]},null,2));
} else {
  assert.equal(process.argv[2],'measure');
  const data = JSON.parse(execFileSync(process.execPath,[bench,base],{encoding:'utf8',stdio:['ignore','pipe','inherit']}));
  const system = {platform:platform(),release:release(),arch:arch(),cpu:cpus()[0].model,cores:cpus().length};
  const report = {variant,targets,system,...data};
  writeFileSync('results/timings.json', JSON.stringify(report,null,2));
  assert.equal(data.results.length,process.env.REVERSE_ORDER ? 9 : 45);
  const summary = ['## '+variant+' on '+system.platform+' '+system.arch,system.cpu+' · Chromium '+data.browser+' · '+data.samples+' samples after '+data.warmups+' warmups','',
    'Cuts | Operation | Base median (ms) | Candidate median (ms) | Ratio',
    '---:|:---|---:|---:|---:'];
  for (const r of data.results) {
    summary.push([r.count,r.name,r.before.median.toFixed(5),r.after.median.toFixed(5),r.speedup.toFixed(2)+'×'].join(' | '));
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary.join('\n')+'\n');
  for (const count of [1,50,250,500,1000]) {
    const rows = data.results.filter(r=>r.count===count).map(r=>[r.name,r.before.median,r.after.median]);
    if (!rows.length) continue;
    console.log('::notice title=Timeline medians::'+JSON.stringify({variant,system,count,rows}));
  }
}
