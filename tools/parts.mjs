import { registerHooks } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
registerHooks({ load(url, ctx, next) { if (url.endsWith('.json')) return { format: 'module', shortCircuit: true, source: `export default ${fs.readFileSync(new URL(url), 'utf8')}` }; return next(url, ctx); } });

export async function gunner(base = '.') {
  const root = path.resolve(base), at = f => import(`${root}/src/${f}`); globalThis.fetch = async p => new Response(fs.readFileSync(`${root}/public${p}`));
  const THREE = await import(`${root}/node_modules/three/build/three.module.js`), { loadModels, Props, buildHotel } = await at('world/props.js'), { Stage } = await at('world/stage.js'), { height } = await at('world/landscape.js'), { ROOMS } = await at('sim/hotel.js'), { Aim } = await at('play/aim.js'), { makeContract, buildWorld } = await at('sim/contract.js');
  const mat = () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), surfaces = { solid: mat, glass: mat, state: () => ({ uHide: { value: 0 }, uGlow: { value: new THREE.Vector2() }, uChar: { value: 0 }, uWet: { value: 0 }, uSeed: { value: 0 } }) };
  const models = await loadModels(), hotel = buildHotel(models, surfaces, ROOMS.map(() => new THREE.Group()), new THREE.Scene()), camera = new THREE.PerspectiveCamera(6, 1.78, 1, 2200), view = { camera, dir: new THREE.Vector3(0, 0, -1), zoom: 8 }, c = new THREE.Vector3(), n = new THREE.Vector3(), v = [0, 1, 2].map(() => new THREE.Vector3());
  const eye = x => camera.position.set(x, Math.max(height(x, 103), 8.2) + 2.1, 103), RIDGE = Array.from({ length: 13 }, (_, i) => -36 + i * 6);
  const spots = (props, stage, t, name) => {
    const out = stage.hung.filter(h => h.thing === t && h.part === name && h.y1 - h.y0 > 0.1).flatMap(h => [0.15, 0.3, 0.5, 0.7, 0.85].map(f => new THREE.Vector3(h.x, h.y0 + (h.y1 - h.y0) * f, h.z))), q = props.views.get(t.id), k = q ? q.parts.indexOf(name) : -1; if (k < 0) return out;
    const g = q.mesh.geometry, { position: P, surf: S } = g.attributes, I = g.index, faces = []; eye(Math.min(36, Math.max(-36, t.pos.x)));
    for (let i = 0; i < I.count; i += 3) { if (S.getY(I.getX(i)) !== k) continue; for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(P, I.getX(i + j)).applyMatrix4(q.mesh.matrixWorld); n.subVectors(v[1], v[0]).cross(c.subVectors(v[2], v[0])); const mid = new THREE.Vector3().add(v[0]).add(v[1]).add(v[2]).divideScalar(3), size = n.length(); if (size) faces.push({ mid, seen: n.dot(c.copy(camera.position).sub(mid).normalize()) }); }
    faces.sort((a, b) => b.seen - a.seen); const top = faces.slice(0, 6), high = [...faces].sort((a, b) => b.mid.y - a.mid.y).slice(0, 3), rest = faces.filter((_, i) => i % Math.ceil(faces.length / 8) === 0); return [...out, ...[...top, ...high, ...rest].map(f => f.mid)];
  };
  return seed => {
    const contract = makeContract(seed), { world } = buildWorld(contract), groups = ROOMS.map(() => new THREE.Group()), props = new Props(models, surfaces, groups); world.people.length = 0; for (let i = 0; i < 10; i++) world.step(); for (const t of world.things.values()) if (t.type !== 'frozen_lake') props.add(t); for (const m of hotel) m.updateMatrixWorld();
    const stage = Object.assign(Object.create(Stage.prototype), { hotel, props, world, groups, models, hung: [], rods: new THREE.InstancedMesh(new THREE.BufferGeometry(), mat(), 400), lake: { userData: { holes: [] } } }); stage.hangings(); const aim = new Aim(stage, view, new Map()), found = [];
    for (const t of world.things.values()) for (const p of t.def.parts) {
      if (p.role === 'body' || t.type === 'frozen_lake') continue; const points = spots(props, stage, t, p.name), why = {}; let from = null, later = null;
      for (const x of [...RIDGE].sort((a, b) => Math.abs(a - t.pos.x) - Math.abs(b - t.pos.x))) { eye(x); for (const q of points) { camera.lookAt(q); camera.updateMatrixWorld(); view.dir.copy(q).sub(camera.position).normalize(); let h = aim.cast(undefined, undefined, true, false), n = 0; while (n < 6 && h?.thing === t && h.part !== p.name && ['shatter', 'latch'].includes(t.parts[h.part].role)) { n++; h = aim.cast(h.point.clone().addScaledVector(view.dir, 0.01), view.dir, true, false); } if (h?.thing === t && h.part === p.name) { if (!n) { from = x; break; } later ??= x; } const k = h?.thing ? h.thing === t ? `its own ${h.part}` : h.thing.type : h?.kind === 'wall' ? h.point.z > 14 ? 'railing or snow bank' : 'wall' : h?.kind === 'ground' ? 'snowdrift' : 'nothing'; why[k] = (why[k] ?? 0) + 1; } if (from !== null) break; }
      found.push({ seed, type: t.type, part: p.name, role: p.role, room: t.room.id, at: t.pos, drawn: points.length > 0, from, later, why: Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0]).join(', ') });
    }
    world.physics.free(); return found;
  };
}

