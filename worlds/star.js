/**
 * Star: hanging just above the surface of a sun. The photosphere boils, sunspots drag the plasma
 * into whorls, loops of glowing gas stand on the magnetic field between them, and every so often
 * one of those fields snaps and throws a flare off the star. A planet drifts by for scale.
 */
const R = 10;
const CENTER = [-5.4, -5.0, -17];

export default async function buildStar(kit) {
  const { THREE, env, bake, shader } = kit;
  const scene = new THREE.Scene();
  const threads = await kit.threads();

  // Tiling plasma: granules, whorled fibrils, broad swells, and the network between big cells.
  const plasma = await bake(/* glsl */ `varying vec2 vUv;
    float lat(vec2 p, float per) {
      vec2 i = floor(p), f = fract(p), a = mod(i, per), b = mod(i + 1.0, per);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash12(a), hash12(vec2(b.x, a.y)), f.x), mix(hash12(vec2(a.x, b.y)), hash12(b), f.x), f.y);
    }
    float cloud(vec2 uv, float per, float seed) {
      float a = 0.5, s = 0.0;
      for (int i = 0; i < 5; i++) { s += a * lat(uv * per + seed, per); per *= 2.0; seed += 13.7; a *= 0.5; }
      return s / 0.97;
    }
    vec2 cells(vec2 uv, float per, float seed) {
      vec2 p = uv * per, i = floor(p), f = p - i; float a = 9.0, b = 9.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(x, y), c = mod(i + o, per) + seed;
        float d = length(o + 0.12 + 0.76 * vec2(hash12(c), hash12(c + 57.0)) - f);
        if (d < a) { b = a; a = d; } else b = min(b, d);
      }
      return vec2(a, b);
    }
    void main() {
      vec2 w = vec2(cloud(vUv, 5.0, 3.0), cloud(vUv, 5.0, 47.0)) - 0.5, w2 = vec2(cloud(vUv + w * 0.2, 14.0, 21.0), cloud(vUv + w * 0.2, 14.0, 83.0)) - 0.5;
      vec2 g = cells(vUv + w2 * 0.022, 34.0, 0.0), n = cells(vUv + w * 0.10 + w2 * 0.03, 7.0, 31.0);
      float gran = smoothstep(0.02, 0.34, g.y - g.x) * (0.72 + 0.28 * smoothstep(0.6, 0.0, g.x));
      vec2 q = vUv + w * 0.26 + w2 * 0.09;
      float fib = 0.0, a = 0.6, per = 16.0;
      for (int i = 0; i < 4; i++) { float v = 1.0 - abs(2.0 * lat(q * per + float(i) * 7.3, per) - 1.0); fib += a * v * v; per *= 2.0; a *= 0.55; }
      gl_FragColor = vec4(gran, fib * 0.78, smoothstep(0.22, 0.78, cloud(vUv + w * 0.15, 6.0, 9.0)), 1.0 - smoothstep(0.0, 0.26, n.y - n.x));
    }`, 1024, 1024, { type: THREE.UnsignedByteType, wrapT: true, tiles: 4 });

  /* ---- Magnetic map ------------------------------------------------------ */
  // Active regions are placed as the camera sees them: right, up, and toward the viewer.
  const center = new THREE.Vector3(...CENTER);
  const fwd = center.clone().negate().normalize(), right = new THREE.Vector3(0, 1, 0).cross(fwd).normalize(), up = fwd.clone().cross(right);
  const dir = (x, y) => right.clone().multiplyScalar(x).addScaledVector(up, y).addScaledVector(fwd, Math.sqrt(Math.max(1 - x * x - y * y, 0))).normalize();
  const REGIONS = [
    { a: [0.30, 0.44], b: [0.47, 0.35], ra: 0.105, rb: 0.085, tall: 1.0, loops: 190, tint: 0 },
    { a: [-0.32, 0.24], b: [-0.15, 0.17], ra: 0.080, rb: 0.060, tall: 1.0, loops: 120, tint: 0 },
    { a: [0.60, 0.755], b: [0.78, 0.585], ra: 0.050, rb: 0.060, tall: 1.25, loops: 190, tint: 0.5 },
    { a: [0.92, 0.30], b: [0.95, -0.02], ra: 0.040, rb: 0.040, tall: 1.5, loops: 210, tint: 1 },
    { a: [0.10, 0.94], b: [-0.20, 0.965], ra: 0.030, rb: 0.030, tall: 1.2, loops: 150, tint: 1 },
  ].map((r) => ({ ...r, a: dir(...r.a), b: dir(...r.b) }));
  const spots = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const r of REGIONS) {
    spots.push(new THREE.Vector4(r.a.x, r.a.y, r.a.z, r.ra), new THREE.Vector4(r.b.x, r.b.y, r.b.z, r.rb));
    if (r.ra < 0.055) continue;
    for (let i = 0; i < 3; i++) {
      const p = r.a.clone().lerp(r.b, 0.15 + rnd() * 1.1).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.22)).normalize();
      spots.push(new THREE.Vector4(p.x, p.y, p.z, 0.014 + rnd() * 0.024));
    }
  }
  const regionMid = REGIONS.map((r) => { const m = r.a.clone().add(r.b).normalize(); return new THREE.Vector4(m.x, m.y, m.z, r.a.angleTo(r.b)); });
  // x: which region, y: seconds since it went off, z: strength
  const flare = { value: new THREE.Vector4(0, 99, 0, 0) };
  const shared = { uFlare: flare, tThreads: { value: threads }, uCenter: { value: center } };

  const star = new THREE.Group();
  star.position.copy(center);
  scene.add(star);

  const TONE = /* glsl */ `
    vec3 tone(float h, float cold) {
      vec3 c = mix(vec3(0.022, 0.002, 0.0), vec3(0.42, 0.048, 0.002), smoothstep(0.0, 0.34, h));
      c = mix(c, vec3(1.02, 0.27, 0.012), smoothstep(0.26, 0.66, h));
      c = mix(c, vec3(1.60, 0.80, 0.14), smoothstep(0.62, 1.02, h));
      c = mix(c, vec3(2.60, 2.15, 1.45), smoothstep(1.0, 1.70, h));
      // Snow weather trades this star for a hotter, blue-white one.
      vec3 b = mix(vec3(0.004, 0.014, 0.060), vec3(0.05, 0.22, 0.75), smoothstep(0.0, 0.40, h));
      b = mix(b, vec3(0.30, 0.68, 1.30), smoothstep(0.36, 0.78, h));
      b = mix(b, vec3(1.70, 2.10, 2.70), smoothstep(0.78, 1.60, h));
      return mix(c, b, cold);
    }`;

  /* ---- Photosphere -------------------------------------------------------- */
  const surface = new THREE.Mesh(new THREE.SphereGeometry(R, 192, 128), shader({
    uniforms: { ...shared, tPlasma: { value: plasma }, uSpots: { value: spots }, uMid: { value: regionMid } },
    vertexShader: "varying vec3 vP, vN, vW; void main() { vP = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      uniform sampler2D tPlasma, tThreads; uniform vec4 uSpots[${spots.length}], uMid[${REGIONS.length}], uFlare;
      uniform float uTime, uSnow, uRain, uNight, uFlash;
      varying vec3 vP, vN, vW;
      ${TONE}
      // The plasma map on all three axes of the sphere, blended where they meet.
      vec4 around(vec3 p, vec3 px, vec3 py, vec3 w, float s, vec2 o) {
        return textureGrad(tPlasma, p.yz * s + o, px.yz * s, py.yz * s) * w.x
             + textureGrad(tPlasma, p.zx * s + o.yx + 0.31, px.zx * s, py.zx * s) * w.y
             + textureGrad(tPlasma, p.xy * s - o + 0.67, px.xy * s, py.xy * s) * w.z;
      }
      // A pattern that keeps changing: copies drift and hand over to new ones before they wear out.
      vec4 boil(vec3 p, vec3 px, vec3 py, vec3 w, float s, float life, vec2 drift) {
        vec4 sum = vec4(0.0);
        for (int i = 0; i < 2; i++) {
          float c = uTime / life + float(i) * 0.5, k = fract(c), n = floor(c) + float(i) * 37.0;
          sum += around(p, px, py, w, s * (1.0 + 0.10 * k), vec2(hash12(vec2(n, 3.0)), hash12(vec2(n, 8.0))) + drift * (k - 0.5)) * (1.0 - abs(2.0 * k - 1.0));
        }
        return sum;
      }
      void main() {
        vec3 p0 = normalize(vP), p = p0, v = normalize(cameraPosition - vW);
        float mu = max(dot(normalize(vN), v), 0.0);

        // Plasma is wound up around each active region.
        float active_ = 0.0;
        for (int i = 0; i < ${REGIONS.length}; i++) {
          vec3 m = uMid[i].xyz; float d = distance(p0, m) / max(uMid[i].w, 0.12), g = exp(-d * d * 1.1), a = g * (mod(float(i), 2.0) * 2.0 - 1.0) * 1.5;
          p = p * cos(a) + cross(m, p) * sin(a) + m * dot(m, p) * (1.0 - cos(a));
          active_ = max(active_, g);
        }
        vec3 px = dFdx(p), py = dFdy(p), w = pow(abs(p), vec3(5.0));
        w /= w.x + w.y + w.z;

        vec4 big = boil(p, px, py, w, 0.62, 60.0, vec2(0.05, 0.03));
        vec4 mid = boil(p + (big.rgb - 0.5) * 0.05, px, py, w, 1.9, 26.0, vec2(0.10, -0.06));
        vec4 fine = boil(p + (mid.gbr - 0.5) * 0.012, px, py, w, 7.4, 9.0, vec2(0.05, 0.04));
        float heat = 0.03 + 0.24 * big.b + 0.34 * mid.g * (0.35 + big.b) + 0.13 * (fine.r - 0.45) + 0.20 * (fine.g - 0.4);
        heat += 0.12 * mid.a * (0.3 + fine.g) + 0.10 * (mid.r - 0.5);
        // Long dark filaments, and bright plage around the active regions.
        heat *= 1.0 - 0.72 * smoothstep(0.58, 0.84, big.g) * (1.0 - active_);
        heat += active_ * active_ * (0.03 + 0.50 * mid.g * mid.g + 0.30 * smoothstep(0.45, 0.9, fine.g));

        for (int i = 0; i < ${spots.length}; i++) {
          vec4 s = uSpots[i];
          float d = distance(p0, s.xyz) / s.w;
          if (d > 2.4) continue;
          vec3 t1 = normalize(cross(s.xyz, vec3(0.3, 1.0, 0.1))), t2 = cross(s.xyz, t1), o = p0 - s.xyz;
          float az = atan(dot(o, t2), dot(o, t1)) / 6.2831853, lod = log2(max(length(fwidth(p0)) / s.w * 200.0 / max(d, 0.25), 1.0));
          // Penumbra: bright threads that stream outward from a dark core with a ragged edge.
          vec4 f = textureLod(tThreads, vec2(d * 0.16 - uTime * 0.006 + float(i) * 0.37, az + 0.06 * d), lod);
          float ray = clamp(f.g * 0.55 + f.b * 0.70, 0.0, 1.2), e = d + (f.r - 0.5) * 0.30 + (ray - 0.5) * 0.20;
          float pen = 1.0 - smoothstep(0.86, 1.12, e), umb = 1.0 - smoothstep(0.34, 0.52, e);
          heat = mix(heat, 0.10 + 0.52 * ray * (0.45 + 0.55 * d), pen * 0.95);
          heat = mix(heat, 0.0 + 0.04 * fine.r, umb);
          heat += 0.30 * exp(-pow((d - 1.28) * 3.4, 2.0)) * (0.3 + fine.g) * (1.0 - pen);
        }

        // The flare: two white-hot ribbons, then a wave that crosses the whole surface.
        vec4 fm = uMid[int(uFlare.x)];
        float fd = distance(p0, fm.xyz), age = uFlare.y, wave = age * 0.085;
        float ribbons = exp(-pow(fd / (fm.w * (0.32 + 0.05 * age)), 2.0)) * smoothstep(0.35, 0.85, mid.g + 0.35 * fine.g);
        heat += uFlare.z * (2.6 * ribbons + 0.45 * exp(-fd * 3.5));
        heat += 0.55 * exp(-pow((fd - wave) / (0.018 + 0.012 * age), 2.0)) * exp(-age * 0.28) * (0.4 + mid.g) * step(age, 20.0);

        // The edge is seen through cooler, higher gas; its fringe glows.
        float limb = pow(1.0 - mu, 2.2);
        heat *= 1.0 - 0.42 * limb;
        vec3 col = tone(heat, uSnow) * (1.0 - 0.30 * limb);
        col += mix(vec3(1.0, 0.22, 0.015), vec3(0.25, 0.55, 1.2), uSnow) * pow(1.0 - mu, 7.0) * 1.2;
        gl_FragColor = vec4(col * (0.86 - 0.26 * uNight), 1.0);
      }`,
  }));
  star.add(surface);

  /* ---- Corona, fringe of spicules, and distant stars ----------------------- */
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    depthTest: false, depthWrite: false, uniforms: shared,
    vertexShader: "varying vec3 vRay; void main() { vRay = transpose(mat3(viewMatrix)) * vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0); gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D tThreads; uniform vec3 uCenter; uniform vec4 uFlare; uniform float uTime, uWind, uSnow, uRain, uNight;
      varying vec3 vRay;
      vec4 rays(float a, float l, vec4 g, float n, float along, float flow, float seed) {
        g.xz /= 6.2831853;
        return textureGrad(tThreads, vec2(l * along - flow + seed, a / 6.2831853 * n + seed * 1.7), vec2(g.y * along, g.x * n), vec2(g.w * along, g.z * n));
      }
      void main() {
        vec3 rd = normalize(vRay), oc = uCenter - cameraPosition, ax = normalize(oc);
        vec3 q3 = cross(ax, rd), sx = normalize(cross(vec3(0.0, 1.0, 0.0), ax)), sy = cross(ax, sx);
        vec3 pd = rd * dot(oc, rd) - oc;
        vec2 q = vec2(dot(pd, sx), dot(pd, sy));
        float r = length(pd) / ${R.toFixed(1)}, a = atan(q.y, q.x), l = log(max(r, 0.5)), h = max(r - 1.0, 0.0);
        vec2 qx = dFdx(q), qy = dFdy(q);
        vec4 g = vec4(q.x * qx.y - q.y * qx.x, dot(q, qx), q.x * qy.y - q.y * qy.x, dot(q, qy)) / max(dot(q, q), 1e-4);
        float flow = uTime * 0.012 + uWind * 0.05;
        vec4 r0 = rays(a + 0.04 * sin(l * 9.0 + uTime * 0.05), l, g, 1.0, 0.22, flow, 0.10), r1 = rays(a, l, g, 2.0, 0.34, flow * 1.7, 0.63);
        float lobes = 0.35 + 1.1 * r0.r * r0.r, thread = r0.g * 0.6 + r1.g * 0.45 + r1.b * 0.25;
        vec3 warm = mix(vec3(1.0, 0.44, 0.09), vec3(0.40, 0.66, 1.15), uSnow), pale = mix(vec3(1.0, 0.66, 0.30), vec3(0.75, 0.88, 1.1), uSnow);
        vec3 col = warm * vec3(1.0, 0.62, 0.42) * (0.46 * exp(-h * 16.0) + 0.032 * exp(-h * 4.5)) * (0.55 + 0.7 * thread);
        col += mix(warm, pale, 0.35) * lobes * lobes * thread * thread * (0.16 * exp(-h * 4.2) + 0.006 * exp(-h * 1.0));
        // Spicules: a burning lawn along the edge.
        vec4 s = rays(a, l, g, 5.0, 2.6, uTime * 0.03, 0.27);
        float blade = 0.004 + 0.020 * s.b * (0.4 + s.r) + 0.010 * r1.g;
        col += mix(vec3(1.3, 0.46, 0.03), vec3(0.4, 0.8, 1.7), uSnow) * smoothstep(blade, blade * 0.2, h);
        col *= 1.0 + uFlare.z * 0.45 + uRain * 0.25;
        // Stars, drowned in light close to the limb.
        vec3 f = abs(rd), c = rd / max(f.x, max(f.y, f.z)) * 90.0, id = floor(c + 0.5);
        float pick = hash13(id + 11.0), mag = pow(hash13(id + 71.0), 8.0);
        float dist = length(cross(rd, normalize(id + 0.6 * (vec3(hash13(id + 5.0), hash13(id + 9.0), hash13(id + 3.0)) - 0.5)))) / max(length(fwidth(rd)), 1e-5);
        col += step(pick, 0.10) * exp(-dist * dist * 1.6) * (0.12 + 2.4 * mag) * smoothstep(0.12, 0.7, h) * vec3(0.9, 0.95, 1.0);
        col += vec3(0.002, 0.0014, 0.0036);
        gl_FragColor = vec4(col * (1.0 - 0.2 * uNight), 1.0);
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  /* ---- Loops of plasma on the magnetic field ------------------------------- */
  const total = REGIONS.reduce((n, r) => n + (env.mobile ? r.loops >> 1 : r.loops), 0), SEG = 56;
  const ribbon = new THREE.InstancedBufferGeometry();
  const rp = [], ri = [];
  for (let i = 0; i <= SEG; i++) rp.push(i / SEG, -1, 0, i / SEG, 1, 0);
  for (let i = 0; i < SEG; i++) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  ribbon.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3));
  ribbon.setIndex(ri);
  const footA = new Float32Array(total * 3), footB = new Float32Array(total * 3), info = new Float32Array(total * 4), extra = new Float32Array(total * 2);
  let n = 0;
  REGIONS.forEach((reg, k) => {
    const count = env.mobile ? reg.loops >> 1 : reg.loops, sep = reg.a.angleTo(reg.b);
    for (let i = 0; i < count; i++, n++) {
      // Strands fan out: outer ones start farther from the other pole and arch higher.
      const f = Math.pow(rnd(), 0.8), j = () => (rnd() - 0.5) * sep * (0.10 + 0.34 * f);
      const axis = reg.b.clone().sub(reg.a);
      const a = reg.a.clone().addScaledVector(axis, 0.34 - 0.62 * f).add(new THREE.Vector3(j(), j(), j())).normalize();
      const b = reg.b.clone().addScaledVector(axis, -0.34 + 0.62 * f).add(new THREE.Vector3(j(), j(), j())).normalize();
      a.toArray(footA, n * 3);
      b.toArray(footB, n * 3);
      info.set([a.distanceTo(b) * R * 0.62 * reg.tall * (0.80 + 0.45 * rnd()), (rnd() - 0.5) * (0.35 + 0.5 * f), rnd(), k], n * 4);
      extra.set([rnd(), reg.tint], n * 2);
    }
  });
  ribbon.setAttribute("aA", new THREE.InstancedBufferAttribute(footA, 3));
  ribbon.setAttribute("aB", new THREE.InstancedBufferAttribute(footB, 3));
  ribbon.setAttribute("aInfo", new THREE.InstancedBufferAttribute(info, 4));
  ribbon.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extra, 2));
  ribbon.instanceCount = total;
  const loops = new THREE.Mesh(ribbon, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: /* glsl */ `attribute vec3 aA, aB; attribute vec4 aInfo; attribute vec2 aExtra;
      uniform float uTime, uPx, uRain; uniform vec4 uFlare; varying vec2 vS; varying vec4 vI; varying float vHot, vFade;
      vec3 field(float s, float lift) {
        float a = s * 3.14159265, y = sin(a), x = 0.5 - 0.5 * cos(a);
        vec3 base = normalize(mix(aA, aB, x)), out_ = normalize(aA + aB), side = normalize(cross(aB - aA, out_));
        float sway = 0.05 * sin(uTime * 0.23 + aInfo.z * 40.0) + 0.02 * sin(uTime * 0.7 + aInfo.z * 90.0 + s * 5.0);
        return base * ${(R * 0.999).toFixed(3)} + (out_ + side * (aInfo.y + sway * y)) * y * aInfo.x * lift;
      }
      void main() {
        float mine = step(abs(uFlare.x - aInfo.w), 0.5), age = uFlare.y;
        // A region that goes off swells, tears loose, and grows back.
        float gone = mine * smoothstep(4.0, 9.0, age) * (1.0 - smoothstep(13.0, 19.0, age));
        float swell = mine * (1.0 - exp(-age * 0.42)) * (1.0 - step(13.0, age));
        float lift = (1.0 + swell * (0.35 + 1.7 * aExtra.x * aExtra.x)) * (0.94 + 0.08 * sin(uTime * 0.11 + aInfo.z * 20.0));
        float s = position.x;
        vec3 p = (modelMatrix * vec4(field(s, lift), 1.0)).xyz, q = (modelMatrix * vec4(field(s + 0.01, lift), 1.0)).xyz;
        float d = distance(cameraPosition, p), wide = max(0.010 + 0.022 * aExtra.x * aExtra.x + 0.03 * aExtra.y * aInfo.z, 1.1 * d / uPx);
        p += normalize(cross(q - p, cameraPosition - p)) * position.y * wide;
        vS = vec2(s, position.y); vI = vec4(aInfo.z, aExtra, aInfo.x);
        vHot = mine * uFlare.z; vFade = (1.0 - gone) * (1.0 + 0.5 * uRain);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `uniform float uTime, uSnow; varying vec2 vS; varying vec4 vI; varying float vHot, vFade;
      void main() {
        // Knots of gas condense near the top and rain down both legs.
        float q = abs(vS.x - 0.5) * 2.0, run = q * q * 3.0 + q;
        float knots = vnoise(vec2(run * 3.2 - uTime * (0.10 + 0.16 * vI.x), vI.x * 91.0)), beads = vnoise(vec2(run * 13.0 - uTime * (0.5 + 0.5 * vI.y), vI.x * 53.0));
        float glow = 0.14 + 0.95 * smoothstep(0.35, 0.85, knots) + 0.8 * pow(beads, 5.0);
        glow *= (0.45 + 0.75 * q * q) * smoothstep(0.0, 0.03, vS.x) * smoothstep(1.0, 0.97, vS.x);
        glow *= 0.25 + 1.1 * vI.y * vI.y;
        glow *= mix(0.45 + 0.55 * smoothstep(0.02, 0.22, min(vS.x, 1.0 - vS.x)), 1.0, vI.z); // dimmer over the spots they stand on
        float edge = 1.0 - vS.y * vS.y;
        vec3 c = mix(vec3(1.0, 0.50, 0.10), vec3(1.0, 0.30, 0.020), vI.z);
        c.g *= 0.62 + 0.38 * smoothstep(0.05, 0.6, glow * edge); // faint strands are red, not olive
        c = mix(c, vec3(0.45, 0.72, 1.3), uSnow);
        c = mix(c, vec3(1.6, 1.35, 1.0), min(vHot, 1.0) * 0.8);
        gl_FragColor = vec4(c * glow * edge * vFade * (0.62 + 3.4 * vHot), 1.0);
      }`,
  }));
  loops.frustumCulled = false;
  star.add(loops);

  /* ---- What a flare throws out ----------------------------------------------- */
  const J = env.mobile ? 420 : 1300, jet = new THREE.InstancedBufferGeometry();
  jet.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  jet.setIndex([0, 1, 2, 0, 2, 3]);
  jet.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: J * 4 }, rnd), 4));
  jet.instanceCount = J;
  const ejecta = new THREE.Mesh(jet, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uMid: { value: regionMid } },
    vertexShader: /* glsl */ `attribute vec4 aSeed; uniform vec4 uFlare, uMid[${REGIONS.length}]; uniform float uPx; varying vec2 vP; varying float vA, vH;
      vec3 path(vec3 n, vec3 d, float t) {
        // Fast at first, then the slow part falls back while the rest gets away.
        float sp = 0.5 + 3.6 * aSeed.w * aSeed.w;
        return n * ${R.toFixed(1)} + d * sp * (t + 0.9 * (1.0 - exp(-t * 1.6))) - n * 0.13 * t * t * (1.0 - smoothstep(0.35, 0.6, aSeed.w));
      }
      void main() {
        vec4 m = uMid[int(uFlare.x)];
        vec3 n = m.xyz, t1 = normalize(cross(n, vec3(0.2, 1.0, 0.3))), t2 = cross(n, t1);
        float az = aSeed.x * 6.2831853, open = 0.15 + 0.75 * aSeed.y * aSeed.y;
        vec3 d = normalize(n + (t1 * cos(az) + t2 * sin(az)) * open);
        vec3 foot = normalize(n + (t1 * cos(az) + t2 * sin(az)) * m.w * 0.45 * aSeed.z);
        float t = max(uFlare.y - aSeed.z * 1.6, 0.0);
        vec3 p = (modelMatrix * vec4(path(foot, d, t), 1.0)).xyz, q = (modelMatrix * vec4(path(foot, d, t + 0.10 + 0.05 * t), 1.0)).xyz;
        vec3 along = q - p; float dist = distance(cameraPosition, p), wide = max(0.006 + 0.012 * aSeed.y, 1.1 * dist / uPx);
        vP = position.xy; vH = exp(-t * 0.5);
        vA = step(0.001, t) * exp(-t * (0.16 + 0.35 * aSeed.x)) * (0.25 + 1.4 * pow(aSeed.y, 3.0)) * smoothstep(2.5, 9.0, dist) * uFlare.w;
        p += along * position.x + normalize(cross(along, cameraPosition - p)) * position.y * wide;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `uniform float uSnow; varying vec2 vP; varying float vA, vH;
      void main() { float y = vP.y / max(sqrt(vP.x) * smoothstep(1.0, 0.80, vP.x), 0.02), body = vP.x * vP.x * max(1.0 - y * y, 0.0);
        gl_FragColor = vec4(mix(mix(vec3(1.0, 0.36, 0.03), vec3(0.3, 0.6, 1.2), uSnow), vec3(1.5, 1.1, 0.60), vH) * vA * body * 2.6, 1.0); }`,
  }));
  ejecta.frustumCulled = false;
  star.add(ejecta);

  // The flash itself.
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform vec4 uFlare; uniform float uSnow; varying vec2 vUv;
      void main() {
        float r = length(vUv), a = atan(vUv.y, vUv.x), edge = smoothstep(1.0, 0.2, r);
        float g = 0.020 / (r * r * 14.0 + 0.012) + exp(-abs(vUv.y) * 90.0) * exp(-abs(vUv.x) * 4.0) * 0.8 + pow(abs(cos(a * 2.0 + 0.6)), 60.0) * exp(-r * 6.0) * 0.30;
        gl_FragColor = vec4(mix(vec3(1.0, 0.74, 0.46), vec3(0.6, 0.8, 1.2), uSnow) * g * edge * uFlare.z, 1.0);
      }`,
  }));
  scene.add(flash);

  /* ---- A planet, for scale ---------------------------------------------------- */
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), shader({
    uniforms: shared,
    vertexShader: "varying vec3 vN, vW, vO; void main() { vO = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `uniform vec3 uCenter; uniform float uSnow; uniform vec4 uFlare; varying vec3 vN, vW, vO;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), l = normalize(uCenter - vW);
        float lit = smoothstep(-0.25, 0.7, dot(n, l)), rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 sun = mix(vec3(1.0, 0.52, 0.22), vec3(0.6, 0.8, 1.2), uSnow);
        vec3 rock = mix(vec3(0.02, 0.014, 0.012), vec3(0.06, 0.04, 0.03), fbm3(vO * vec3(2.0, 7.0, 2.0) + fbm3(vO * 3.0)));
        gl_FragColor = vec4(rock * sun * lit * 0.4 + sun * rim * lit * lit * 0.8 * (1.0 + uFlare.z) + vec3(0.001), 1.0);
      }`,
  }));
  scene.add(planet);

  const look = { bloom: 0.20, threshold: 1.10, exposure: 1.0, contrast: 1.08, saturation: 1.04, vignette: 0.30, grain: 0.010, edge: 0.12 };
  const order = [0, 2, 3, 1, 4], home = new THREE.Vector3(), at = new THREE.Vector3();
  let next = 5, step = 0;

  return {
    scene, look, pixels: 1.9e6, fov: 46, maxHFov: 100,
    update(e, cam) {
      const t = e.t, portrait = e.aspect < 0.9, f = flare.value;
      f.y += e.dt;
      next -= e.dt * (1 + e.rain * 1.6);
      if (next < 0) {
        f.set(order[step++ % order.length], 0, 0, 1);
        next = 21 + Math.random() * 6;
      }
      // Up in half a second, down over several, with a flicker on the way.
      f.z = Math.min(1, f.y / 0.5) * Math.exp(-Math.max(f.y - 0.5, 0) * 0.42) * (1 + 0.12 * Math.sin(f.y * 23) * Math.exp(-f.y)) * (f.w ? 1 + 0.4 * e.flash : 0);
      look.exposure = 1 + 0.16 * f.z;

      star.rotation.y = 0.10 * Math.sin(t * 0.021);
      home.set(portrait ? 1.6 : 0, portrait ? -2.2 : 0, portrait ? 4 : 0);
      cam.position.set(home.x + e.mx * 0.9 + 0.5 * Math.sin(t * 0.037), home.y - e.my * 0.6 + 0.35 * Math.sin(t * 0.029), home.z + 0.7 * Math.sin(t * 0.023));
      cam.lookAt(portrait ? -2.0 : e.mx * 0.7, -0.4 - e.my * 0.5, -17);
      cam.rotateZ(-0.06 + 0.015 * Math.sin(t * 0.031));

      const m = regionMid[f.x];
      flash.position.copy(at.set(m.x, m.y, m.z).multiplyScalar(R * 1.03).applyEuler(star.rotation).add(center));
      flash.quaternion.copy(cam.quaternion);
      flash.scale.setScalar(26);
      flash.visible = f.z > 0.004;
      ejecta.visible = f.w > 0 && f.y < 20;

      const u = ((t + 60) / 210) % 1;
      planet.position.set(-7.5 + u * 15, 1.9 - u * 2.6, -9.5);
      planet.rotation.y = t * 0.05;
      planet.scale.setScalar(portrait ? 0.14 : 0.20);
    },
  };
}
