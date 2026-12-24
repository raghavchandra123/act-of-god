import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
export const jobs = fileURLToPath(new URL('./done/jobs/', import.meta.url));
for (const d of ['waiting', 'running', 'done', 'out']) fs.mkdirSync(jobs + d, { recursive: true });
export const load = f => { try { return JSON.parse(fs.readFileSync(jobs + f, 'utf8')); } catch { return null; } };
export const save = (f, data) => { fs.writeFileSync(`${jobs}${f}.new`, JSON.stringify(data)); fs.renameSync(`${jobs}${f}.new`, jobs + f); };
const kindOf = text => (process.env.KIND ?? (process.env.ALONE ? 'alone' : /shot\.mjs/.test(text) ? 'picture' : process.env.TURNS || /[Bb]lender/.test(text) ? 'model' : 'light'));
const few = c => (c.includes('--test') && !c.some(x => x.startsWith('--test-concurrency')) ? c.toSpliced(c.indexOf('--test') + 1, 0, '--test-concurrency=3') : c);
export function submit(cmd) {
  const text = cmd.join(' '), base = (process.env.NAME ?? cmd.filter(c => /[a-z]/.test(c)).at(-1).split('/').at(-1)).replace(/[^\w.-]+/g, '-').slice(0, 48), env = {};
  for (const k of ['DPR', 'FLAGS', 'SHOTS', 'FRESH']) if (process.env[k]) env[k] = process.env[k];
  let name = base; for (let i = 2; ['waiting', 'running', 'done'].some(d => fs.existsSync(`${jobs}${d}/${name}.json`)); i++) name = `${base}.${i}`;
  save(`waiting/${name}.json`, { name, kind: kindOf(text), cmd: few(cmd), cwd: process.cwd(), env, limit: +(process.env.LIMIT ?? 20), at: Date.now() }); return name;
}
export async function result(name) {
  let end, gone = 0; while (!(end = load(`done/${name}.json`))) { gone = ['waiting', 'running'].some(d => fs.existsSync(`${jobs}${d}/${name}.json`)) ? 0 : gone + 1; if (gone > 10) { console.error(`job ${name} was taken out of the queue`); return 1; } await new Promise(r => setTimeout(r, 1000)); }
  process.stdout.write(fs.readFileSync(`${jobs}out/${name}.txt`, 'utf8')); console.error(`job ${name}: ${end.why}, ${end.seconds} s`); return end.code;
}
export async function turn() { if (!process.env.RUNNER) process.exit(await result(submit([process.execPath, ...process.argv.slice(1)]))); }
