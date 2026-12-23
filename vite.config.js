const here = path => new URL(path, import.meta.url).pathname;
export default { base: './', server: { watch: { ignored: [here('.worktrees/**'), here('tools/done/**')] } } };
