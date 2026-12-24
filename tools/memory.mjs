import { spawn, execSync } from 'node:child_process';
// ps counts only resident pages: compressed ones, such as untouched typed arrays, are missing there. The footprint has them.
const READER = `
import ctypes, time
lib = ctypes.CDLL('/usr/lib/libproc.dylib'); pids = (ctypes.c_int * 8192)(); info = ctypes.create_string_buffer(512)
while True:
    n = lib.proc_listallpids(pids, ctypes.sizeof(pids)); out = []
    for p in pids[:n]:
        if p and lib.proc_pid_rusage(p, 2, info) == 0: out.append('%d:%d' % (p, int.from_bytes(info.raw[72:80], 'little') >> 20))
    print(' '.join(out), flush=True); time.sleep(0.5)
`;
let sizes = new Map(), at = 0;
const read = () => {
  const reader = spawn('/usr/bin/python3', ['-I', '-c', READER], { stdio: ['ignore', 'pipe', 'ignore'] }); let rest = '';
  reader.stdout.on('data', d => { const lines = (rest + d).split('\n'); rest = lines.pop(); if (lines.length) { sizes = new Map(lines.at(-1).split(' ').map(s => s.split(':').map(Number))); at = Date.now(); } });
  reader.on('exit', () => setTimeout(read, 1000)); reader.on('error', () => {}); process.on('exit', () => reader.kill());
};
read();
export const fresh = () => Date.now() - at < 4000;
export const list = () => execSync('ps -Ao pid=,ppid=,pgid=,command=', { maxBuffer: 1 << 26 }).toString().split('\n').map(l => l.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map(m => ({ pid: +m[1], parent: +m[2], group: +m[3], command: m[4], gb: (sizes.get(+m[1]) ?? 0) / 1024 }));
export function sessionOf(all) { const by = new Map(all.map(p => [p.pid, p])); for (let q = by.get(process.pid); q; q = by.get(q.parent)) if (/claude\.app\/Contents\/MacOS\/claude/.test(q.command)) return q.pid; return null; }
export function strays(all, session, groups) {
  const by = new Map(all.map(p => [p.pid, p])), ours = p => { for (let q = by.get(p.parent), n = 0; q && n < 20; q = by.get(q.parent), n++) if (q.command.includes('act-of-god/tools/done/direct.mjs') || q.parent === session && q.command.includes('shell-snapshots')) return true; return false; };
  return all.filter(p => !groups.has(p.group) && p.gb > 0.2 && ours(p));
}
