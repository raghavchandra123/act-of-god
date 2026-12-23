const TYPES = { float32: Float32Array, uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, uint32: Uint32Array }, WHOLE = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array };

export function decode(head, bytes) {
  const out = {};
  for (const [name, m] of Object.entries(head.attrs)) {
    const { count, size, width, offset, lo, span } = m, rows = count / size, ints = new WHOLE[width](count);
    for (let s = 0; s < size; s++) {
      let last = 0;
      for (let i = 0, p = offset + s * rows; i < rows; i++, p++) {
        let z = 0; for (let b = 0; b < width; b++) z |= bytes[p + b * count] << (8 * b);
        last += (z >>> 1) ^ -(z & 1); ints[i * size + s] = last;
      }
    }
    if (m.type !== 'float32') { out[name] = new TYPES[m.type](ints.buffer); continue; }
    const f = out[name] = new Float32Array(count);
    for (let i = 0; i < count; i++) f[i] = lo[i % size] + ints[i] / 65535 * span[i % size];
  }
  return out;
}

export async function gunzip(response) {
  if (!response.ok) throw new Error(`could not load ${response.url}`);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function loadPack(base) {
  const [head, buf] = await Promise.all([fetch(`${base}.json`).then(r => r.json()), fetch(`${base}.pak`).then(gunzip)]);
  return { head, attrs: decode(head, new Uint8Array(buf)) };
}
