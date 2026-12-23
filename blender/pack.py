import gzip, json
import numpy as np

def encode(a):
    a = np.ascontiguousarray(a); meta = {'type': a.dtype.name, 'size': int(a.shape[1]), 'count': int(a.size)}
    if a.dtype == np.float32:
        lo = a.min(0); span = a.max(0) - lo; span[span == 0] = 1; meta.update(lo=[float(v) for v in lo], span=[float(v) for v in span]); a = np.round((a - lo) / span * 65535).astype(np.uint16)
    width = a.dtype.itemsize; d = np.diff(a.astype(np.int64), axis=0, prepend=np.zeros((1, a.shape[1]), np.int64)); bits = 8 * width
    d = ((d + (1 << (bits - 1))) & ((1 << bits) - 1)) - (1 << (bits - 1)); z = ((d << 1) ^ (d >> 63)) & ((1 << bits) - 1)
    raw = z.T.astype({1: '<u1', 2: '<u2', 4: '<u4'}[width]).copy().view(np.uint8).reshape(-1, width).T.tobytes()
    meta['width'] = width; return meta, raw

def write(base, hdr, attrs):
    hdr['attrs'] = {}; off = 0; parts = []
    for k, a in attrs.items(): meta, raw = encode(a); meta['offset'] = off; hdr['attrs'][k] = meta; parts.append(raw); off += len(raw)
    blob = gzip.compress(b''.join(parts), 9, mtime=0)
    with open(base + '.pak', 'wb') as f: f.write(blob)
    with open(base + '.json', 'w') as f: json.dump(hdr, f)
    return len(blob)
