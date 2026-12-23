import { LOOPS, bake } from './loops.js';

for (const name in LOOPS) { const samples = bake(name); postMessage({ name, samples }, [samples.buffer]); }
postMessage({ done: true });