const file = n => path.resolve('tools/done/parts', `${n}.json`);
if (process.argv[1]?.endsWith('parts.mjs') && process.argv[2] !== 'sum') {
  const [, , from = 0, to = 4, base = '.', name = `${from}-${to}`] = process.argv, t0 = performance.now(), look = await gunner(base), all = []; for (let i = +from; i < +to; i++) { all.push(...look(101 + i * 7919)); console.log(`hotel ${101 + i * 7919}: ${all.length} parts, ${((performance.now() - t0) / 1000).toFixed(0)} s`); } fs.mkdirSync(path.dirname(file('x')), { recursive: true }); fs.writeFileSync(file(name), JSON.stringify(all));
}
if (process.argv[2] === 'sum') {
  const all = process.argv.slice(3).flatMap(n => JSON.parse(fs.readFileSync(file(n), 'utf8'))), by = {}; for (const f of all) { const e = (by[`${f.type} / ${f.part} (${f.role})`] ??= { n: 0, hit: 0, later: 0, bare: 0, where: [], why: {} }); e.n++; if (!f.drawn) e.bare++; else if (f.from !== null) e.hit++; else if (f.later !== null) e.later++; else { e.why[f.why] = (e.why[f.why] ?? 0) + 1; if (e.where.length < 3) e.where.push(`${f.seed} ${f.room} ${f.at.x.toFixed(1)},${f.at.y.toFixed(1)},${f.at.z.toFixed(1)}`); } }
  const kinds = Object.entries(by), never = kinds.filter(([, e]) => !e.hit && !e.later), some = kinds.filter(([, e]) => (e.hit || e.later) && e.hit + e.later < e.n), inside = kinds.filter(([, e]) => e.later), pct = (a, b) => `${a} of ${b} (${(100 * a / b).toFixed(1)}%)`, say = ([k, e]) => `${k}: hit in ${e.hit + e.later} of ${e.n}${e.bare ? `, not drawn ${e.bare}` : ''} | ${Object.entries(e.why).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => `${w} x${n}`).join('; ')} | ${e.where.join('; ')}`;
  console.log(`${new Set(all.map(f => f.seed)).size} hotels. Kinds of part that can be hit in at least one: ${pct(kinds.length - never.length, kinds.length)}. Single parts that can be hit: ${pct(all.filter(f => f.from !== null || f.later !== null).length, all.length)}`); console.log(`Only after their own glass or door is shot: ${inside.map(([k, e]) => `${k} ${e.later} of ${e.n}`).join('; ') || 'none'}`); console.log('NEVER:'); never.forEach(e => console.log(say(e))); console.log('SOMETIMES NOT:'); some.sort((a, b) => (b[1].n - b[1].hit - b[1].later) - (a[1].n - a[1].hit - a[1].later)).forEach(e => console.log(say(e)));
}
