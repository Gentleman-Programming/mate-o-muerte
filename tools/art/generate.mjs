// Generates every missing image of the manifest through Codex CLI.
// Usage: node tools/art/generate.mjs [idPrefix ...]   (JOBS=n sets how many run at once)
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { jobs } from './manifest.mjs';

const RAW = resolve(import.meta.dirname, '../../art/raw');
mkdirSync(RAW, { recursive: true });
const out = id => join(RAW, `${id}.png`);
const only = process.argv.slice(2);
const cwd = mkdtempSync(join(tmpdir(), 'gc-art-'));

function run(job) {
  const args = ['exec', '--ignore-user-config', '--skip-git-repo-check', '-s', 'read-only', '--json', '-C', cwd,
    '-c', 'model_reasoning_effort="low"', '-c', 'project_doc_max_bytes=0'];
  if (job.ref) args.push('-i', out(job.ref));
  const prompt = `Call the built-in image_gen tool exactly once and then stop; run no shell command.${job.ref ? ' The attached image is a visual reference for the character design and pixel style.' : ''} Use this prompt verbatim:\n${job.prompt}`;
  return new Promise(done => {
    const p = spawn('codex', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let log = '';
    p.stdout.on('data', d => (log += d));
    p.stderr.on('data', d => (log += d));
    p.stdin.end(prompt);
    p.on('close', () => {
      const thread = log.match(/"thread_id":"([^"]+)"/)?.[1];
      const dir = thread && join(homedir(), '.codex/generated_images', thread);
      const png = dir && existsSync(dir) && readdirSync(dir).filter(f => f.endsWith('.png'))[0];
      if (png) copyFileSync(join(dir, png), out(job.id));
      done(png ? null : log.slice(-500));
    });
  });
}

const pending = jobs.filter(j => !existsSync(out(j.id)) && (!only.length || only.some(p => j.id.startsWith(p))));
console.log(`${pending.length} images to generate`);
let failures = 0;
async function worker() {
  while (pending.length) {
    // A job waits until its reference exists; skip over it while another worker makes it.
    const i = pending.findIndex(j => !j.ref || existsSync(out(j.ref)));
    if (i < 0) { await new Promise(r => setTimeout(r, 2000)); if (!running) return; continue; }
    const [job] = pending.splice(i, 1);
    running++;
    const t = Date.now();
    const error = await run(job);
    running--;
    if (error) failures++;
    console.log(`${error ? 'FAIL' : 'ok'} ${job.id} ${Math.round((Date.now() - t) / 1000)}s ${error ?? ''}`);
    if (failures >= 6) { console.log('Too many failures, stopping'); process.exit(1); }
  }
}
let running = 0;
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 8) }, worker));
process.exit(failures ? 1 : 0);
