import { submit, result } from './turn.mjs';
const [first, ...rest] = process.argv.slice(2), name = first === '--result' ? rest[0] : submit(process.argv.slice(2)); console.error(`job ${name} waits`); process.exit(await result(name));
