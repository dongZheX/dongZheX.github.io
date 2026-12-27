/* A window into a hangar, and a machine that does not stay behind it. The screen is treated as a
 * real opening: the lens is skewed so that the edges of the hall meet the edges of the window from
 * wherever the eye is, and whatever comes nearer than the glass passes in front of the white frame.
 *
 * The machine is a six-wheeled hauler that stands up. It is built from about two hundred rigid
 * pieces, each made of many small parts. Every piece knows two places, one on the hauler and one on
 * a bone of the figure, and the change moves each from the one to the other in its own time. The
 * pieces are placed here, once a frame; the parts of a piece follow on the graphics card. */

const LOOP = 52, RAD = Math.PI / 180, SIDES = [-1, 1];
const ARMOUR = 0, ACCENT = 1, STEEL = 2, DARK = 3, RUBBER = 4, GLASS = 5, LAMP = 6, EYE = 7, HALL = 8, STRIP = 9, PLATE = 10, TAIL = 11;

/* A smooth line through [time, value] that never overshoots. */
const track = (...p) => (t) => {
  if (t <= p[0][0]) return p[0][1];
  const n = p.length - 1;
  if (t >= p[n][0]) return p[n][1];
  let i = 0;
  while (t > p[i + 1][0]) i++;
  const d = (k) => (p[k + 1][1] - p[k][1]) / (p[k + 1][0] - p[k][0]);
  const m = (k) => { if (k === 0 || k === n) return 0; const a = d(k - 1), b = d(k); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = p[i + 1][0] - p[i][0], u = (t - p[i][0]) / h, a = p[i][1], b = p[i + 1][1], m1 = m(i) * h, m2 = m(i + 1) * h;
  return a + u * (m1 + u * (3 * (b - a) - 2 * m1 - m2 + u * (2 * (a - b) + m1 + m2)));
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const ease = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };

export default async function buildMecha(kit) {
  const { THREE, env, shader, bake, renderer, nextFrame } = kit, many = !env.mobile;
  let seed = 20431;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, pick = (a, b) => a + (b - a) * rnd(); // the same machine every time
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
  const euler = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z));
  const basis = new THREE.Matrix4(), ax = V(), ay = V(), az = V();
  // The turn that points +z along d, with +y as near to u as it can be.
  const aim = (d, u = [0, 1, 0], out = Q()) => {
    az.set(...(d.isVector3 ? d.toArray() : d)).normalize(); ay.set(...(u.isVector3 ? u.toArray() : u)); ax.crossVectors(ay, az).normalize(); ay.crossVectors(az, ax);
    return out.setFromRotationMatrix(basis.makeBasis(ax, ay, az));
  };

  /* ---- Building ---------------------------------------------------------- */
  const pieces = [], kinds = { box: [], tube: [] };
  let base = { p: V(), q: Q() };
  const within = (at, q, fn) => { const was = base; base = { p: V(...at).applyQuaternion(was.q).add(was.p), q: was.q.clone().multiply(q ?? Q()) }; fn(); base = was; };
  const put = (kind, x, y, z, hx, hy, hz, mat, { q, rot, taper, bevel } = {}) => {
    const p = V(x, y, z).applyQuaternion(base.q).add(base.p), turn = base.q.clone();
    if (rot) turn.multiply(euler(...rot));
    if (q) turn.multiply(q);
    kinds[kind].push({ piece: pieces.length - 1, p, q: turn, size: [hx, hy, hz], taper: taper ?? [1, 1, 0, 0], mat, seed: rnd(), bevel: bevel ?? Math.min(0.028, 0.22 * Math.min(hx, hy, hz) + 0.004) });
  };
  const box = (x, y, z, w, h, d, mat, o) => put("box", x, y, z, w / 2, h / 2, d / 2, mat, o);
  const AXES = [euler(0, 0, -Math.PI / 2), Q(), euler(Math.PI / 2, 0, 0)];
  const tube = (x, y, z, r, len, axis, mat, o = {}) => put("tube", x, y, z, r, len / 2, r, mat, { ...o, q: o.q ? o.q.clone().multiply(AXES[axis]) : AXES[axis] });
  const rod = (a, b, r, mat, o) => { const p = V(...a), d = V(...b).sub(p), len = d.length(); put("tube", ...p.addScaledVector(d, 0.5).toArray(), r, len / 2, r, mat, { ...o, q: Q().setFromUnitVectors(V(0, 1, 0), d.normalize()) }); };
  const piston = (a, b, r) => { const m = a.map((v, i) => mix(v, b[i], 0.56)); rod(a, m, r, DARK); rod(m, b, r * 0.62, STEEL); rod(a.map((v, i) => mix(v, b[i], 0.50)), m, r * 1.22, STEEL); };
  const hose = (pts, r, n = 9, mat = RUBBER) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), at = c.getPoints(n); for (let i = 0; i < n; i++) rod(at[i].toArray(), at[i + 1].toArray(), r, mat, { bevel: 0.002 }); };

  /* The skin. A facet is a plate on the given corners: pressed steel, so its face is a little crowned
     and light runs along it, with a turned edge. Inside the edge there may be a groove, and it may glow. */
  const skins = { pos: [], nor: [], out: [], info: [], uv: [], axis: [], pivot: [], idx: [], samples: [] };
  const skin = (pts, mat, { ref = [0, 0, 0], t = 0.06, groove = 0, glow = false, crown = 0.32, gap = 0.010, bevel = 0.022 } = {}) => {
    let P = pts.map((p) => V(...p)); const n = V(), c = V(), r = V(...ref);
    P.forEach((a, i) => { const b = P[(i + 1) % P.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); c.add(a); });
    c.divideScalar(P.length); n.normalize();
    if (n.dot(V().subVectors(c, r)) < 0) { P = P.reverse(); n.negate(); }
    for (const v of [...P, c, r]) v.applyQuaternion(base.q).add(base.p); n.applyQuaternion(base.q);
    const N = P.length, edge = P.map((a, i) => V().subVectors(P[(i + 1) % N], a).normalize()), into = edge.map((e) => V().crossVectors(n, e));
    const miter = P.map((_, i) => { const a = into[(i + N - 1) % N], b = into[i]; return V().addVectors(a, b).divideScalar(Math.max(0.34, 1 + a.dot(b))); });
    const convex = edge.every((e, i) => V().crossVectors(edge[(i + N - 1) % N], e).dot(n) > -1e-3), ux = edge[0], uy = V().crossVectors(n, ux), id = pieces.length - 1, sd = rnd() * 0.99 + (pieces[pieces.length - 1].hid ? 1 : 0), hinge = Math.floor(rnd() * N), pivot = P[hinge], axis = edge[hinge];
    const inner = Math.min(...P.map((a, i) => V().subVectors(c, a).dot(into[i])));
    const vert = (p, nn, m, d) => { skins.pos.push(p.x, p.y, p.z); skins.nor.push(nn.x, nn.y, nn.z); skins.out.push(n.x, n.y, n.z); skins.axis.push(axis.x, axis.y, axis.z); skins.pivot.push(pivot.x, pivot.y, pivot.z); skins.info.push(id, m, sd, 0); const q = V().subVectors(p, c); skins.uv.push(q.dot(ux), q.dot(uy), d); return skins.pos.length / 3 - 1; };
    const bulge = (p) => n.clone().addScaledVector(V().subVectors(p, c).projectOnPlane(n), crown);
    const ring = (d, h, m, nn) => P.map((a, i) => { const p = a.clone().addScaledVector(miter[i], d).addScaledVector(n, h); return vert(p, nn === "side" ? miter[i].clone().negate().normalize() : nn === "in" ? miter[i].clone().normalize() : bulge(p), m, d); });
    const join = (a, b) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; skins.idx.push(a[i], a[j], b[j], a[i], b[j], b[i]); } };
    join(ring(gap, -t, mat, "side"), ring(gap, 0, mat, "side"));
    const lip = ring(gap, 0, mat, "side"), b = gap + bevel; join(lip, ring(b, bevel * 0.8, mat, "face"));
    let last = b;
    if (groove > 0 && inner > groove + b + 0.09) {
      const g = b + groove, w = glow ? 0.020 : 0.014, m = glow ? EYE : DARK;
      join(ring(b, bevel * 0.8, mat, "face"), ring(g, bevel * 0.8, mat, "face")); join(ring(g, bevel * 0.8, mat, "in"), ring(g, -0.012, mat, "in")); join(ring(g, -0.006, m, "face"), ring(g + w, -0.006, m, "face")); join(ring(g + w, -0.012, mat, "side"), ring(g + w, bevel * 0.7, mat, "side")); join(ring(g + w, bevel * 0.7, mat, "side"), ring(g + w + 0.014, bevel * 1.3, mat, "face"));
      last = g + w + 0.014;
    }
    const h = last > b ? bevel * 1.3 : bevel * 0.8, top = ring(last, h, mat, "face");
    if (convex) { const p = c.clone().addScaledVector(n, h), k = vert(p, n.clone(), mat, inner); for (let i = 0; i < N; i++) skins.idx.push(top[i], top[(i + 1) % N], k); }
    else { const flat = P.map((a, i) => { const q = a.clone().addScaledVector(miter[i], last).sub(c); return new THREE.Vector2(q.dot(ux), q.dot(uy)); }); THREE.ShapeUtils.triangulateShape(flat, []).forEach(([i, j, k]) => skins.idx.push(top[i], top[j], top[k])); }
    // Points on it, for the grid that knows how closed in each place is.
    for (let i = 0; i < N; i++) { const a = P[i], q = P[(i + 1) % N], m = Math.ceil(Math.max(a.distanceTo(q), a.distanceTo(c)) / 0.10); for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) skins.samples.push(id, ...c.clone().addScaledVector(V().subVectors(a, c), u / m).addScaledVector(V().subVectors(q, c), v / m).addScaledVector(n, -0.03).toArray()); }
  };
  // A limb's armour: cross-sections one under the other, and a facet between each two corners.
  const loft = (rings, mat, o = {}) => { for (let i = 0; i + 1 < rings.length; i++) { const a = rings[i], b = rings[i + 1], N = a.p.length, ref = [0, (a.y + b.y) / 2, 0]; for (const r of [a, b]) for (const q of r.p) { ref[0] += q[0] / (2 * N); ref[2] += q[1] / (2 * N); } for (let j = 0; j < N; j++) { if (o.skip?.includes(`${i}${j}`)) continue; const k = (j + 1) % N, e = o[`${i}${j}`] ?? {}; skin([[a.p[j][0], a.y, a.p[j][1]], [a.p[k][0], a.y, a.p[k][1]], [b.p[k][0], b.y, b.p[k][1]], [b.p[j][0], b.y, b.p[j][1]]], e.mat ?? mat, { ref, ...o.all, ...e }); } } };
  const M = (s, pts) => pts.map(([x, y, z]) => [x * s, y, z]);

  /* Works: motors, valves, pipes, packed into a space. */
  const works = (x, y, z, w, h, d, n) => {
    for (let i = 0; i < n; i++) {
      const px = x + pick(-0.5, 0.5) * w, py = y + pick(-0.5, 0.5) * h, pz = z + pick(-0.5, 0.5) * d, r = rnd(), s = pick(0.05, 0.15) * Math.min(1, Math.max(w, h));
      if (r < 0.30) box(px, py, pz, s * pick(0.6, 1.6), s * pick(0.8, 2.4), s * pick(0.6, 1.4), rnd() < 0.35 ? STEEL : DARK);
      else if (r < 0.84) { const a = rnd() < 0.7 ? 1 : rnd() < 0.5 ? 0 : 2, k = s * pick(0.20, 0.45), len = s * pick(1.6, 4.4); tube(px, py, pz, k, len, a, rnd() < 0.5 ? STEEL : DARK); if (rnd() < 0.6) tube(px, py, pz, k * 1.35, len * 0.14, a, DARK); }
      else hose([[px, py, pz], [px + pick(-0.2, 0.2), py - s, pz + pick(0, 0.12)], [px + pick(-0.2, 0.2), py - 2.8 * s, pz]], pick(0.012, 0.024), 6);
    }
  };

  /* A piece: where it sits on a bone, where on the car ([at, turn, size]), and when it goes. */
  const INSIDE = { chest: [0, 1.15, 0.2], belly: [0, 1.0, -0.9], pelvis: [0, 1.0, -1.6], head: [0, 1.35, 0.3], leg: [0.7, 1.05, -2.5], hand: [0.5, 0.9, 1.4], arm: [0.7, 0.95, 1.2] };
  const piece = (name, at, q, car, when, fn, o = {}) => {
    const s = name.endsWith("L") ? 1 : name.endsWith("R") ? -1 : Math.sign(at[0]);
    let a = car;
    if (!a) { const k = INSIDE[name] ?? (/^(thigh|shin|foot)/.test(name) ? INSIDE.leg : /^(hand|f\d)/.test(name) ? INSIDE.hand : INSIDE.arm); a = [[k[0] * (s || 1) + pick(-0.15, 0.15), k[1] + pick(-0.1, 0.1), k[2] + pick(-0.4, 0.4)], euler(pick(-1.5, 1.5), pick(-1.5, 1.5), 0), 0.22]; }
    pieces.push({ bone: name, p: V(...at), q: q ?? Q(), size: o.size ?? 1, tp: V(...a[0]), tq: a[1] ?? Q(), ts: a[2] ?? 1, when, hid: !car, seed: rnd(), axis: V(pick(-1, 1), pick(-1, 1), pick(-1, 1)).normalize(), swing: pick(0.4, 1.0), ...o });
    base = { p: V(), q: Q() };
    fn();
  };
  const O = [0, 0, 0], FIXED = [O, Q(), 1];
  // A panel of the car that the figure wears: its corners as they lie on the car, and where its middle goes.
  const panel = (corners, name, at, q, when, mat, o = {}, more) => {
    const c = V(); corners.forEach((p) => c.add(V(...p))); c.divideScalar(corners.length);
    piece(name, at, q, [c.toArray(), Q(), 1], when, () => { skin(corners.map((p) => [p[0] - c.x, p[1] - c.y, p[2] - c.z]), mat, { ref: [-c.x * 0.6, 0.6 - c.y, -c.z * 0.1], ...o }); more?.(c); }, { size: o.size ?? 1 });
  };
  // What only the car has goes into the body and is not seen again.
  const gone = (when, c, fn, name = "pelvis") => piece(name, [0, 0.4, 0], euler(0.3, 0.2, 0), [c, Q(), 1], when, () => within(c.map((v) => -v), null, fn), { size: 0 });

  /* ---- Trunk ---------------------------------------------------------------- */
  piece("chest", O, null, null, 0.42, () => {
    box(0, 1.25, -0.05, 2.3, 1.5, 1.1, DARK, { taper: [1.15, 1, 0, 0] }); box(0, 0.35, -0.05, 1.35, 0.9, 0.9, DARK, { taper: [1.4, 1, 0, 0] }); works(0, 0.55, 0.62, 1.7, 1.0, 0.4, 60); works(0, 1.7, 0.5, 2.6, 0.7, 0.4, 40); works(0, 1.2, -0.7, 2.2, 1.6, 0.3, 50);
    for (const s of SIDES) { tube(s * 1.42, 1.55, -0.05, 0.40, 0.55, 0, STEEL); tube(s * 1.62, 1.55, -0.05, 0.30, 0.40, 0, DARK); hose([[s * 0.25, 2.0, 0.55], [s * 0.42, 1.6, 0.95], [s * 0.3, 0.9, 0.95], [s * 0.35, 0.1, 0.5]], 0.035, 11); hose([[s * 1.2, 2.05, 0.3], [s * 1.5, 1.7, 0.55], [s * 1.35, 1.1, 0.6]], 0.04, 8); }
  });
  for (const s of SIDES) {
    piece("chest", O, null, null, 0.52, () => {
      const g = { ref: [s * 0.7, 1.1, 0.2] };
      skin(M(s, [[0.13, 2.00, 0.86], [1.00, 2.16, 0.62], [1.74, 1.98, 0.40], [1.64, 1.36, 0.94], [0.60, 1.34, 1.42], [0.13, 1.58, 1.22]]), ARMOUR, { ...g, groove: 0.10 });
      skin(M(s, [[0.13, 1.46, 1.24], [0.58, 1.22, 1.42], [1.60, 1.24, 0.96], [1.28, 0.74, 0.86], [0.56, 0.58, 1.12], [0.13, 0.80, 1.20]]), PLATE, { ...g, groove: 0.07 });
      rod([s * 0.60, 1.28, 1.41], [s * 1.62, 1.30, 0.95], 0.034, LAMP); rod([s * 0.60, 1.28, 1.41], [s * 0.18, 1.52, 1.23], 0.026, LAMP);
      skin(M(s, [[0.12, 0.72, 1.16], [0.54, 0.52, 1.08], [0.46, 0.02, 0.80], [0.12, -0.16, 0.84]]), ARMOUR, g);
      skin(M(s, [[0.60, 0.50, 1.02], [1.24, 0.68, 0.80], [0.98, 0.04, 0.40], [0.54, 0.02, 0.74]]), PLATE, g);
    });
    piece("chest", O, null, null, 0.48, () => {
      const g = { ref: [s * 0.8, 1.3, 0] };
      skin(M(s, [[1.32, 0.70, 0.80], [1.68, 1.28, 0.88], [1.78, 1.10, 0.10], [1.34, 0.42, 0.10]]), ARMOUR, g); skin(M(s, [[1.34, 0.40, 0.04], [1.78, 1.08, 0.04], [1.60, 0.95, -0.62], [1.20, 0.36, -0.55]]), PLATE, g);
      skin(M(s, [[0.34, 2.08, 0.74], [1.02, 2.24, 0.54], [1.06, 2.46, 0.02], [0.46, 2.42, 0.14]]), PLATE, { ...g, ref: [s * 0.7, 1.9, 0] }); skin(M(s, [[0.40, 2.40, 0.08], [1.06, 2.48, -0.04], [1.54, 2.14, -0.58], [0.34, 2.26, -0.78]]), ARMOUR, { ...g, ref: [s * 0.7, 1.9, 0], groove: 0.08 });
      skin(M(s, [[0.05, 2.18, -0.82], [1.46, 2.04, -0.66], [1.18, 0.86, -0.86], [0.05, 0.56, -1.02]]), PLATE, { ...g, groove: 0.10 });
    });
  }
  piece("chest", O, null, null, 0.60, () => { // the keel, and the light in it
    skin([[0, 2.02, 0.94], [0.10, 1.96, 0.90], [0.10, 1.52, 1.27], [0, 1.44, 1.36], [-0.10, 1.52, 1.27], [-0.10, 1.96, 0.90]], PLATE, { ref: [0, 1.6, 0], crown: 1.2 });
    skin([[0, 1.34, 1.34], [0.11, 1.18, 1.30], [0, 0.72, 1.28], [-0.11, 1.18, 1.30]], EYE, { ref: [0, 1.1, 0], bevel: 0.01 });
  });

  // The head: a narrow helmet, a mask, and two blades swept back from the temples.
  piece("chest", [0, 1.95, 0.18], null, null, 0.80, () => { tube(0, 0.12, 0, 0.22, 0.75, 1, DARK); for (let i = 0; i < 5; i++) tube(0, -0.12 + i * 0.12, 0, 0.255, 0.05, 1, STEEL); for (const s of SIDES) { piston([s * 0.40, -0.12, 0.12], [s * 0.20, 0.46, 0.10], 0.040); piston([s * 0.36, -0.1, -0.2], [s * 0.20, 0.45, -0.18], 0.035); hose([[s * 0.16, 0.4, -0.22], [s * 0.36, 0.2, -0.30], [s * 0.42, -0.15, -0.22]], 0.026, 7); } });
  piece("head", O, null, null, 0.90, () => {
    box(0, 0.62, -0.04, 0.50, 0.78, 0.66, DARK, { taper: [0.95, 0.9, 0, 0] }); works(0, 0.45, 0.02, 0.56, 0.5, 0.6, 26);
    const f = (pts, m, o = {}) => { for (const s of SIDES) skin(M(s, pts), m, { ref: [0, 0.62, -0.05], t: 0.05, bevel: 0.012, gap: 0.006, crown: 0.55, ...o }); };
    f([[0, 0.90, 0.53], [0.31, 0.98, 0.34], [0.25, 1.14, 0.18], [0, 1.18, 0.34]], ARMOUR); f([[0, 1.19, 0.32], [0.25, 1.15, 0.16], [0.22, 1.24, -0.12], [0, 1.31, -0.08]], ARMOUR); f([[0, 1.31, -0.10], [0.22, 1.24, -0.14], [0.27, 1.08, -0.48], [0, 1.14, -0.54]], ARMOUR);
    f([[0.32, 0.97, 0.32], [0.41, 0.84, 0.06], [0.39, 0.88, -0.40], [0.28, 1.08, -0.47], [0.23, 1.23, -0.12], [0.26, 1.13, 0.17]], ARMOUR); f([[0, 1.10, -0.55], [0.28, 1.05, -0.49], [0.34, 0.50, -0.38], [0, 0.40, -0.44]], PLATE);
    f([[0, 0.89, 0.55], [0.32, 0.97, 0.35], [0.38, 0.90, 0.20], [0.30, 0.86, 0.38], [0, 0.78, 0.56]], PLATE, { t: 0.10 }); // the brow
    f([[0.03, 0.775, 0.505], [0.29, 0.860, 0.365], [0.35, 0.850, 0.250], [0.27, 0.780, 0.375], [0.03, 0.705, 0.500]], EYE, { bevel: 0.004, t: 0.02 });
    f([[0, 0.70, 0.545], [0.13, 0.695, 0.475], [0.17, 0.44, 0.455], [0.08, 0.16, 0.42], [0, 0.12, 0.47]], STEEL, { crown: 0.9 }); f([[0.15, 0.70, 0.465], [0.33, 0.77, 0.27], [0.30, 0.48, 0.33], [0.19, 0.44, 0.445]], PLATE);
    f([[0.36, 0.80, 0.22], [0.42, 0.80, -0.16], [0.36, 0.34, -0.08], [0.20, 0.06, 0.34], [0.22, 0.36, 0.43], [0.32, 0.46, 0.34]], ARMOUR, { t: 0.08 }); f([[0, 0.11, 0.47], [0.09, 0.14, 0.42], [0.18, 0.04, 0.33], [0, -0.06, 0.38]], ARMOUR);
    for (const s of SIDES) { tube(s * 0.43, 0.74, -0.02, 0.13, 0.09, 0, STEEL); tube(s * 0.47, 0.74, -0.02, 0.08, 0.06, 0, DARK); for (let i = 0; i < 3; i++) box(s * 0.10, 0.50 - i * 0.07, 0.485 - i * 0.008, 0.10, 0.018, 0.02, DARK, { rot: [0, s * 0.4, -s * 0.3], bevel: 0.003 }); }
    for (const s of SIDES) { const k = { ref: [0, 0.8, 0], t: 0.035, bevel: 0.010, gap: 0.0, crown: 0.4 }; skin(M(s, [[0.45, 0.64, 0.20], [0.50, 0.98, 0.10], [0.72, 1.86, -0.72], [0.55, 1.02, -0.26], [0.46, 0.60, -0.10]]), ARMOUR, k); skin(M(s, [[0.47, 0.58, 0.06], [0.52, 0.72, -0.10], [0.66, 1.05, -0.90], [0.50, 0.58, -0.30]]), PLATE, k); }
    f([[0, 0.96, 0.555], [0.045, 1.02, 0.47], [0.030, 1.62, -0.22], [0, 1.74, -0.36]], PLATE, { crown: 0.2, bevel: 0.006 });
  });

  // Waist and hips.
  piece("belly", O, null, null, 0.34, () => {
    tube(0, 0.22, -0.02, 0.32, 1.1, 1, DARK); for (let i = 0; i < 6; i++) tube(0, -0.20 + i * 0.17, -0.02, 0.37, 0.07, 1, STEEL); works(0, 0.2, 0.2, 0.9, 0.8, 0.3, 26);
    for (const s of SIDES) { piston([s * 0.46, -0.52, 0.08], [s * 0.66, 0.78, 0.16], 0.065); piston([s * 0.40, -0.5, -0.32], [s * 0.58, 0.8, -0.36], 0.055); hose([[s * 0.3, -0.45, 0.34], [s * 0.62, 0.1, 0.44], [s * 0.45, 0.65, 0.5]], 0.032, 9); for (let i = 0; i < 3; i++) { const y = 0.60 - i * 0.32, k = 1 - i * 0.10; skin(M(s, [[0.02, y - 0.06, 0.64 - i * 0.03], [0.44 * k, y + 0.08, 0.50 - i * 0.02], [0.40 * k, y - 0.14, 0.46 - i * 0.02], [0.02, y - 0.30, 0.60 - i * 0.03]]), i === 1 ? ARMOUR : PLATE, { ref: [0, y, 0], bevel: 0.016 }); } }
  });
  piece("pelvis", O, null, null, 0.24, () => {
    box(0, 0, -0.04, 1.25, 0.60, 0.72, DARK); works(0, 0, 0.1, 1.5, 0.6, 0.9, 40);
    for (const s of SIDES) {
      tube(s * 0.80, -0.12, 0, 0.38, 0.40, 0, STEEL); tube(s * 1.00, -0.12, 0, 0.26, 0.16, 0, DARK); const g = { ref: [0, 0, 0] };
      skin(M(s, [[0.0, 0.34, 0.60], [0.50, 0.46, 0.46], [0.34, -0.20, 0.50], [0, -0.82, 0.52]]), ARMOUR, { ...g, groove: 0.06 }); skin(M(s, [[0.02, 0.42, -0.52], [0.60, 0.44, -0.46], [0.40, -0.35, -0.52], [0.02, -0.62, -0.50]]), PLATE, g);
      skin(M(s, [[0.56, 0.46, 0.44], [1.08, 0.38, 0.26], [1.18, -0.48, 0.34], [0.84, -0.98, 0.52], [0.42, -0.24, 0.54]]), PLATE, { ...g, groove: 0.07 }); skin(M(s, [[1.12, 0.40, 0.22], [1.14, 0.38, -0.44], [1.36, -0.72, -0.34], [1.46, -1.10, 0.10], [1.22, -0.46, 0.30]]), ARMOUR, { ...g, groove: 0.08 });
    }
  });

  /* ---- Limbs ---------------------------------------------------------------- */
  // The car is the figure lying on its face, arms ahead and legs behind: its nose is up for the trunk and legs, down for the arms.
  const frame = (x, y, z) => Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z))), LYING = euler(-Math.PI / 2, 0, 0), AHEAD = (s) => frame([0, 0, -s], [s, 0, 0], [0, -1, 0]);
  const DOOR = (s) => M(s, [[1.86, 0.52, 1.10], [1.88, 0.98, 1.74], [1.84, 1.32, 1.62], [1.68, 1.44, -0.10], [1.64, 1.40, -1.30], [1.76, 0.62, -0.95]]), HAUNCH = (s) => M(s, [[1.34, 1.62, -1.36], [1.96, 1.42, -1.95], [2.02, 1.46, -2.90], [1.92, 1.52, -4.06], [1.42, 1.68, -4.12], [1.18, 1.74, -2.30]]), HOOD = (s) => M(s, [[0.01, 0.80, 4.48], [0.74, 0.86, 4.30], [1.04, 1.28, 2.62], [0.96, 1.33, 1.80], [0.01, 1.36, 1.98]]);
  for (const s of SIDES) {
    const L = s > 0 ? "L" : "R";
    // Doors into wings, haunches onto the calves, the bonnet onto the forearms.
    panel(DOOR(s), "chest", [s * 1.72, 3.20, -1.35], euler(0, 0, -s * 0.62).multiply(euler(-0.22, 0, 0)).multiply(euler(0, -s * 1.30, 0)).multiply(LYING), 0.40, ARMOUR, { groove: 0.10, crown: 0.16 });
    panel(HAUNCH(s), "shin" + L, [s * 0.42, -1.18, -0.62], euler(0.06, -s * 0.35, 0).multiply(LYING), 0.02, ARMOUR, { groove: 0.10, size: 0.86, crown: 0.22 });
    panel(HOOD(s), "fore" + L, [s * 0.60, -0.92, 0.04], euler(0, 0, s * 0.05).multiply(AHEAD(s)), 0.58, ARMOUR, { groove: 0.09, size: 0.84, crown: 0.22 });
    // Two slimmer blades fan out under each door.
    for (const [i, a] of [[0, 1.02], [1, 1.40]]) piece("chest", [s * 1.05, 1.70 - i * 0.45, -1.22 - i * 0.10], euler(-0.20, s * 0.30, -s * a), null, 0.46 + i * 0.04, () => { const g = { ref: [0, 0, -0.6], t: 0.06, crown: 0.14 }, k = 1 - i * 0.16; skin(M(s, [[-0.18, 0.0, 0], [0.24, 0.05, 0.02], [0.40, 1.9 * k, 0.02], [0.10, 3.3 * k, -0.10], [-0.10, 1.6 * k, 0]]), i ? ARMOUR : PLATE, { ...g, groove: 0.07 }); piston([0, -0.2, -0.10], [s * 0.12, 1.6 * k, -0.08], 0.05); });

    piece("pad" + L, O, null, null, 0.66, () => {
      box(s * 0.12, 0.15, -0.05, 0.85, 0.85, 0.85, DARK); works(s * 0.2, 0.1, 0, 1.1, 1.0, 1.1, 36); const g = { ref: [s * 0.25, 0.1, -0.05] };
      skin(M(s, [[-0.52, 0.66, 0.50], [0.50, 1.02, 0.46], [1.62, 1.62, -0.42], [0.86, 1.04, -0.80], [-0.46, 0.74, -0.66]]), ARMOUR, { ...g, groove: 0.10 });
      skin(M(s, [[-0.54, 0.58, 0.58], [0.50, 0.94, 0.54], [0.98, 0.34, 0.50], [0.52, -0.42, 0.62], [-0.38, -0.12, 0.76]]), ARMOUR, { ...g, groove: 0.08 });
      skin(M(s, [[0.58, 1.00, 0.46], [1.62, 1.54, -0.42], [1.14, 0.22, -0.34], [0.86, -0.70, 0.00], [1.06, 0.30, 0.42]]), PLATE, { ...g, groove: 0.09 });
      skin(M(s, [[-0.46, 0.66, -0.72], [0.86, 0.98, -0.84], [1.10, 0.10, -0.42], [0.56, -0.45, -0.60], [-0.36, -0.15, -0.76]]), ARMOUR, g); skin(M(s, [[0.56, -0.48, 0.58], [1.02, 0.26, 0.44], [0.84, -0.80, 0.02], [0.62, -1.24, 0.16]]), ARMOUR, g);
      rod([-s * 0.34, -0.02, 0.80], [s * 0.50, -0.28, 0.67], 0.028, LAMP);
    });
    piece("arm" + L, O, null, null, 0.56, () => {
      box(0, -0.95, 0, 0.36, 1.5, 0.40, DARK); works(0, -0.95, 0, 0.62, 1.5, 0.66, 44); tube(0, 0, 0, 0.36, 0.62, 0, STEEL); piston([s * 0.02, -0.25, 0.30], [0, -1.75, 0.27], 0.075); piston([-s * 0.16, -0.25, -0.28], [0, -1.75, -0.28], 0.060);
      const b = [[0.42, 0.14], [0.42, -0.24], [0.10, -0.42], [-0.26, -0.26], [-0.24, 0.24], [0.12, 0.42]].map(([x, z]) => [x * s, z]), k = (f) => b.map(([x, z]) => [x * f, z * f]);
      loft([{ y: -0.62, p: k(0.92) }, { y: -1.10, p: k(1.10) }, { y: -1.72, p: k(0.80) }], ARMOUR, { skip: ["03", "13"], "00": { mat: PLATE }, "14": { mat: PLATE }, "15": { mat: PLATE }, all: { bevel: 0.016 } });
    });
    piece("fore" + L, O, null, null, 0.64, () => {
      tube(0, 0, 0, 0.32, 0.74, 0, STEEL); tube(0, 0, 0, 0.37, 0.24, 0, DARK); tube(0, 0, 0, 0.18, 0.84, 0, DARK); box(0, -1.05, 0, 0.44, 1.65, 0.48, DARK); works(0, -1.0, 0, 0.72, 1.7, 0.80, 50); tube(0, -1.98, 0, 0.23, 0.36, 1, STEEL); tube(0, -1.92, 0, 0.28, 0.10, 1, DARK); piston([0, -0.2, -0.34], [0, -1.8, -0.22], 0.065);
      const sec = (y, w, d, r) => ({ y, p: [[w, 0.10], [w * 0.92, -d * 0.55], [0.0, -d], [-w * 0.80, -d * 0.45], [-w * 0.76, d * 0.50], [0.0, d * r]].map(([x, z]) => [x * s, z]) });
      loft([sec(-0.10, 0.38, 0.42, 1.05), sec(-0.74, 0.70, 0.70, 1.10), sec(-1.90, 0.40, 0.40, 1.05)], ARMOUR, { skip: ["00", "10"], "03": { mat: PLATE }, "13": { mat: PLATE, groove: 0.06 }, "02": { mat: PLATE }, "14": { groove: 0.06 }, "15": { groove: 0.07 }, "12": { mat: PLATE } });
      skin(M(s, [[0.30, 0.95, -0.72], [0.44, 0.10, -0.52], [0.40, -1.55, -0.24], [0.26, -1.0, -0.42], [0.16, 0.0, -0.62]]), PLATE, { ref: [-s, -0.4, 0], t: 0.05, crown: 0.2 }); // the blade behind the elbow
    });

    // A hand: palm toward +z, fingers down.
    piece("hand" + L, O, null, null, 0.78, () => {
      tube(0, -0.02, 0, 0.16, 0.24, 1, DARK); box(0, -0.42, 0, 0.64, 0.62, 0.18, DARK, { taper: [0.80, 1, 0, 0] }); works(0, -0.40, 0.06, 0.62, 0.55, 0.14, 26);
      const g = { ref: [0, -0.4, 0], bevel: 0.014, crown: 0.6 }; skin([[-0.26, -0.10, -0.12], [0.26, -0.10, -0.12], [0.36, -0.66, -0.13], [0.0, -0.80, -0.17], [-0.36, -0.66, -0.13]], ARMOUR, { ...g, groove: 0.07 });
      skin(M(s, [[0.06, -0.12, 0.13], [0.30, -0.16, 0.12], [0.33, -0.44, 0.14], [0.08, -0.50, 0.15]]), PLATE, g); skin(M(s, [[-0.30, -0.16, 0.12], [-0.02, -0.12, 0.13], [0.02, -0.46, 0.15], [-0.32, -0.42, 0.13]]), PLATE, g); skin([[-0.32, -0.54, 0.13], [0.32, -0.54, 0.13], [0.35, -0.70, 0.11], [-0.35, -0.70, 0.11]], RUBBER, g);
      tube(0, -0.77, 0, 0.080, 0.74, 0, STEEL); for (let i = 0; i < 4; i++) { rod([-0.22 + i * 0.15, -0.10, 0.10], [-0.27 + i * 0.18, -0.74, 0.09], 0.016, STEEL); tube(-0.27 + i * 0.18, -0.77, 0, 0.095, 0.10, 0, DARK); }
    });
    const LEN = [0.42, 0.33, 0.29];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const w = (i === 4 ? 0.175 : i === 0 || i === 3 ? 0.140 : 0.152) * (1 - 0.09 * j), len = LEN[j] * (i === 4 ? 0.92 : i === (s > 0 ? 0 : 3) ? 0.86 : i === (s > 0 ? 2 : 1) ? 1.06 : 1), h = w / 2, e = j === 2 ? 1.18 : 0.94;
      piece(`f${i}${j}${L}`, O, null, null, 0.80 + 0.03 * j, () => {
        tube(0, 0, 0, h * 0.95, w * 1.05, 0, STEEL); tube(0, 0, 0, h * 0.55, w * 1.20, 0, DARK); box(0, -len * 0.5, 0, w * 0.55, len * 0.86, w * 0.60, DARK); for (const k of SIDES) rod([k * h * 0.72, -len * 0.10, h * 0.15], [k * h * 0.62, -len * 0.92, h * 0.15], w * 0.085, STEEL);
        const g = { ref: [0, -len / 2, 0], bevel: 0.007, gap: 0.004, t: 0.03, crown: 1.6 }, m = j === 1 ? PLATE : ARMOUR, tip = j === 2 ? 0.42 : 0.86; // three faces on the back, a pad inside
        skin([[-h * 0.55, -len * 0.16, -h * 1.10], [h * 0.55, -len * 0.16, -h * 1.10], [h * 0.55 * tip, -len * e, -h * (j === 2 ? 0.25 : 0.95)], [-h * 0.55 * tip, -len * e, -h * (j === 2 ? 0.25 : 0.95)]], m, g);
        for (const k of SIDES) skin([[k * h * 0.60, -len * 0.18, -h * 1.05], [k * h * 1.06, -len * 0.22, -h * 0.15], [k * h * 0.95 * (j === 2 ? 0.5 : 1), -len * 0.88, -h * 0.05], [k * h * 0.60 * tip, -len * (e - 0.02), -h * (j === 2 ? 0.22 : 0.9)]], m, g);
        skin([[-h * 0.7, -len * 0.24, h * 0.72], [h * 0.7, -len * 0.24, h * 0.72], [h * 0.55, -len * 0.84, h * 0.66], [-h * 0.55, -len * 0.84, h * 0.66]], RUBBER, g);
      });
    }

    piece("thigh" + L, O, null, null, 0.12, () => {
      box(0, -1.2, 0, 0.44, 2.0, 0.50, DARK); works(0, -1.2, 0, 0.78, 2.0, 0.86, 60); piston([s * 0.05, -0.30, -0.38], [0, -2.25, -0.32], 0.085); piston([-s * 0.30, -0.35, 0.05], [-s * 0.24, -2.2, 0.05], 0.065); hose([[s * 0.2, -0.3, 0.36], [s * 0.42, -1.0, 0.44], [s * 0.26, -2.1, 0.38]], 0.036, 10);
      const sec = (y, w, d, r) => ({ y, p: [[w, d * 0.35], [w, -d * 0.55], [w * 0.25, -d], [-w * 0.72, -d * 0.60], [-w * 0.72, d * 0.45], [0.04, d * r]].map(([x, z]) => [x * s, z]) });
      loft([sec(-0.42, 0.50, 0.46, 1.16), sec(-1.20, 0.56, 0.54, 1.16), sec(-2.12, 0.36, 0.38, 1.12)], ARMOUR, { skip: ["02", "12", "03"], "13": { mat: PLATE }, "01": { mat: PLATE }, "11": { mat: PLATE }, "00": { mat: PLATE }, "10": { mat: PLATE, groove: 0.07 }, "05": { mat: PLATE }, "04": { mat: PLATE }, "14": { mat: PLATE }, "15": { groove: 0.08 } });
    });
    piece("shin" + L, O, null, null, 0.06, () => {
      tube(0, 0, 0, 0.36, 0.80, 0, STEEL); tube(0, 0, 0, 0.42, 0.28, 0, DARK); tube(0, 0, 0, 0.20, 0.94, 0, DARK); box(0, -1.35, -0.05, 0.46, 2.3, 0.52, DARK); works(0, -1.3, -0.05, 0.84, 2.3, 0.90, 70); for (const k of SIDES) piston([k * 0.22, -0.30, -0.42], [k * 0.20, -2.55, -0.30], 0.075);
      const sec = (y, w, d, r) => ({ y, p: [[w, d * 0.30], [w * 1.05, -d * 0.60], [w * 0.40, -d], [-w * 0.40, -d], [-w * 0.92, -d * 0.55], [-w * 0.86, d * 0.35], [0.0, d * r]].map(([x, z]) => [x * s, z]) });
      loft([sec(-0.30, 0.42, 0.52, 1.24), sec(-1.02, 0.66, 0.74, 1.10), sec(-2.05, 0.50, 0.58, 1.18), sec(-2.78, 0.72, 0.74, 1.14)], ARMOUR, { skip: ["02", "03", "13"], "01": { mat: PLATE }, "11": { mat: PLATE }, "12": { mat: PLATE }, "04": { mat: PLATE }, "14": { mat: PLATE }, "16": { groove: 0.08 }, "15": { groove: 0.08 }, "10": { mat: PLATE }, "20": { mat: PLATE }, "21": { mat: PLATE }, "22": { mat: PLATE }, "23": { mat: PLATE }, "24": { mat: PLATE } });
    });
    piece("shin" + L, O, null, null, 0.26, () => { for (const k of SIDES) { const g = { ref: [0, 0, 0], t: 0.09, crown: 0.4 }; skin([[0, 0.74, 0.40], [k * 0.30, 0.30, 0.44], [k * 0.30, -0.22, 0.48], [0, -0.62, 0.66], [0, 0.10, 0.60]], ARMOUR, g); } works(0, 0, 0.36, 0.5, 0.6, 0.1, 8); });
    piece("foot" + L, O, null, null, 0.00, () => {
      tube(0, 0, 0, 0.28, 0.70, 0, STEEL); box(0, -0.30, 0.10, 0.62, 0.34, 1.2, DARK); works(0, -0.12, 0.3, 0.7, 0.35, 0.9, 26); box(0, -0.58, 0.25, 0.74, 0.08, 1.9, RUBBER, { taper: [1, 1, 0, 0] }); const g = { ref: [0, -0.35, 0.2] };
      for (const k of SIDES) { skin([[0, 0.10, 0.36], [k * 0.34, 0.00, 0.30], [k * 0.44, -0.40, 1.02], [k * 0.24, -0.50, 1.62], [0, -0.40, 1.74]], PLATE, { ...g, groove: 0.06 }); skin([[k * 0.38, -0.02, 0.26], [k * 0.46, -0.10, -0.42], [k * 0.52, -0.58, -0.48], [k * 0.50, -0.58, 1.02], [k * 0.46, -0.42, 1.00]], PLATE, g); skin([[0, 0.02, -0.40], [k * 0.34, -0.06, -0.44], [k * 0.26, -0.56, -1.05], [0, -0.56, -1.20]], ARMOUR, g); piston([k * 0.22, 0.25, 0.2], [k * 0.24, -0.10, 0.62], 0.04); }
    }, { size: 1.18 });

    /* ---- The rest of the car --------------------------------------------------- */
    const wheel = (name, at, q, z, when, size) => piece(name, at, q, [[s * 1.60, 0.76, z], Q(), 1], when, () => {
      tube(0, 0, 0, 0.76, 0.62, 0, RUBBER, { bevel: 0.07 }); tube(s * 0.02, 0, 0, 0.585, 0.63, 0, STEEL, { bevel: 0.02 }); tube(s * 0.07, 0, 0, 0.555, 0.56, 0, DARK, { bevel: 0.01 }); tube(s * 0.10, 0, 0, 0.40, 0.44, 0, STEEL); tube(s * 0.20, 0, 0, 0.10, 0.32, 0, PLATE); tube(s * 0.21, 0, 0, 0.05, 0.36, 0, EYE); box(s * 0.12, 0.05, 0.36, 0.20, 0.34, 0.16, ARMOUR);
      for (let i = 0; i < 10; i++) { const a = Math.floor(i / 2) * (Math.PI * 2 / 5) + (i % 2 ? 0.13 : -0.13); box(s * 0.30, Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.05, 0.50, 0.055, PLATE, { rot: [a, 0, 0], taper: [1, 0.7, -s * 0.05, 0] }); }
      for (let i = 0; i < 3; i++) for (const k of SIDES) tube(k * (0.07 + i * 0.09), 0, 0, 0.768, 0.05, 0, RUBBER, { bevel: 0.006 });
    }, { wheel: true, front: z > 0, size });
    wheel("chest", [s * 0.62, 1.02, -1.20], euler(0, s * (Math.PI / 2 - 0.25), 0), 2.72, 0.44, 0.62); wheel("shin" + L, [0, -0.92, -0.72], euler(0, 0, 0), -2.85, 0.14, 0.72);
    const G = (pts, m, o) => skin(M(s, pts), m, { ref: [s * 0.8, 0.6, pts[0][2] * 0.6], ...o });
    gone(0.10, [s * 1.5, 1.2, 2.9], () => { G([[0.78, 0.86, 4.28], [1.28, 0.88, 4.13], [1.30, 1.36, 2.72], [1.06, 1.27, 2.62]], PLATE); G([[1.32, 0.90, 4.09], [1.80, 1.00, 3.52], [1.88, 1.36, 2.72], [1.34, 1.39, 2.70]], ARMOUR, { groove: 0.07 }); G([[1.08, 1.30, 2.58], [1.88, 1.40, 2.66], [1.86, 1.38, 1.72], [1.00, 1.34, 1.78]], ARMOUR); G([[1.84, 0.96, 3.50], [1.90, 1.36, 2.72], [1.88, 1.36, 1.74], [1.90, 0.96, 1.78], [1.92, 1.40 - 0.18, 2.24], [1.93, 1.27, 2.72], [1.92, 1.20, 3.16]], ARMOUR, { t: 0.10 }); }, "chest");
    gone(0.08, [s * 0.9, 0.6, 4.2], () => { G([[0.0, 0.62, 4.62], [1.30, 0.66, 4.28], [1.28, 0.84, 4.18], [0.0, 0.77, 4.51]], ARMOUR); G([[0.0, 0.32, 4.74], [1.34, 0.32, 4.42], [1.92, 0.34, 3.58], [1.86, 0.44, 3.54], [1.30, 0.44, 4.30], [0.0, 0.44, 4.62]], PLATE); G([[1.34, 0.48, 4.22], [1.88, 0.52, 3.52], [1.84, 0.94, 3.48], [1.32, 0.82, 4.12]], ARMOUR); box(s * 0.66, 0.54, 4.34, 1.30, 0.20, 0.10, DARK, { rot: [0, s * 0.25, 0] }); rod([s * 0.30, 0.70, 4.575], [s * 1.30, 0.745, 4.265], 0.026, LAMP); rod([s * 1.32, 0.745, 4.245], [s * 1.86, 0.86, 3.54], 0.022, LAMP); rod([s * 1.34, 0.72, 4.23], [s * 1.34, 0.50, 4.24], 0.018, LAMP); }, "chest");
    gone(0.14, [s * 1.7, 0.7, -0.4], () => { G([[1.92, 0.32, 1.80], [1.90, 0.48, 1.70], [1.80, 0.58, -1.25], [1.94, 0.32, -1.70]], PLATE); G([[1.60, 1.38, -1.36], [1.72, 0.62, -1.28], [1.82, 0.56, -1.80], [1.94, 1.30, -1.78]], DARK); for (let i = 0; i < 5; i++) box(s * (1.70 + i * 0.03), 1.22 - i * 0.12, -1.52, 0.10, 0.03, 0.40, PLATE, { rot: [0, s * 0.45, 0] }); });
    gone(0.06, [s * 1.3, 1.0, -3.6], () => { G([[1.95, 1.28, -1.80], [2.02, 1.42, -2.85], [1.93, 1.48, -4.08], [1.90, 0.98, -4.14], [1.98, 1.18, -3.40], [2.01, 1.28, -2.85], [1.99, 1.18, -2.28], [1.94, 0.86, -1.92]], ARMOUR, { t: 0.10 }); G([[0.0, 1.62, -4.18], [1.90, 1.48, -4.13], [1.88, 1.04, -4.18], [0.0, 1.08, -4.32]], DARK); G([[0.0, 1.00, -4.34], [1.86, 0.96, -4.20], [1.55, 0.34, -4.24], [0.0, 0.34, -4.36]], PLATE); rod([0, 1.38, -4.28], [s * 1.86, 1.30, -4.18], 0.024, TAIL); for (let i = 0; i < 4; i++) box(s * (0.25 + i * 0.38), 0.55, -4.40, 0.03, 0.36, 0.34, DARK); tube(s * 0.42, 0.88, -4.36, 0.10, 0.14, 2, STEEL); });
    gone(0.38, [s * 0.6, 1.8, 0.5], () => { G([[0.01, 1.36, 1.92], [0.92, 1.35, 1.70], [0.74, 2.05, -0.10], [0.01, 2.12, -0.02]], GLASS, { crown: 0.3 }); G([[1.02, 1.37, 1.60], [1.62, 1.46, -0.08], [1.50, 1.52, -1.24], [0.80, 2.00, -1.02], [0.81, 2.05, -0.16]], GLASS, { crown: 0.25 }); G([[0.01, 2.15, -0.06], [0.75, 2.09, -0.14], [0.74, 2.04, -1.14], [0.01, 2.10, -1.20]], PLATE); }, "chest");
    gone(0.18, [s * 0.8, 1.7, -2.9], () => { G([[0.0, 2.05, -1.26], [0.72, 1.99, -1.20], [1.14, 1.72, -2.28], [1.38, 1.66, -4.08], [0.0, 1.66, -4.14]], DARK); for (let i = 0; i < 7; i++) G([[0.02, 2.04 - i * 0.055, -1.42 - i * 0.36], [0.70 + i * 0.075, 1.96 - i * 0.045, -1.38 - i * 0.36], [0.74 + i * 0.075, 1.99 - i * 0.045, -1.60 - i * 0.36], [0.02, 2.08 - i * 0.055, -1.64 - i * 0.36]], PLATE, { t: 0.03, bevel: 0.010 }); G([[0.0, 1.98, -3.72], [1.90, 1.90, -3.66], [2.02, 1.88, -4.36], [0.0, 1.98, -4.56]], ARMOUR, { t: 0.04, ref: [s * 0.8, 1.5, -4] }); G([[1.92, 1.52, -3.8], [2.03, 1.90, -3.62], [2.05, 1.90, -4.40], [1.96, 1.52, -4.10]], PLATE, { t: 0.04 }); });
    gone(0.36, [s * 1.9, 1.45, 1.3], () => { rod([s * 1.55, 1.42, 1.35], [s * 1.98, 1.52, 1.30], 0.025, PLATE); G([[1.92, 1.42, 1.36], [2.26, 1.46, 1.24], [2.26, 1.64, 1.20], [1.92, 1.60, 1.30]], ARMOUR, { t: 0.14, ref: [s * 2.05, 1.5, 1.0] }); }, "chest");
  }
  gone(0.20, [0, 0.9, -0.4], () => { box(0, 0.62, -0.1, 2.7, 0.52, 7.9, DARK); box(0, 1.18, -2.8, 2.4, 0.70, 2.3, DARK); box(0, 1.10, 2.2, 1.9, 0.36, 3.4, DARK, { taper: [0.9, 0.6, 0, 0] }); box(0, 1.35, 0.2, 2.6, 0.9, 2.6, DARK, { taper: [0.55, 0.5, 0, -0.3] }); });
  const BODY = pieces.length;

  /* ---- The hall ---------------------------------------------------------- */
  const LEN = 72, BAY = 8, wall = (name, fn) => piece(name, O, null, FIXED, 0, fn);
  for (const s of SIDES) wall(s > 0 ? "wallL" : "wallR", () => {
    for (let b = 0; b < LEN / BAY; b++) {
      const z = -b * BAY - 4; box(s * 0.30, 12, z, 0.7, 24, 1.10, HALL); for (const k of SIDES) box(-s * 0.10, 12, z + k * 0.36, 0.22, 24, 0.20, HALL); box(-s * 0.04, 12.2, z, 0.10, 24, 0.22, STRIP);
      for (let y = 0; y < 4; y++) for (let i = 0; i < 2; i++) box(s * (0.34 + 0.10 * ((i + y) % 2)), y * 4.2 + 2.1, z - 4 - 1.71 + i * 3.42, 0.6, 4.15, 3.36, HALL, { bevel: 0.05 }); if (b === 0) for (let y = 0; y < 4; y++) box(s * 0.36, y * 4.2 + 2.1, -1.74, 0.6, 4.15, 3.30, HALL, { bevel: 0.05 });
      box(-s * 0.06, 0.12, z - 4, 0.30, 0.24, 6.8, HALL); box(-s * 0.02, 3.45, z - 4, 0.10, 0.05, 6.8, STRIP);
    }
  });
  wall("roof", () => { box(0, 0.62, -1.74, 44, 0.6, 3.3, HALL); for (let b = 0; b < LEN / BAY; b++) { const z = -b * BAY - 4; box(0, 0.30, z, 44, 0.7, 1.10, HALL); for (const k of SIDES) box(0, -0.10, z + k * 0.36, 44, 0.22, 0.20, HALL); box(0, -0.04, z, 44, 0.10, 0.22, STRIP); for (let i = 0; i < 9; i++) box((i - 4) * 4.4, 0.62 + 0.12 * (i % 2), z - 4, 4.34, 0.6, 6.8, HALL, { bevel: 0.05 }); } });
  await nextFrame();

  /* ---- Bones --------------------------------------------------------------- */
  const bones = {}, bone = (n) => (bones[n] ??= { p: V(), q: Q() });
  pieces.forEach((c) => { c.b = bone(c.bone); });
  const upright = (y, z, out) => { ay.copy(y).normalize(); ax.crossVectors(ay, z).normalize(); az.crossVectors(ax, ay); return out.setFromRotationMatrix(basis.makeBasis(ax, ay, az)); };
  const turnX = (a) => Q().setFromAxisAngle(V(1, 0, 0), a), turnY = (a) => Q().setFromAxisAngle(V(0, 1, 0), a), turnZ = (a) => Q().setFromAxisAngle(V(0, 0, 1), a);
  const off = (b, x, y, z) => V(x, y, z).applyQuaternion(b.q).add(b.p);
  // Two bones from a to t, bent toward the pole. bend: whether the front of the limb faces the pole or away from it.
  const limb = (a, t, l1, l2, pole, bend, upper, lower) => {
    const d = V().subVectors(t, a), len = Math.min(d.length(), l1 + l2 - 0.02); d.normalize();
    const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), c = clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1);
    const mid = a.clone().addScaledVector(d, l1 * c).addScaledVector(side, l1 * Math.sqrt(1 - c * c)), end = a.clone().addScaledVector(d, len); side.multiplyScalar(bend);
    upper.p.copy(a); upright(V().subVectors(a, mid), side, upper.q); lower.p.copy(mid); upright(V().subVectors(mid, end), side, lower.q);
    return end;
  };
  const FINGER = [0.42, 0.33, 0.29];
  const poseFigure = (f) => {
    const root = turnY(f.yaw), P = bone("pelvis"), W = bone("belly"), C = bone("chest"), H = bone("head");
    P.p.set(f.x, f.hip, f.z); P.q.copy(root).multiply(turnX(f.lean * 0.30)).multiply(turnZ(f.sway));
    W.p.copy(off(P, 0, 0.62, 0)); W.q.copy(root).multiply(turnY(f.twist * 0.4)).multiply(turnX(f.lean * 0.62));
    C.p.copy(off(W, 0, 0.72, 0)); C.q.copy(root).multiply(turnY(f.twist)).multiply(turnX(f.lean)).multiply(turnZ(-f.sway * 0.6 + (f.roll ?? 0)));
    H.p.copy(off(C, 0, 2.40, 0.24 + 0.30 * Math.max(0, f.lean))); H.q.copy(C.q).slerp(aim(V().subVectors(f.look, H.p)), f.watch);
    for (const s of SIDES) {
      const K = s > 0 ? "L" : "R", ft = f.feet[K], hd = f.hands[K], F = bone("foot" + K), hand = bone("hand" + K);
      F.p.set(ft.x, ft.y + 0.62, ft.z); F.q.copy(root).multiply(turnY(s * 0.16)).multiply(turnX(ft.pitch));
      limb(off(P, s * 0.82, -0.12, 0), F.p, 2.45, 2.78, V(s * 0.20, 0, 1).applyQuaternion(root), 1, bone("thigh" + K), bone("shin" + K));
      const sh = off(C, s * 1.98, 1.58, 0), end = limb(sh, hd.p, 2.05, 2.25, hd.pole.clone().applyQuaternion(root), -1, bone("arm" + K), bone("fore" + K));
      const pad = bone("pad" + K); pad.p.copy(off(C, s * 2.08, 1.72, 0)); pad.q.copy(C.q).slerp(bone("arm" + K).q, 0.28).multiply(turnZ(-s * 0.10));
      hand.p.copy(end); hand.q.copy(bone("fore" + K).q).multiply(turnY(-s * 1.35)).slerp(hd.q, hd.own);
      for (let i = 0; i < 5; i++) {
        const c = clamp(hd.curl + 0.10 * Math.sin(f.t * 0.9 + i * 0.8 + s) * hd.live + (i === 4 ? -0.05 : (i - 1.5) * -s * 0.05)), q = hand.q.clone();
        let p;
        if (i === 4) { p = off(hand, s * 0.33, -0.22, 0.05); q.multiply(turnZ(s * mix(1.0, 0.55, c))).multiply(turnY(-s * mix(0.5, 1.2, c))).multiply(turnX(-0.15 - 0.35 * c)); }
        else { p = off(hand, -0.27 + i * 0.18, -0.80, 0); q.multiply(turnZ((i - 1.5) * mix(0.15, 0.0, c))).multiply(turnX(-0.10 - 1.35 * c)); }
        for (let j = 0; j < 3; j++) {
          const b = bone(`f${i}${j}${K}`), len = FINGER[j] * (i === 4 ? 0.92 : i === (s > 0 ? 0 : 3) ? 0.86 : i === (s > 0 ? 2 : 1) ? 1.06 : 1);
          if (j) q.multiply(turnX((i === 4 ? -0.18 - 0.75 * c : -0.16 - (j === 1 ? 1.45 : 1.0) * c)));
          b.p.copy(p); b.q.copy(q); p = p.clone().add(V(0, -len, 0).applyQuaternion(q));
        }
      }
    }
  };
  const REST = { t: 0, x: 0, z: 0, yaw: 0, hip: 5.45, lean: 0.03, twist: 0, sway: 0, look: V(0, 9, 30), watch: 1, feet: { L: { x: 1.2, y: 0, z: 0, pitch: 0 }, R: { x: -1.2, y: 0, z: 0, pitch: 0 } },
    hands: { L: { p: V(3.1, 4.3, 0.8), pole: V(0.6, 0, -1), q: Q(), own: 0, curl: 0.35, live: 0 }, R: { p: V(-3.1, 4.3, 0.8), pole: V(-0.6, 0, -1), q: Q(), own: 0, curl: 0.35, live: 0 } } };

  /* ---- On the graphics card -------------------------------------------------- */
  const N = pieces.length, table = new Float32Array(N * 6 * 4), tPose = new THREE.DataTexture(table, N, 6, THREE.RGBAFormat, THREE.FloatType);
  const row = (r, i, a, w) => table.set([a.x, a.y, a.z, w], (r * N + i) * 4);
  poseFigure(REST);
  pieces.forEach((c, i) => {
    c.rp = c.p.clone().applyQuaternion(c.b.q).add(c.b.p); c.rq = c.b.q.clone().multiply(c.q);
    row(0, i, c.tp, 1); row(1, i, c.tq, c.tq.w); row(2, i, c.rp, c.size); row(3, i, c.rq, c.rq.w); row(4, i, c.tp, c.ts); row(5, i, c.tq, c.tq.w);
  });

  /* How closed in each place on the machine is: the parts are drawn into a coarse grid, once as the
     figure and once as the hauler, and the light that reaches a point is judged by what is near it. */
  const grid = async (lo, hi, n, at) => {
    const data = new Uint8Array(n[0] * n[1] * n[2]), cell = lo.map((v, i) => (hi[i] - v) / n[i]), p = V(), q = Q(), inv = Q(), d = V(), all = [...kinds.box, ...kinds.tube].filter((k) => k.piece < BODY);
    all.forEach((k) => {
      const [cp, cq, cs] = at(pieces[k.piece]); if (cs < 0.05) return;
      p.copy(k.p).multiplyScalar(cs).applyQuaternion(cq).add(cp); inv.copy(q.copy(cq).multiply(k.q)).invert();
      const h = k.size.map((v) => v * cs), r = Math.hypot(...h) + 0.08, a = p.toArray().map((v, i) => Math.max(0, Math.floor((v - r - lo[i]) / cell[i]))), b = p.toArray().map((v, i) => Math.min(n[i] - 1, Math.floor((v + r - lo[i]) / cell[i])));
      const small = Math.min(1, (h[0] * h[1] * h[2] * 8) / (cell[0] * cell[1] * cell[2] * 0.5));
      for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
        d.set(lo[0] + (x + 0.5) * cell[0] - p.x, lo[1] + (y + 0.5) * cell[1] - p.y, lo[2] + (z + 0.5) * cell[2] - p.z).applyQuaternion(inv);
        if (Math.abs(d.x) < h[0] + cell[0] * 0.4 && Math.abs(d.y) < h[1] + cell[1] * 0.4 && Math.abs(d.z) < h[2] + cell[2] * 0.4) { const o = (z * n[1] + y) * n[0] + x; data[o] = Math.max(data[o], 255 * small); }
      }
    });
    for (let i = 0; i < skins.samples.length; i += 4) {
      const [cp, cq, cs] = at(pieces[skins.samples[i]]); if (cs < 0.05) continue;
      p.set(skins.samples[i + 1], skins.samples[i + 2], skins.samples[i + 3]).multiplyScalar(cs).applyQuaternion(cq).add(cp); const v = p.toArray().map((x, k) => Math.floor((x - lo[k]) / cell[k]));
      if (v.every((x, k) => x >= 0 && x < n[k])) data[(v[2] * n[1] + v[1]) * n[0] + v[0]] = 255;
    }
    const tex = new THREE.Data3DTexture(data, ...n);
    tex.format = THREE.RedFormat; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.unpackAlignment = 1; tex.needsUpdate = true;
    await nextFrame();
    return { tex, lo: V(...lo), size: V(...hi.map((v, i) => v - lo[i])) };
  };
  const asFigure = await grid([-4.6, -0.3, -3.2], [4.6, 11.9, 3.2], [72, 96, 50], (c) => [c.rp, c.rq, c.size]), asTruck = await grid([-2.4, -0.3, -5.2], [2.4, 4.7, 5.2], [40, 40, 80], (c) => [c.tp, c.tq, c.ts]);

  // One chamfered box and one chamfered cylinder; every part is one of them, stretched.
  const hide_ = () => { const g = new THREE.BufferGeometry(), f = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n)); f("position", skins.pos, 3); f("normal", skins.nor, 3); f("aOut", skins.out, 3); f("iInfo", skins.info, 4); f("aFace", skins.uv, 3); f("aAxis", skins.axis, 3); f("aPivot", skins.pivot, 3); g.setIndex(skins.idx); return g; };
  const solid = (kind) => {
    const pos = [], nor = [], cap = [], idx = [];
    const vert = (p, n, c = 0) => { pos.push(...p); nor.push(...n); cap.push(c); return pos.length / 3 - 1; };
    if (kind === "box") {
      const id = {}, sgn = [-1, 1];
      for (let a = 0; a < 3; a++) for (const x of sgn) for (const y of sgn) for (const z of sgn) { const c = [x, y, z], n = [0, 0, 0]; n[a] = c[a]; id[`${a}${x}${y}${z}`] = vert(c, n); }
      const tri = (a, b, c, out) => { const g = (i, k) => pos[i * 3 + k] * (nor[i * 3 + k] ? 1 : 0.8), u = [0, 1, 2].map((k) => g(b, k) - g(a, k)), v = [0, 1, 2].map((k) => g(c, k) - g(a, k)); const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; idx.push(...(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? [a, b, c] : [a, c, b])); };
      const at = (a, c) => id[`${a}${c[0]}${c[1]}${c[2]}`];
      for (let a = 0; a < 3; a++) {
        const [b, c] = [(a + 1) % 3, (a + 2) % 3], C = (x, y, z) => { const r = []; r[a] = x; r[b] = y; r[c] = z; return r; };
        for (const s of sgn) { const q = [C(s, -1, -1), C(s, 1, -1), C(s, 1, 1), C(s, -1, 1)].map((k) => at(a, k)), o = C(s, 0, 0); tri(q[0], q[1], q[2], o); tri(q[0], q[2], q[3], o); }
        for (const s of sgn) for (const t of sgn) { const o = C(s, t, 0), p1 = C(s, t, -1), p2 = C(s, t, 1); tri(at(a, p1), at(a, p2), at(b, p2), o); tri(at(a, p1), at(b, p2), at(b, p1), o); }
      }
      for (const x of sgn) for (const y of sgn) for (const z of sgn) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z]), [x, y, z]);
    } else {
      const S = many ? 22 : 14, ring = (y, c) => Array.from({ length: S }, (_, i) => { const a = (i / S) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); return vert([x, y, z], c ? [0, y, 0] : [x, 0, z], c); });
      const lo = ring(-1, 0), hi = ring(1, 0), clo = ring(-1, 1), chi = ring(1, 1), a = vert([0, -1, 0], [0, -1, 0], 1), b = vert([0, 1, 0], [0, 1, 0], 1);
      for (let i = 0; i < S; i++) { const j = (i + 1) % S; idx.push(lo[i], hi[i], hi[j], lo[i], hi[j], lo[j], hi[i], chi[i], chi[j], hi[i], chi[j], hi[j], clo[i], lo[i], lo[j], clo[i], lo[j], clo[j], b, chi[j], chi[i], a, clo[i], clo[j]); }
    }
    const g = new THREE.InstancedBufferGeometry(), list = kinds[kind], attr = (name, size, get) => { const d = new Float32Array(list.length * size); list.forEach((k, i) => d.set(get(k), i * size)); g.setAttribute(name, new THREE.InstancedBufferAttribute(d, size)); };
    g.setIndex(idx); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aCap", new THREE.Float32BufferAttribute(cap, 1));
    attr("iPos", 3, (k) => k.p.toArray()); attr("iQuat", 4, (k) => k.q.toArray()); attr("iSize", 3, (k) => k.size); attr("iTaper", 4, (k) => k.taper); attr("iInfo", 4, (k) => [k.piece, k.mat, k.seed, k.bevel]);
    g.instanceCount = list.length;
    return g;
  };

  const grime = await bake(/* glsl */ `varying vec2 vUv;
    float tile(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); i = mod(i, n); vec2 j = mod(i + 1.0, n); return mix(mix(hash12(i), hash12(vec2(j.x, i.y)), f.x), mix(hash12(vec2(i.x, j.y)), hash12(j), f.x), f.y); }
    float blot(vec2 u, float n) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * tile(u * n + float(i) * 7.0, n); n *= 2.0; a *= 0.55; } return s / 1.08; }
    void main() {
      float scratch = 0.0;
      for (int i = 0; i < 34; i++) { float f = float(i); vec2 c = vec2(hash12(vec2(f, 1.0)), hash12(vec2(f, 2.0))), d = fract(vUv - c + 0.5) - 0.5; float a = (hash12(vec2(f, 3.0)) - 0.5) * 2.2 + (f > 20.0 ? 1.6 : 0.0), l = 0.03 + 0.16 * pow(hash12(vec2(f, 4.0)), 2.0); vec2 k = vec2(dot(d, vec2(cos(a), sin(a))), dot(d, vec2(-sin(a), cos(a)))); scratch = max(scratch, smoothstep(0.0011, 0.0003, abs(k.y + 0.6 * k.x * k.x)) * smoothstep(l, l * 0.4, abs(k.x)) * (0.3 + 0.7 * hash12(vec2(f, 5.0)))); }
      float streak = 0.0, w = 0.0; for (int i = 0; i < 4; i++) { float n = exp2(float(i) + 4.0); streak += tile(vec2(vUv.x * n, vUv.y * n / 16.0 * 1.0), n) / float(i + 1); w += 1.0 / float(i + 1); }
      gl_FragColor = vec4(blot(vUv, 5.0), scratch, blot(vUv + 0.37, 24.0), streak / w);
    }`, 1024, 1024, { wrapT: true, type: THREE.UnsignedByteType });

  const SH = many ? 2048 : 1024, shade = new THREE.WebGLRenderTarget(SH, SH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  shade.depthTexture = new THREE.DepthTexture(SH, SH, THREE.UnsignedIntType);
  const glassy = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: true });
  const toKey = V(-0.50, 0.66, 0.60).normalize(), lampCam = new THREE.OrthographicCamera(-11, 11, 11, -11, 1, 60), shadowOf = new THREE.Matrix4();
  const U = {
    tPose: { value: tPose }, tGrime: { value: grime }, tShade: { value: shade.depthTexture }, uShade: { value: shadowOf }, tMirror: { value: glassy.texture }, uBuffer: { value: new THREE.Vector2(1, 1) },
    tFigure: { value: asFigure.tex }, uFigLo: { value: asFigure.lo }, uFigSize: { value: asFigure.size }, tTruck: { value: asTruck.tex }, uTruLo: { value: asTruck.lo }, uTruSize: { value: asTruck.size },
    uRoom: { value: new THREE.Vector4(10, 12, LEN, 10) }, uKey: { value: toKey }, uKeyOn: { value: 1 }, uEye: { value: 0 }, uHeat: { value: 0 }, uHead: { value: 0 }, uLampP: { value: [V(), V()] }, uLampD: { value: V(0, 0, 1) }, uFoot: { value: 0.001 }, uFrame: { value: 1 }, uFade: { value: 1 },
  };

  const ROOM = /* glsl */ `
    uniform vec4 uRoom; // half the width, the height, the length, and how far forward the lights are on
    uniform vec3 uKey, uLampP[2], uLampD; uniform float uKeyOn, uHead, uFrame, uFade; uniform highp sampler2D tShade; uniform mat4 uShade;
    const vec3 COOL = vec3(0.72, 0.87, 1.0), WARM = vec3(1.0, 0.90, 0.80), HAZE = vec3(0.26, 0.42, 0.60);
    float lit(float z) { return smoothstep(3.0, -3.0, z - uRoom.w); }
    float band(float x, float h, float s) { return smoothstep(-s, s, h - x) * smoothstep(-s, s, h + x) * min(1.0, 1.9 * h / s); }
    vec3 arches(float z, float s) { float c = -8.0 * clamp(floor(-z / 8.0), 0.0, 8.0) - 4.0; return COOL * lit(c) * 7.5 * mix(band(z - c, 0.13, max(s, 0.02)), 0.032, smoothstep(1.6, 5.0, s)); }
    // What the hall looks like from p in the direction d, out of focus by k.
    vec3 room(vec3 p, vec3 d, float k) {
      d += vec3(1e-5); float tx = ((d.x > 0.0 ? uRoom.x : -uRoom.x) - p.x) / d.x, ty = ((d.y > 0.0 ? uRoom.y : 0.0) - p.y) / d.y, t = min(max(tx, 0.05), max(ty, 0.05)), z = p.z + d.z * t; vec3 c = vec3(0.0);
      if (z > 0.0) { // out through the window: a dark room with one large lamp in it
        c = vec3(0.010, 0.013, 0.017) + WARM * 3.4 * uKeyOn * smoothstep(0.83 - 0.75 * k, 0.93 + 0.05 * k, dot(d, uKey)) / (1.0 + 5.0 * k) + (COOL * 3.2 * band(d.x / max(d.z, 0.15) - 1.35, 0.16, 0.03 + k) + vec3(1.0, 0.55, 0.30) * 1.5 * band(d.x / max(d.z, 0.15) + 1.9, 0.14, 0.03 + k)) * uKeyOn * smoothstep(-0.35, 0.05, d.y) * smoothstep(0.75, 0.45, d.y) * smoothstep(0.1, 0.3, d.z);
        if (p.z < -0.2 && d.z > 0.0) { float s = -p.z / d.z; vec2 w = p.xy + d.xy * s; c += vec3(0.95, 0.98, 1.0) * uFrame * 3.0 * band(min(uRoom.x - abs(w.x), min(w.y, uRoom.y - w.y)), 0.10, 0.03 + k * s); }
        return c;
      }
      if (z < -uRoom.z) return HAZE * 0.45 * lit(-60.0);
      if (ty < tx && d.y < 0.0) c = vec3(0.016, 0.021, 0.027) * lit(z) + arches(z, 0.8 + k * t) * 0.10;
      else c = vec3(0.006, 0.008, 0.011) * lit(z) + arches(z, 0.03 + k * t);
      return mix(c, HAZE * 0.20 * lit(z), 1.0 - exp(-t * 0.018));
    }
    vec3 ambient(vec3 p, vec3 n) { float l = lit(p.z - 3.0) * 0.6 + lit(p.z - 18.0) * 0.4, out_ = smoothstep(-3.0, 5.0, p.z); return COOL * l * (0.085 + 0.070 * n.y + 0.11 * max(-n.z, 0.0) + 0.03 * abs(n.x)) * (1.0 - 0.55 * out_) + vec3(0.9, 0.95, 1.0) * uFrame * 0.035 * exp(-abs(p.z) * 0.35) + WARM * uKeyOn * 0.030 * (1.0 + dot(n, uKey)); }
    float open(vec3 p, vec3 n) {
      vec3 s = (uShade * vec4(p + n * 0.05, 1.0)).xyz; if (max(abs(s.x - 0.5), abs(s.y - 0.5)) > 0.495 || s.z > 1.0) return 1.0;
      float a = 6.2831 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), o = 0.0; vec2 r = vec2(cos(a), sin(a)); mat2 m = mat2(r.x, r.y, -r.y, r.x);
      for (int i = 0; i < 9; i++) { float f = float(i) + 0.5, q = sqrt(f / 9.0) * 0.0042, b = f * 2.39996; o += step(s.z - 0.0016, texture2D(tShade, s.xy + m * vec2(cos(b), sin(b)) * q).r); }
      return o / 9.0;
    }
    // The two headlamps.
    float beam(vec3 p, out vec3 way) { float s = 0.0; way = vec3(0.0); for (int i = 0; i < 2; i++) { vec3 v = p - uLampP[i]; float d = length(v), c = dot(v / d, uLampD), k = (smoothstep(0.90, 0.985, c) + 1.6 * smoothstep(0.975, 0.999, c)) / (1.0 + d * d * 0.010); s += k; way -= v / d * k; } way = normalize(way + 1e-5); return s * uHead; }
    vec3 veil(vec3 c, vec3 p, vec3 eye) { float d = max(length(p - eye) - 11.0, 0.0); return mix(c, HAZE * (0.006 + 0.15 * lit(p.z - 6.0) * smoothstep(0.0, -40.0, p.z)), 1.0 - exp(-d * 0.013 - max(-p.z - 30.0, 0.0) * 0.014)); }`;

  const PARTS = /* glsl */ `
    uniform highp sampler2D tPose; vec3 flat_, size_; vec4 info_;
    vec3 spin(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
    vec3 about(vec3 a, float t, vec3 v) { float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }
    #ifdef SHELL
      attribute vec3 aOut, aFace, aAxis, aPivot; attribute vec4 iInfo;
      void shape(out vec3 p, out vec3 n) { p = position; n = normal; flat_ = aFace; info_ = vec4(iInfo.xy, fract(iInfo.z), iInfo.w); size_ = vec3(0.0); }
      // Every facet has a hinge and its own moment. The car's lift, turn over and fall back; the figure's come out folded and shut one after another.
      float swing_(float q) { float d = fract(iInfo.z); return iInfo.z >= 1.0 ? (q > 0.998 ? 0.0 : 1.0 - smoothstep(0.0, 1.0, clamp((q - 0.35 - 0.45 * d) / 0.20, 0.0, 1.0))) : sin(3.14159 * clamp((q - 0.02 - 0.35 * d) / 0.60, 0.0, 1.0)); }
      void part(inout vec3 p, inout vec3 n, float q) { float k = swing_(q); if (k > 0.0) { float a = k * (0.75 + 0.75 * fract(iInfo.z * 5.7)) * (fract(iInfo.z * 3.3) < 0.8 ? 1.0 : -0.5); p = aPivot + about(aAxis, a, p - aPivot) + aOut * k * 0.10; n = about(aAxis, a, n); } }
    #else
      attribute float aCap; attribute vec3 iPos, iSize; attribute vec4 iQuat, iTaper, iInfo;
      vec3 bend(vec3 p) { float v = p.y / (2.0 * iSize.y) + 0.5; return vec3(p.x * mix(1.0, iTaper.x, v) + iTaper.z * v, p.y, p.z * mix(1.0, iTaper.y, v) + iTaper.w * v); }
      void shape(out vec3 p, out vec3 n) {
        #ifdef TUBE
          vec3 r = vec3(position.x, 0.0, position.z); flat_ = r * (iSize.x - iInfo.w * aCap) + vec3(0.0, position.y * (iSize.y - iInfo.w * (1.0 - aCap)), 0.0); vec3 a = aCap > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        #else
          flat_ = position * (iSize - iInfo.w * (1.0 - abs(normal))); vec3 a = abs(normal.x) > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        #endif
        vec3 b = cross(normal, a); p = bend(flat_); n = normalize(cross(bend(flat_ + a * 0.02) - p, bend(flat_ + b * 0.02) - p));
        p = spin(iQuat, p) + iPos; n = spin(iQuat, n); info_ = iInfo; size_ = iSize;
      }
      // Works slide along themselves and turn while the piece they belong to is on its way.
      void part(inout vec3 p, inout vec3 n, float q) { float k = sin(3.14159 * q); if (k > 0.004 && q < 0.998) { vec3 a = spin(iQuat, vec3(0.0, 1.0, 0.0)); float t = k * 6.0 * (fract(iInfo.z * 9.1) - 0.5); p = iPos + about(a, t, p - iPos) + a * k * 0.35 * (fract(iInfo.z * 7.3) - 0.5) + normalize(iPos + vec3(0.003, 0.002, 0.001)) * k * 0.14 * fract(iInfo.z * 3.1); n = about(a, t, n); } }
    #endif
    vec4 row(int r) { return texelFetch(tPose, ivec2(int(iInfo.x + 0.5), r), 0); }`;

  const surface = (kind, mirror) => shader({
    uniforms: U, defines: { [kind]: 1, ...(mirror ? { MIRROR: 1 } : {}) }, side: mirror ? THREE.BackSide : THREE.FrontSide,
    vertexShader: /* glsl */ `${PARTS}
      varying vec3 vPos, vN, vLocal, vFace, vRest, vRestN; flat varying vec4 vInfo; flat varying vec3 vSize; flat varying float vTruck, vMove;
      void main() {
        vec3 p, n; shape(p, n); vec4 at = row(0), q = row(1), was = row(2), wq = row(3); float move = fract(at.w), size = floor(at.w) / 1000.0; vec3 p0 = p, n0 = n; part(p, n, move); // both are packed into one number
        vTruck = step(q.w, -8.0); q.w += vTruck * 16.0;
        if (vTruck > 0.5) { was = row(4); wq = row(5); }
        vPos = at.xyz + spin(q, p * size); vN = spin(q, n);
        vRest = was.xyz + spin(wq, p0 * was.w); vRestN = spin(wq, n0); vLocal = flat_; vFace = normal; vInfo = info_; vSize = size_; vMove = move > 0.998 ? 0.0 : sin(3.14159 * move);
        #ifdef SHELL
          { float k = swing_(move); vMove = smoothstep(0.0, 0.05, k) * smoothstep(0.42, 0.06, k); }
        #endif
        vec3 w = vPos;
        #ifdef MIRROR
          w.y = -w.y;
        #endif
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `precision highp sampler3D;
      varying vec3 vPos, vN, vLocal, vFace, vRest, vRestN; flat varying vec4 vInfo; flat varying vec3 vSize; flat varying float vTruck, vMove;
      uniform sampler2D tGrime; uniform sampler3D tFigure, tTruck; uniform vec3 uFigLo, uFigSize, uTruLo, uTruSize; uniform float uEye, uFoot, uHeat; ${ROOM}
      float solid_(vec3 p, float lod) { return vTruck > 0.5 ? textureLod(tTruck, (p - uTruLo) / uTruSize, lod).r : textureLod(tFigure, (p - uFigLo) / uFigSize, lod).r; }
      void main() {
        int m = int(vInfo.y + 0.5); vec3 eye = cameraPosition, N = normalize(vN), p = vPos;
        #ifdef MIRROR
          eye.y = -eye.y; if (p.y < 0.0) discard;
        #endif
        vec3 E = normalize(eye - p); float far_ = length(eye - p);
        if (m == ${LAMP} || m == ${EYE} || m == ${STRIP} || m == ${TAIL}) {
          vec3 c = m == ${LAMP} ? vec3(0.95, 0.97, 1.0) * (0.05 + 8.0 * uHead * pow(max(dot(E, uLampD), 0.0), 3.0) + 2.5 * uHead + 2.2 * uEye) : m == ${EYE} ? vec3(0.20, 0.66, 1.0) * (0.02 + 5.0 * uEye + 3.0 * uHeat * vMove) : m == ${TAIL} ? vec3(1.0, 0.035, 0.012) * (0.05 + 5.0 * uHead) : COOL * (0.02 + 5.0 * lit(p.z));
          gl_FragColor = vec4(veil(c, p, eye) * uFade, 1.0); return;
        }
        vec3 k = abs(vFace), d = vSize - abs(vLocal); float edge;
        #ifdef SHELL
          vec2 uv = vLocal.xy; edge = vLocal.z;
        #elif defined(TUBE)
          float rr = length(vLocal.xz); edge = k.y > 0.5 ? vSize.x - rr : d.y; vec2 uv = k.y > 0.5 ? vLocal.xz : vec2(atan(vLocal.z, vLocal.x) * vSize.x, vLocal.y);
        #else
          vec2 uv; if (k.x > k.y && k.x > k.z) { edge = min(d.y, d.z); uv = vLocal.zy; } else if (k.y > k.z) { edge = min(d.x, d.z); uv = vLocal.xz; } else { edge = min(d.x, d.y); uv = vLocal.xy; }
        #endif
        float scale = m == ${HALL} ? 0.16 : 0.42; vec4 g = texture2D(tGrime, uv * scale + vec2(vInfo.z * 7.7, vInfo.z * 3.1));
        vec3 base; float metal, rough, f0 = 0.05, coat = 0.0;
        if (m == ${ARMOUR}) { base = vec3(0.50, 0.009, 0.006); metal = 0.82; rough = 0.28; coat = 1.0; }
        else if (m == ${PLATE}) { base = vec3(0.034, 0.037, 0.043); metal = 0.60; rough = 0.30; coat = 1.0; }
        else if (m == ${ACCENT}) { base = vec3(0.62, 0.125, 0.012); metal = 0.30; rough = 0.34; }
        else if (m == ${STEEL}) { base = vec3(0.42, 0.415, 0.41); metal = 1.0; rough = 0.24; }
        else if (m == ${DARK}) { base = vec3(0.070, 0.071, 0.076); metal = 0.90; rough = 0.36; }
        else if (m == ${GLASS}) { base = vec3(0.004, 0.006, 0.008); metal = 0.0; rough = 0.04; f0 = 0.07; }
        else if (m == ${HALL}) { base = vec3(0.016, 0.018, 0.021); metal = 0.0; rough = 0.24; f0 = 0.055; }
        else { base = vec3(0.016); metal = 0.0; rough = 0.62; }
        float hide = 1.0;
        if (m != ${HALL} && vInfo.x < ${BODY}.0) {
          vec3 rn = normalize(vRestN); hide = 1.0 - clamp(0.42 * solid_(vRest + rn * 0.20, 0.0) + 0.45 * solid_(vRest + rn * 0.50, 1.0) + 0.50 * solid_(vRest + rn * 1.15, 2.0), 0.0, 0.96); hide = mix(hide, 0.75, 0.5 * vMove);
        } else hide = mix(0.35, 1.0, smoothstep(0.0, 2.5, min(p.y, uRoom.y - p.y + 0.6)));
        vec3 dn = vec3(0.0);
        #ifndef MIRROR
        if (m != ${GLASS} && m != ${RUBBER}) {
          // A film of dust, thicker where the wind does not reach, and bare metal along the turned edges.
          float bare = coat * smoothstep(0.016, 0.004, edge + 0.010 * (g.r - 0.5)) * 0.45 * clamp(0.008 / max(fwidth(edge), 1e-4), 0.0, 1.0); base = mix(base, vec3(0.50, 0.48, 0.46), bare); metal = mix(metal, 1.0, bare); coat *= 1.0 - bare;
          rough = clamp(rough + (g.r - 0.5) * (m == ${HALL} ? 0.16 : 0.22) + (g.b - 0.5) * 0.06, 0.08, 0.9); float dirt = (1.0 - coat * 0.6) * clamp((1.0 - hide) * smoothstep(0.25, 0.70, g.r) + 0.4 * smoothstep(0.55, 0.85, g.a), 0.0, 1.0) * 0.40; base = mix(base, vec3(0.050, 0.042, 0.034), dirt); metal *= 1.0 - 0.6 * dirt; rough = mix(rough, 0.72, dirt * 0.6);
        }
        dn = fwidth(N); rough = sqrt(min(rough * rough + 0.30 * min(dot(dn, dn), 0.6), 1.0));
        #endif
        vec3 F0 = mix(vec3(f0), base, metal), dif = base * (1.0 - metal); float nv = max(dot(N, E), 0.02), a2 = rough * rough; float graze = pow(1.0 - nv, 5.0) * smoothstep(0.50, 0.04, dot(dn, dn)); vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * graze;
        vec3 R = reflect(-E, N); float soft = min(0.9 * length(fwidth(R)) + 0.9 * length(fwidth(p)) / 12.0, 0.4); float so = clamp(pow(nv + hide, 1.6) - 1.0 + hide, 0.0, 1.0), Fc = coat * (0.045 + 0.80 * graze);
        float calm = m == ${HALL} ? 1.0 : mix(clamp(0.006 / max(fwidth(edge), 1e-4), 0.0, 1.0), 1.0, smoothstep(0.018, 0.045, edge)); // a bevel narrower than a pixel must not sparkle
        #ifdef SHELL
          float seam = smoothstep(0.0, 0.012, edge); calm *= 0.04 + 0.96 * seam; hide *= 0.3 + 0.7 * seam; // the gaps between plates are dark
        #endif
        so *= calm;
        vec3 c = (dif + 0.10 * F0) * ambient(p, N) * hide * 3.1416 + room(p, normalize(mix(R, N, a2 * 0.5)), a2 * 0.95 + soft) * F * so; // soft: what one pixel takes in
        c *= 1.0 - Fc; if (coat > 0.01) c += room(p, R, 0.004 + soft) * Fc * so; // the lacquer over the paint
        float nl = dot(N, uKey);
        if (nl > 0.0 && uKeyOn > 0.01 && m != ${HALL}) { vec3 H = normalize(E + uKey); float nh = max(dot(N, H), 0.0), a4 = max(a2 * a2, 0.0009), q = nh * nh * (a4 - 1.0) + 1.0, D = a4 / (3.1416 * q * q), G = 0.25 / mix(nv * nl, 1.0, 0.5 * a2 + 0.2); c += WARM * uKeyOn * nl * open(p, N) * (dif * 0.9 + calm * F * min(D, coat > 0.01 ? 2.8 : 10.0) * G * 0.55 + calm * Fc * 6.0 * smoothstep(0.9988, 0.9999, nh) * smoothstep(0.10, 0.01, dot(dn, dn))) * 2.3 * (0.35 + 0.65 * hide); }
        vec3 way; float b = beam(p, way); if (m == ${HALL} || p.y < 0.1) c += b * (dif * 1.6 * max(dot(N, way), 0.0) + 0.1 * F);
        #ifdef SHELL
          c += vec3(1.0, 0.42, 0.12) * uHeat * vMove * 1.5 * smoothstep(0.014, 0.0, edge) * (0.1 + g.r); // a flash along the seam as a plate locks
        #endif
        gl_FragColor = vec4(veil(c, p, eye) * uFade, 1.0);
      }`,
  });
  const cast = (kind) => shader({ uniforms: U, defines: { [kind]: 1 }, side: THREE.DoubleSide, vertexShader: `${PARTS}
      void main() { vec3 p, n; shape(p, n); vec4 at = row(0), q = row(1); part(p, n, fract(at.w)); if (iInfo.x > ${BODY}.0 - 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } q.w += step(q.w, -8.0) * 16.0; gl_Position = projectionMatrix * viewMatrix * vec4(at.xyz + spin(q, p * floor(at.w) / 1000.0), 1.0); }`,
    fragmentShader: "void main() { gl_FragColor = vec4(1.0); }" });

  const scene = new THREE.Scene(), mirrored = new THREE.Scene(), casting = new THREE.Scene(), add = (to, g, m, order = 0) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; to.add(o); return o; };
  for (const [kind, g] of [["BOX", solid("box")], ["TUBE", solid("tube")], ["SHELL", hide_()]]) { add(scene, g, surface(kind, false)); add(mirrored, g, surface(kind, true)); add(casting, g, cast(kind)); }

  /* The floor, wet; the dark behind the panels; and the light at the far end. */
  const plain = "varying vec3 vPos; void main() { vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }";
  const floor = add(scene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shader({ uniforms: U, vertexShader: plain, fragmentShader: /* glsl */ `varying vec3 vPos; uniform sampler2D tGrime, tMirror; uniform vec2 uBuffer; ${ROOM}
    void main() {
      vec3 p = vPos, E = normalize(cameraPosition - p); vec4 g = texture2D(tGrime, p.xz * 0.055), h = texture2D(tGrime, p.zx * 0.21 + 0.3); float dist = length(cameraPosition - p);
      float wet = smoothstep(0.36, 0.56, g.r + 0.10 * (h.r - 0.5)); vec2 slab = abs(fract(p.xz / vec2(4.0, 4.0) + vec2(0.5, 0.0)) - 0.5) * 4.0; float seam = smoothstep(0.035, 0.012, min(slab.x, slab.y));
      vec3 base = vec3(0.034, 0.037, 0.041) * (0.55 + 0.9 * h.r) * (0.7 + 0.6 * g.b); base = mix(base, base * 0.25, seam);
      // Painted lanes, worn by wheels, and hazard stripes before the window.
      float lane = smoothstep(0.10, 0.08, abs(abs(p.x) - 3.4)) * step(0.35, fract(p.z / 4.0)), edge = smoothstep(-1.35, -1.30, p.z) * smoothstep(-0.35, -0.40, p.z), stripe = smoothstep(0.02, -0.02, abs(fract((p.x + p.z) * 0.62) - 0.5) - 0.25), paint = max(lane * 0.8, edge * stripe) * smoothstep(0.30, 0.52, h.r + 0.25 * h.b);
      base = mix(base, edge > 0.5 ? vec3(0.62, 0.20, 0.02) : vec3(0.45, 0.46, 0.45), paint * 0.75); base = mix(base, base * 0.35, edge * (1.0 - stripe) * 0.6);
      base *= mix(1.0, 0.45, wet); float rough = mix(0.24, 0.030, wet) + 0.10 * (h.b - 0.4); vec3 N = normalize(vec3((h.r - 0.5) * 0.10 * (1.0 - wet) + (h.b - 0.5) * 0.02, 1.0, (h.a - 0.5) * 0.10 * (1.0 - wet)));
      float nv = max(dot(N, E), 0.02), F = 0.045 + 0.90 * pow(1.0 - nv, 4.2) * (1.0 - 0.55 * smoothstep(0.1, 0.5, rough));
      vec2 uv = gl_FragCoord.xy / uBuffer; vec3 m = textureLod(tMirror, uv + N.xz * vec2(0.9, 1.6) * 0.25, clamp(rough * 13.0, 0.0, 6.0)).rgb;
      vec3 c = base * ambient(p, vec3(0.0, 1.0, 0.0)) * 3.1416 + m * F; c += base * WARM * uKeyOn * uKey.y * open(p, vec3(0.0, 1.0, 0.0)) * 1.7;
      vec3 way; float b = beam(p, way); c += b * (base * 1.8 * max(way.y, 0.0) + 0.02 * pow(max(dot(reflect(-way, N), E), 0.0), 24.0));
      gl_FragColor = vec4(veil(c, p, cameraPosition) * uFade, 1.0);
    }` }));
  const shut = shader({ uniforms: U, side: THREE.DoubleSide, vertexShader: plain, fragmentShader: `varying vec3 vPos; ${ROOM} void main() { vec3 c = vPos.z < -uRoom.z + 0.5 ? HAZE * lit(-60.0) * (0.9 + 1.6 * exp(-dot(vPos.xy - vec2(0.0, 4.0), vPos.xy - vec2(0.0, 4.0)) * 0.02)) : vec3(0.004); gl_FragColor = vec4(veil(c, vPos, cameraPosition) * uFade, 1.0); }` });
  const gate = add(scene, new THREE.PlaneGeometry(1, 1), shut), gate2 = add(mirrored, gate.geometry, shut);

  /* The white frame, and the dark wall it is cut into. */
  const outline = new THREE.BufferGeometry(), dark = new THREE.BufferGeometry();
  add(scene, outline, shader({ uniforms: U, vertexShader: plain, fragmentShader: `varying vec3 vPos; ${ROOM} void main() { gl_FragColor = vec4(vec3(0.93, 0.97, 1.0) * (1.55 * uFrame * mix(0.45, 1.0, open(vPos, vec3(0.0, 0.0, 0.3))) + 0.02), 1.0); }` }));
  add(scene, dark, shader({ uniforms: U, vertexShader: plain, fragmentShader: `varying vec3 vPos; uniform sampler2D tGrime; ${ROOM} void main() { vec3 p = vPos; float e = max(abs(p.x) - uRoom.x, max(-p.y, p.y - uRoom.y)); vec4 g = texture2D(tGrime, p.xy * 0.3); gl_FragColor = vec4(vec3(0.010, 0.011, 0.013) * (0.6 + 0.8 * g.r) + vec3(0.90, 0.95, 1.0) * uFrame * 0.10 * exp(-max(e - 0.1, 0.0) * 5.0) * (0.5 + g.r) + WARM * 0.020 * uKeyOn * open(p, vec3(0.0, 0.0, 1.0)), 1.0); }` }));

  /* Haze, in sheets across the hall. The lamps shine into it, and the machine stands in the way. */
  const SHEETS = many ? 9 : 5, sheets = Array.from({ length: SHEETS }, (_, i) => (many ? [-1.5, -4.2, -7, -10.5, -15, -21, -29, -40, -54] : [-3, -8, -15, -26, -44])[i]);
  const hazy = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); hazy.setAttribute("aZ", new THREE.InstancedBufferAttribute(new Float32Array(sheets), 1)); hazy.instanceCount = SHEETS;
  add(scene, hazy, shader({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "attribute float aZ; varying vec3 vPos; uniform vec4 uRoom; void main() { vPos = vec3(position.x * 2.0 * uRoom.x, (position.y + 0.5) * uRoom.y, aZ); gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }",
    fragmentShader: /* glsl */ `varying vec3 vPos; uniform float uTime; ${ROOM} void main() { vec3 p = vPos; float n = 0.45 + 0.9 * fbm3(p * vec3(0.22, 0.30, 0.22) + vec3(uTime * 0.10, -uTime * 0.03, uTime * 0.05)), z = p.z, e = min(uRoom.x - abs(p.x), uRoom.y - p.y); vec3 way; float b = beam(p, way);
      vec3 c = COOL * lit(z) * 0.0022 + WARM * uKeyOn * 0.0045 * open(p, vec3(0.0)) * smoothstep(-24.0, -4.0, z) + vec3(0.8, 0.9, 1.0) * b * 0.060; c *= smoothstep(0.0, 3.2, e) * smoothstep(-0.2, 1.6, p.y); gl_FragColor = vec4(c * n * uFade, 1.0); }` }), 5);

  /* Glare of the headlamps and the visor. */
  const flare = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)), flareAt = new THREE.InstancedBufferAttribute(new Float32Array(3 * 4), 4); flare.setAttribute("aAt", flareAt); flare.instanceCount = 3;
  add(scene, flare, shader({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: "attribute vec4 aAt; varying vec2 vUv; varying float vK, vI; void main() { vUv = position.xy; vK = aAt.w; vI = float(gl_InstanceID); vec4 v = viewMatrix * vec4(aAt.xyz, 1.0); v.xy += position.xy * (gl_InstanceID < 2 ? -v.z * 0.34 : 2.2); gl_Position = projectionMatrix * v; if (vK < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }",
    fragmentShader: "varying vec2 vUv; varying float vK, vI; uniform float uFade; void main() { float r = length(vUv), a = atan(vUv.y, vUv.x), s = pow(abs(cos(a * 3.0 + 0.4)), 60.0) + 0.6 * pow(abs(cos(a * 2.0 - 0.9)), 90.0), k = (0.010 / (r * r + 0.004) + s * 0.05 / (r + 0.05) + 0.10 * exp(-abs(vUv.y) * 60.0) * exp(-abs(vUv.x) * 3.0)) * smoothstep(1.0, 0.3, r); gl_FragColor = vec4((vI < 1.5 ? vec3(0.80, 0.90, 1.0) : vec3(0.18, 0.60, 1.0)) * k * vK * uFade, 1.0); }" }), 9);

  /* Sparks and smoke. */
  const loose = (n, size) => { const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute("aFrom", a); g.setAttribute("aGo", b); g.instanceCount = n; let i = 0; return { g, throw_: (p, t, v, k) => { a.setXYZW(i, p.x, p.y, p.z, t); b.setXYZW(i, v.x, v.y, v.z, k); a.needsUpdate = b.needsUpdate = true; i = (i + 1) % n; } }; };
  const sparks = loose(many ? 420 : 180), smoke = loose(many ? 64 : 30);
  add(scene, sparks.g, shader({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: /* glsl */ `attribute vec4 aFrom, aGo; uniform float uTime, uFoot; varying vec2 vUv; varying float vK;
    vec3 at(float a) { vec3 p = aFrom.xyz + aGo.xyz * a * (1.0 - 0.18 * a) + vec3(0.0, -4.9 * a * a, 0.0); if (p.y < 0.03) p.y = 0.03 + abs(sin(p.y * 2.0)) * 0.10; return p; }
    void main() { float a = uTime - aFrom.w, life = aGo.w; vUv = uv; vK = a / life; if (a < 0.0 || a > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 p = (viewMatrix * vec4(at(a), 1.0)).xyz, q = (viewMatrix * vec4(at(max(a - 0.035, 0.0)), 1.0)).xyz; vec2 d = p.xy - q.xy; d = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0); float w = max(0.012, -p.z * uFoot * 0.9); vec3 v = mix(q, p, uv.y); v.xy += vec2(-d.y, d.x) * (uv.x - 0.5) * 2.0 * w + d * (uv.y - 0.5) * 2.0 * w; gl_Position = projectionMatrix * vec4(v, 1.0); }`,
    fragmentShader: "varying vec2 vUv; varying float vK; uniform float uFade; void main() { float k = smoothstep(0.5, 0.1, abs(vUv.x - 0.5)) * (0.25 + 0.75 * vUv.y) * (1.0 - vK * vK); gl_FragColor = vec4(mix(vec3(1.0, 0.78, 0.42), vec3(1.0, 0.30, 0.05), vK) * k * 6.0 * uFade, 1.0); }" }), 7);
  add(scene, smoke.g, shader({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aFrom, aGo; uniform float uTime; varying vec2 vUv; varying float vK, vS; varying vec3 vPos;
    void main() { float a = uTime - aFrom.w, life = 3.2; vUv = uv * 2.0 - 1.0; vK = a / life; vS = fract(aFrom.w * 7.7 + aFrom.x); if (a < 0.0 || a > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 p = aFrom.xyz + aGo.xyz * (1.0 - exp(-a * 1.6)) / 1.6 + vec3(0.0, a * 0.25, 0.0); float s = aGo.w * (0.35 + 0.95 * sqrt(vK)), c = cos(vS * 6.0 + a * 0.3), n = sin(vS * 6.0 + a * 0.3); vPos = p; gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0) + vec4(mat2(c, n, -n, c) * vUv * s, 0.0, 0.0)); }`,
    fragmentShader: `varying vec2 vUv; varying float vK, vS; varying vec3 vPos; ${ROOM} void main() { float n = fbm(vUv * 1.7 + vS * 40.0) * 0.65 + fbm(vUv * 4.5 - vS * 17.0) * 0.35, a = smoothstep(1.0, 0.15, length(vUv)) * smoothstep(0.34, 0.72, n + 0.12) * smoothstep(0.0, 0.08, vK) * (1.0 - vK) * 0.42 * uFade; vec3 way; float b = beam(vPos, way); gl_FragColor = vec4((COOL * lit(vPos.z) * 0.16 + WARM * uKeyOn * 0.10 + b * 0.25) * (0.6 + 0.8 * n), a); }` }), 6);

  /* ---- The window ------------------------------------------------------------ */
  const RIM = 0.55, view = { h: 13.4, w: 24, far: 11.6 }, buffer = new THREE.Vector2();
  const quads = (g, list) => { const p = [], i = []; list.forEach(([x0, y0, x1, y1, z]) => { const k = p.length / 3; p.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); i.push(k, k + 1, k + 2, k, k + 2, k + 3); }); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); };
  const resize = () => {
    view.h = Math.max(13.4, 10.6 / env.aspect); view.w = view.h * env.aspect; view.far = 11.6 * Math.max(1, Math.min(1.35, view.h / 13.4));
    const hw = view.w / 2 - RIM, H = view.h - 2 * RIM, B = 0.13, T = 0.035; U.uRoom.value.x = hw; U.uRoom.value.y = H;
    const ring = (a, z) => [[-hw - a, -a, hw + a, 0, z], [-hw - a, H, hw + a, H + a, z], [-hw - a, 0, -hw, H, z], [hw, 0, hw + a, H, z]];
    quads(outline, ring(B, T)); quads(dark, [[-60, -40, 60, -B, 0], [-60, H + B, 60, 60, 0], [-60, -B, -hw - B, H + B, 0], [hw + B, -B, 60, H + B, 0]]);
    floor.scale.set(2 * hw + 2, 1, LEN + 1); floor.position.set(0, 0, -LEN / 2 - 0.5); for (const g of [gate, gate2]) { g.scale.set(2 * hw + 4, H + 3, 1); g.position.set(0, H / 2, -LEN); }
    renderer.getDrawingBufferSize(buffer); U.uBuffer.value.copy(buffer); glassy.setSize(Math.max(2, buffer.x >> 1), Math.max(2, buffer.y >> 1)); U.uFoot.value = view.h / (view.far * buffer.y);
    pieces.forEach((c, i) => { if (i < BODY) return; c.tp.set(c.bone === "wallL" ? hw : c.bone === "wallR" ? -hw : 0, c.bone === "roof" ? H : 0, 0); row(0, i, c.tp, 1000); row(4, i, c.tp, 1); });
  };

  /* ---- The story --------------------------------------------------------------- */
  const HOME = -3.0, CHANGE = [6.2, 13.8], BACK = [36.0, 42.0];
  const drive = {
    z: track([0.6, -80], [1.8, -64], [3.5, -28], [4.7, -7.5], [5.6, HOME]), x: track([3.5, 0], [4.7, 1.2], [5.6, 0.3]), yaw: track([3.5, 0], [4.6, 0.70], [5.8, 1.12]), pitch: track([4.0, 0], [4.9, 0.030], [5.7, -0.014], [6.2, 0]), roll: track([4.0, 0], [4.9, 0.035], [5.8, -0.018], [6.3, 0]),
    z2: track([43.2, HOME], [44.2, -0.6], [45.1, 6], [46.0, 22]), x2: track([44.0, 0], [44.8, 1.5], [45.4, 4.2], [46.0, 7]), yaw2: track([43.8, 0], [45.0, 0.22], [46.0, 0.16]), pitch2: track([43.0, 0], [43.6, -0.030], [44.3, -0.17], [45.2, -0.12], [45.9, 0.03]), hop: track([43.75, 0], [44.3, 0.55], [45.1, 2.1], [46, 3.1]), // over the sill and out
  };
  // The change is seen a little slower than it happens.
  const pace = track([0, 0], [6.8, 6.8], [9.0, 8.35], [13.8, 11.6], [16.0, 13.4], [17.2, 14.6], [52, 49.4]);
  // rise: 0 lying as the car, 1 standing. It draws its legs in, plants its hands, gets its feet under it, and straightens.
  const rise = track([6.7, 0], [8.7, 0.26], [10.0, 0.42], [13.2, 1], [35.8, 1], [38.4, 0.44], [39.8, 0.26], [41.6, 0]);
  const LIE = { hip: track([0, 0.95], [0.26, 1.70], [0.44, 2.35], [0.74, 4.2], [1, 5.45]), lean: track([0, 1.50], [0.26, 1.46], [0.44, 1.22], [0.74, 0.50], [1, 0.02]), back: track([0, -1.0], [0.4, -1.0], [0.74, -0.2], [1, 0]),
    foot: track([0, -5.2], [0.08, -5.0], [0.34, -2.3], [0.60, -0.7], [0.80, 0], [1, 0]), lift: track([0, 0.10], [0.14, 0.75], [0.32, 0.20], [0.37, 0], [1, 0]), toe: track([0, 1.2], [0.2, 0.9], [0.36, 0], [1, 0]),
    hand: track([0, 4.0], [0.26, 2.6], [0.50, 2.4], [0.86, 0.8], [1, 0.8]), wide: track([0, 0.9], [0.26, 1.9], [0.50, 2.0], [0.9, 3.35], [1, 3.35]), drop: track([0, 0.8], [0.24, 0.30], [0.50, 0.30], [0.86, 4.0], [1, 4.2]), flat: track([0.12, 0], [0.26, 1], [0.48, 1], [0.60, 0]) };
  const stoop = track([19.4, 0], [23.0, 1], [30.4, 1], [33.6, 0]), fore = track([19.2, 0], [22.8, 1.3], [30.4, 1.4], [33.2, 0]), twist = track([19.8, 0], [22.2, -0.10], [24.8, 0.30], [29.6, 0.28], [31.4, 0]);
  const reach = track([22.0, 0], [24.8, 1], [29.4, 1], [31.2, 0]), lean_on = track([20.8, 0], [22.7, 1], [30.4, 1], [31.8, 0]), curlR = track([22.0, 0.45], [23.8, 0.55], [25.4, 0.10], [27.2, 0.16], [28.6, 0.42], [30, 0.40]);
  const watch = track([12.6, 0], [14.0, 1], [35.6, 1], [36.6, 0]), eyeOn = track([13.7, 0], [13.8, 0.8], [13.92, 0.1], [14.1, 1], [36.2, 1], [36.6, 0]), headOn = track([0.7, 0], [0.8, 1], [6.8, 1], [8, 0], [41.8, 0], [42.1, 1.0], [42.3, 0.4], [42.5, 1.1]);
  const keyOn = track([5.0, 0.05], [7.4, 0.8], [13.5, 1], [42, 1], [45.6, 0.7]), frameOn = track([0.0, 0], [0.12, 0.9], [0.2, 0.15], [0.34, 1]);
  // Footfalls: [lift, plant, where].
  const STEPS = { L: [HOME + 0.55, [16.9, 18.1, 1.5], [31.8, 32.9, -1.4], [34.4, 35.4, HOME + 0.55]], R: [HOME - 0.55, [15.4, 16.6, -0.9], [33.1, 34.2, HOME - 0.55]] };
  const foot = (k, s) => { const [z0, ...list] = STEPS[k]; let z = z0, y = 0, pitch = 0; for (const [a, b, to] of list) { if (s >= b) z = to; else { if (s > a) { const u = (s - a) / (b - a), e = u * u * (3 - 2 * u); y = Math.sin(Math.PI * Math.pow(u, 0.85)) * (to === 1.5 ? 1.1 : 0.7); pitch = 0.42 * Math.sin(Math.PI * u) * (1 - u) * Math.sign(to - z) - 0.12 * Math.sin(Math.PI * u) * u; z = mix(z, to, e); } break; } } return { x: (k === "L" ? 1 : -1) * 1.45, y, z, pitch }; };
  const PLANTS = [...STEPS.L.slice(1), ...STEPS.R.slice(1)].map((p) => [p[1], p[2]]);
  const FLAT = aim([0, -1, 0], [0, 0, -1]);

  const fig = { t: 0, x: 0, z: 0, yaw: 0, hip: 0, lean: 0, twist: 0, sway: 0, roll: 0, watch: 0, look: V(), feet: {}, hands: { L: { p: V(), pole: V(), q: Q(), own: 0, curl: 0, live: 1 }, R: { p: V(), pole: V(), q: Q(), own: 0, curl: 0, live: 1 } } };
  const truck = { p: V(), q: Q() }, eye = V(), pa = V(), pb = V(), qa = Q(), qb = Q(), qt = Q(), out = V(), dirL = V(), spinner = Q(), tmp = V(), turned = Q(), palm = Q();
  const look = { bloom: 0.30, threshold: 1.0, exposure: 1.15, contrast: 1.14, saturation: 1.04, vignette: 0.18, grain: 0.012 };
  let opened = 0, seen = -9, rolled = 0, lastZ = 0, last = 0, due = 0, puff = 0;
  { const cam0 = new THREE.PerspectiveCamera(); await Promise.all([kit.compile(mirrored, cam0, glassy), kit.compile(casting, lampCam, shade)]); }

  return {
    scene, look, pixels: 2.2e6, extras: [mirrored, casting, shade, glassy], resize, fov: 60, maxHFov: 170,
    update(e, cam) {
      const t = e.t;
      if (t - seen > 1) { opened = t; last = 0; }
      seen = t;
      const s = pace((t - opened) % LOOP), step = s - last > 0 && s - last < 0.2; last = s;

      // The eye. The lens is skewed so that the window stays where the screen is.
      let shake = 0; for (const [at] of PLANTS) if (s > at) shake += Math.exp(-(s - at) * 7) * Math.sin((s - at) * 46) * 0.075; if (s > 42.4 && s < 46) shake += Math.sin(s * 71) * 0.010 * (s - 42.4);
      eye.set(e.mx * 2.6 + 0.35 * Math.sin(t * 0.23), Math.max(0.9, 2.7 - e.my * 1.5 + 0.12 * Math.sin(t * 0.31)) + shake, view.far);
      const n = 0.1 / eye.z, y0 = -RIM;
      cam.position.copy(eye); cam.quaternion.identity(); cam.projectionMatrix.makePerspective((-view.w / 2 - eye.x) * n, (view.w / 2 - eye.x) * n, (y0 + view.h - eye.y) * n, (y0 - eye.y) * n, 0.1, 160); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();

      // The car.
      const late = s > 30, z = late ? drive.z2(s) : drive.z(s), dz = z - lastZ, yaw = late ? drive.yaw2(s) : drive.yaw(s); lastZ = z; if (step) rolled += Math.abs(dz) / 0.76;
      truck.p.set(late ? drive.x2(s) : drive.x(s), 0.006 * Math.sin(t * 43) * (s > 42 || s < 6.2 ? 1 : 0) + drive.hop(s), z);
      truck.q.copy(turnY(yaw)).multiply(turnX(late ? drive.pitch2(s) : drive.pitch(s))).multiply(turnZ(late ? 0 : drive.roll(s)));

      // The figure: getting up, walking, leaning out.
      const u = late ? 1 - clamp((s - BACK[0]) / (BACK[1] - BACK[0])) : clamp((s - CHANGE[0]) / (CHANGE[1] - CHANGE[0])), w = rise(s);
      if (u > 0) {
        const bow = stoop(s); fig.t = t; fig.yaw = yaw * (1 - ease((w - 0.30) / 0.62)); turned.copy(turnY(fig.yaw)); const px = truck.p.x * (1 - ease(w)), spot = (x, y, dzz, out_) => out_.set(x, y, dzz).applyQuaternion(turned).add(tmp.set(px, 0, HOME));
        if (w < 1) for (const k of ["L", "R"]) { const side = k === "L" ? 1 : -1, f = spot(side * mix(0.75, 1.45, w), LIE.lift(w), LIE.foot(w) + side * 0.55 * w, out); fig.feet[k] = { x: f.x, y: f.y, z: f.z, pitch: LIE.toe(w) }; }
        else { fig.feet.L = foot("L", s); fig.feet.R = foot("R", s); }
        const { L: FL, R: FR } = fig.feet, up = FL.y - FR.y;
        spot(0, LIE.hip(w), LIE.back(w), out); fig.x = out.x - up * 0.22; fig.z = w < 1 ? out.z : (FL.z + FR.z) / 2 + fore(s);
        fig.hip = mix(out.y, 3.15, bow) + 0.03 * Math.sin(t * 1.1) * w - 0.035 * Math.abs(FL.z - FR.z) * (w < 1 ? 0 : 1); fig.lean = LIE.lean(w) + 0.05 * w + 1.15 * bow + 0.014 * Math.sin(t * 1.1 + 1) + (w < 1 ? 0 : 0.08 * (1 - bow) * clamp((s - 15) / 1) * clamp((35.7 - s) / 1)); fig.sway = -up * 0.05;
        fig.twist = twist(s) + (w < 1 ? -0.07 * w : (FL.z - FR.z) * -0.063 * (1 - reach(s))) + 0.02 * Math.sin(t * 0.7) * w; fig.look.set(eye.x + e.mx * 5, eye.y - e.my * 3, eye.z); fig.watch = watch(s) * 0.92;
        const swing = (w < 1 ? 0 : FL.z - FR.z) * 0.28 * (1 - lean_on(s)), flat = LIE.flat(w); palm.copy(turned).multiply(FLAT);
        for (const side of SIDES) {
          const h = fig.hands[side > 0 ? "L" : "R"]; if (w < 1) spot(side * LIE.wide(w), LIE.drop(w), LIE.hand(w), h.p); else h.p.set(side * 3.35, fig.hip - 1.20 - 0.4 * fig.lean, fig.z + 0.8 - side * swing + fig.lean * 1.2);
          h.pole.set(side * 0.7, 0.05 + 0.8 * flat, -1); h.q.copy(palm); h.own = flat; h.curl = mix(0.62, 0.12, flat); h.live = 1;
        }
        const a = lean_on(s), r = reach(s), HL = fig.hands.L, HR = fig.hands.R;
        if (a > 0) { HL.p.lerp(tmp.set(3.0, 0.42, 2.2), a); HL.p.y += Math.sin(Math.PI * a) * 0.9; HL.p.z += Math.sin(Math.PI * a) * 0.8; HL.q.copy(FLAT); HL.own = a; HL.curl = mix(0.42, 0.10, a); HL.live = 1 - 0.8 * a; }
        if (r > 0) { HR.p.lerp(tmp.set(-1.7 + e.mx * 0.7 + 0.10 * Math.sin(t * 0.8), 2.5 - e.my * 0.6 + 0.08 * Math.sin(t * 1.1), 7.7 + 0.25 * Math.sin(t * 0.6)), r); HR.pole.set(-1, -0.35, -0.4 - 0.6 * (1 - r)); aim([0.10 - e.mx * 0.15, 0.10, 1], [0.12, -0.80, -0.62], HR.q); HR.own = r; HR.curl = curlR(s); }
        poseFigure(fig);
      }

      // Every piece, on its way from the one to the other.
      for (let i = 0; i < BODY; i++) {
        const c = pieces[i], q = clamp(c.size === 0 ? (u - c.when * 0.5) / 0.20 : c.hid ? (u - 0.04 - c.when * 0.58) / 0.34 : (u - c.when * 0.68) / 0.30), k = ease(c.hid && c.size ? q * 1.9 : q), arc = Math.sin(Math.PI * q);
        let truckish = q < 0.5, size = c.size;
        if (q < 1) {
          pa.copy(c.tp).applyQuaternion(truck.q).add(truck.p); qa.copy(truck.q).multiply(c.tq);
          if (c.wheel) { if (c.front) qa.multiply(spinner.setFromAxisAngle(tmp.set(0, 1, 0), late ? 0.25 * ease((s - 41.8) / 0.8) * (1 - ease((s - 43) / 0.6)) : -0.5 * ease((s - 4) / 0.8) + 0.2 * ease((s - 5.6) / 0.5))); qa.multiply(spinner.setFromAxisAngle(tmp.set(1, 0, 0), rolled)); }
        }
        if (q > 0) { pb.copy(c.p).applyQuaternion(c.b.q).add(c.b.p); qb.copy(c.b.q).multiply(c.q); }
        if (q <= 0) { size = c.ts; } else if (q >= 1) { pa.copy(pb); qa.copy(qb); } else {
          pa.lerp(pb, k); qa.slerp(qb, k); size = mix(c.ts, c.size, c.hid ? ease(q * 2.4) : c.size === 0 ? ease(q * 1.3 - 0.3) : k);
          const force = arc * c.swing * (c.size === 0 ? 0.10 : c.hid ? 0.10 : 0.42); out.set(pa.x - fig.x, (pa.y - fig.hip) * 0.4, pa.z - fig.z); out.normalize(); pa.addScaledVector(out, force); if (!c.hid && c.size) qa.multiply(qt.setFromAxisAngle(c.axis, force * 0.8)); pa.y = Math.max(pa.y, 0.25);
          if (step && due <= 0 && rnd() < 0.10) { due = 0.012; sparks.throw_(pa, t, tmp.set(pick(-3, 3), pick(0.5, 5), pick(-2, 4)), pick(0.4, 1.1)); }
        }
        c.w ??= { p: V(), q: Q() }; c.w.p.copy(pa); c.w.q.copy(qa);
        row(0, i, pa, Math.round(size * 1000) + q * 0.999); row(1, i, qa, qa.w - (truckish ? 16 : 0));
      }
      due -= e.dt; tPose.needsUpdate = true;

      // Lights.
      const pos = flareAt.array, on = headOn(s); dirL.set(0, 0, 1).applyQuaternion(truck.q); U.uLampD.value.copy(dirL); U.uHead.value = on; U.uHeat.value = Math.sin(Math.PI * u);
      SIDES.forEach((side, k) => { const p = U.uLampP.value[k].set(side * 1.0, 0.72, 4.5).applyQuaternion(truck.q).add(truck.p), toEye = Math.max(0, tmp.subVectors(eye, p).normalize().dot(dirL)); pos.set([p.x, p.y, p.z, on * Math.pow(toEye, 7) * 0.8], k * 4); });
      const H = bone("head"), hp = tmp.set(0, 0.80, 0.44).applyQuaternion(H.q).add(H.p); U.uEye.value = eyeOn(s) * (0.92 + 0.08 * Math.sin(t * 7)); pos.set([hp.x, hp.y, hp.z, U.uEye.value * 0.10], 8); flareAt.needsUpdate = true;
      U.uKeyOn.value = keyOn(s) * (1 - 0.25 * e.night); U.uFrame.value = frameOn(s) * (1 - Math.min(0.35, Math.abs(shake) * 4)); U.uRoom.value.w = late ? 10 : s < 5.4 ? z + 2 : 10; U.uFade.value = 1 - ease((s - 46.6) / 1.2);

      // Smoke under the wheels, dust under the feet.
      puff -= e.dt;
      if (step && puff <= 0 && ((s > 3.9 && s < 5.8) || (s > 43 && s < 44.8))) { puff = 0.045; const w = tmp.set(pick(0, 1) < 0.5 ? -1.2 : 1.2, 0.25, pick(-3.4, -2.2)).applyQuaternion(truck.q).add(truck.p); smoke.throw_(w, t, V(pick(-1.6, 1.6), pick(0.1, 0.8), pick(-1.5, 0.5)), pick(0.9, 1.8)); }
      if (step) for (const [at, zz] of PLANTS) if (s >= at && s - e.dt * 1.01 < at) for (let i = 0; i < (many ? 9 : 5); i++) { const x = (STEPS.L.some((q) => q[2] === zz && q[1] === at) ? 1 : -1) * 1.45; smoke.throw_(V(x + pick(-0.7, 0.7), 0.15, zz + pick(-0.6, 1.2)), t, V(pick(-2.2, 2.2), pick(0.05, 0.5), pick(-1, 2.0)), pick(0.6, 1.2)); if (many) for (let j = 0; j < 3; j++) sparks.throw_(V(x + pick(-0.5, 0.5), 0.08, zz + pick(-0.5, 1.2)), t, V(pick(-4, 4), pick(0.5, 3), pick(-2, 4)), pick(0.25, 0.6)); }

      // The shadows, and what the wet floor sees.
      lampCam.position.set(0, 4.5, -2.5).addScaledVector(toKey, 30); lampCam.lookAt(0, 4.5, -2.5); lampCam.updateMatrixWorld();
      shadowOf.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(lampCam.projectionMatrix).multiply(lampCam.matrixWorldInverse);
      const was = renderer.getRenderTarget(); renderer.setRenderTarget(shade); renderer.render(casting, lampCam); renderer.setRenderTarget(glassy); renderer.render(mirrored, cam); renderer.setRenderTarget(was);
    },
  };
}
