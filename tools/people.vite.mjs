const cache = process.env.PEOPLE_CACHE;
export default { root: process.cwd(), cacheDir: cache, server: { port: 5201, strictPort: true, hmr: false, fs: { allow: [process.cwd(), cache] } }, optimizeDeps: { entries: ['tools/people.html'] } };
