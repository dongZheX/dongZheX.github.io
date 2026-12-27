/**
 * Kun. "In the northern darkness there is a fish, and its name is Kun. The Kun is so huge I
 * don't know how many thousand li he measures. He changes and becomes a bird whose name is Peng."
 * (Zhuangzi, Free and Easy Wandering)
 *
 * One take, about a hundred seconds: a small boat with a lamp on a sea like a mirror; something
 * vast and lit from within passes underneath; it breaches, climbs across the moon and is gone.
 * Then it comes back, close, and all eighty metres of it go over our heads and put out the moon. What it leaves behind
 * drifts down like embers. Then the sea is still. (What it becomes after that is left to the reader.)
 *
 * The fish is a mesh bent along a path, written as a function in the shader, so that its skin, the
 * light on it, the water that runs off it and the wake it leaves all agree about where it is.
 */
const LEN = 84; // nose to tail
const LOOP = 98;

/* A smooth curve through values at given times. */
const track = (times, values) => (t) => {
  let i = 0;
  while (i < times.length - 2 && t > times[i + 1]) i++;
  const slope = (k) => (k <= 0 || k >= times.length - 1 ? 0 : (values[k + 1] - values[k - 1]) / (times[k + 1] - times[k - 1]));
  const w = times[i + 1] - times[i], x = Math.min(Math.max((t - times[i]) / w, 0), 1), y = 1 - x;
  return values[i] * (1 + 2 * x) * y * y + values[i + 1] * x * x * (3 - 2 * x) + w * x * y * (slope(i) * y - slope(i + 1) * x);
};

/* Outlines of the body: distance from the nose, half width, height above and below the spine. */
const BODY = [
  [0, 0, 0, 0], [0.008, 0.022, 0.005, 0.014], [0.03, 0.043, 0.010, 0.031], [0.07, 0.062, 0.019, 0.051], [0.13, 0.079, 0.034, 0.068], [0.20, 0.089, 0.051, 0.079], [0.30, 0.094, 0.064, 0.082],
  [0.42, 0.086, 0.065, 0.067], [0.55, 0.066, 0.053, 0.048], [0.68, 0.043, 0.037, 0.032], [0.80, 0.025, 0.024, 0.021], [0.90, 0.014, 0.016, 0.014], [0.97, 0.008, 0.009, 0.009], [1, 0.002, 0.002, 0.002],
];
const [halfW, topH, lowH] = [1, 2, 3].map((k) => track(BODY.map((b) => b[0]), BODY.map((b) => b[k])));

export default async function buildKunpeng(kit) {
  const { THREE, env, bake, shader, motes, precipitation, nextFrame } = kit;
  const scene = new THREE.Scene(), many = !env.mobile;
  const moonDir = new THREE.Vector3(0.10, 0.345, -1).normalize();

  /* ---- The way it swims -------------------------------------------------- */
  const way = [
    [130, -17, -36], [66, -12, -42], [4, -10, -47], [-58, -13, -56], [-118, -26, -82], [-116, -34, -112], [-84, -16, -116],
    [-44, 12, -96], [2, 31, -78], [50, 39, -80], [104, 43, -86], [160, 44, -100], [196, 42, -78], [160, 37, -56],
    [96, 30, -56], [46, 24.5, -42], [0, 22, -25], [-48, 25, -6], [-104, 34, 22], [-210, 58, 60],
  ].map((p) => new THREE.Vector3(...p));
  const ARCS = (way.length - 1) * 60, curve = new THREE.CatmullRomCurve3(way, false, "centripetal");
  curve.arcLengthDivisions = ARCS;
  const lengths = curve.getLengths(), total = lengths[ARCS], mark = (i) => lengths[i * 60];
  const PN = 1024, line = new Float32Array(PN * 4), v = new THREE.Vector3();
  let exit = null;
  for (let i = 0; i < PN; i++) {
    curve.getPointAt(i / (PN - 1), v).toArray(line, i * 4);
    if (!exit && v.y > 0) exit = v.clone();
  }
  const pathTex = new THREE.DataTexture(line, PN, 1, THREE.RGBAFormat, THREE.FloatType);
  pathTex.needsUpdate = true;

  const S = {
    tPath: { value: pathTex }, uHead: { value: 0 }, uPace: { value: 8 }, uMoon: { value: moonDir }, uFall: { value: 0 },
    uRingA: { value: new THREE.Vector4(exit.x, exit.z, 99, 0) },
  };

  const FORMS = /* glsl */ `
    uniform highp sampler2D tPath; uniform float uHead, uPace, uTime;
    const float LEN = ${LEN.toFixed(1)};
    vec3 route(float d) {
      float x = clamp(d / ${total.toFixed(3)}, 0.0, 1.0) * ${(PN - 1).toFixed(1)}; int i = min(int(x), ${PN - 2});
      return mix(texelFetch(tPath, ivec2(i, 0), 0).xyz, texelFetch(tPath, ivec2(i + 1, 0), 0).xyz, x - float(i));
    }
    // The spine at s (0 nose, 1 tail), and the directions around it: side, up, ahead.
    vec3 spine(float s, out mat3 f) {
      float d = uHead - s * LEN;
      vec3 ahead = normalize(route(d + 4.0) - route(d - 4.0) + vec3(1e-4, 0.0, 0.0)), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up = cross(side, ahead);
      float roll = 0.34 * smoothstep(${mark(13).toFixed(1)}, ${mark(11).toFixed(1)}, d); // it leans, to show us its back
      f = mat3(side * cos(roll) + up * sin(roll), up * cos(roll) - side * sin(roll), ahead);
      return route(d) + f[1] * LEN * (0.004 + 0.040 * s * s) * sin(5.2 * s - uTime * 1.25);
    }
    // b: side, up, along (in lengths of the body). part: 0 body, 1 fin, 2 fluke; and how far out.
    vec3 kunPoint(vec3 b, vec2 part, out mat3 f) {
      vec3 c = spine(min(b.z, 1.0), f);
      float a = abs(part.y);
      if (part.x > 0.5 && part.x < 1.5) b.y += (0.085 * sin(uTime * 0.85 - a * 1.5) - 0.02) * a * a;
      if (part.x > 1.5) b.y += 0.022 * a * a * sin(5.2 - uTime * 1.25 - a * 1.2);
      return c + (f[0] * b.x + f[1] * b.y - f[2] * max(b.z - 1.0, 0.0)) * LEN;
    }
    // What the sea does to a reflection.
    vec3 ripple(vec3 p) {
      p.y = -p.y;
      p.x += (sin(p.y * 0.55 + uTime * 1.5 + p.z * 0.2) + 0.6 * sin(p.y * 1.35 - uTime * 2.1)) * (0.25 - p.y * 0.012);
      return p;
    }`;

  /* ---- Sky and sea ------------------------------------------------------- */
  const heaven = await bake(/* glsl */ `varying vec2 vUv;
    void main() {
      float th = vUv.x * 6.2831853, ph = (vUv.y - 0.5) * 3.14159265;
      vec3 d = vec3(cos(ph) * cos(th), sin(ph), cos(ph) * sin(th));
      float warp = fbm3(d * 2.8 + 3.0) - 0.5, b = dot(d, normalize(vec3(0.62, 0.46, 0.52)));
      float band = exp(-pow((b + warp * 0.22) * 3.6, 2.0)), dust = smoothstep(0.42, 0.70, fbm3(d * 7.0 + 14.0)) * exp(-pow((b + warp * 0.25) * 8.0, 2.0));
      vec3 col = band * (0.20 + 1.2 * fbm3(d * 20.0 + 5.0)) * mix(vec3(0.10, 0.17, 0.30), vec3(0.30, 0.20, 0.22), smoothstep(0.35, 0.7, fbm3(d * 2.0 + 8.0)));
      gl_FragColor = vec4(pow(col * (1.0 - 0.85 * dust), vec3(1.35)) * 0.55, 1.0);
    }`, 2048, 1024, { tiles: 4 });
  const waves = await bake(/* glsl */ `varying vec2 vUv;
    float cell(vec2 p, float n) {
      vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      vec2 a = mod(i, n), b = mod(i + 1.0, n);
      return mix(mix(hash12(a + n), hash12(vec2(b.x, a.y) + n), f.x), mix(hash12(vec2(a.x, b.y) + n), hash12(b + n), f.x), f.y);
    }
    float tile(vec2 uv, float n) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * cell(uv * n, n); n *= 2.0; a *= 0.5; } return s; }
    void main() {
      const float e = 1.0 / 512.0; vec2 u = vUv; float a = tile(u, 8.0), b = tile(u, 14.0);
      gl_FragColor = vec4(a - tile(u + vec2(e, 0.0), 8.0), a - tile(u + vec2(0.0, e), 8.0), b - tile(u + vec2(e, 0.0), 14.0), b - tile(u + vec2(0.0, e), 14.0)) * vec4(64.0, 64.0, 36.6, 36.6);
    }`, 512, 512, { wrapT: true });
  const mist = await kit.threads();

  const world = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    depthTest: false, depthWrite: false, uniforms: { ...S, tSky: { value: heaven }, tWaves: { value: waves }, tMist: { value: mist } },
    vertexShader: "varying vec3 vRay; void main() { vRay = transpose(mat3(viewMatrix)) * vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0); gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D tSky, tWaves, tMist; uniform vec3 uMoon; uniform vec4 uRingA;
      uniform float uTime, uRain, uSnow, uBreeze, uFlash, uNight;
      varying vec3 vRay;
      vec3 stars(vec3 rd, float grid, float keep, float px) {
        vec3 f = abs(rd), id = floor(rd / max(f.x, max(f.y, f.z)) * grid + 0.5);
        if (hash13(id + 11.0) > keep) return vec3(0.0);
        float mag = pow(hash13(id + 71.0), 8.0), hue = hash13(id + 29.0);
        float d = length(cross(rd, normalize(id + 0.6 * (vec3(hash13(id + 5.0), hash13(id + 9.0), hash13(id + 3.0)) - 0.5)))) / px;
        return exp(-d * d * 1.5) * (0.12 + 2.4 * mag) * mix(vec3(0.70, 0.86, 1.0), vec3(1.0, 0.84, 0.66), hue * hue) * (0.8 + 0.2 * sin(uTime * (1.0 + 2.0 * hue) + hue * 90.0));
      }
      vec3 sky(vec3 rd, float px, float sharp) {
        float el = max(rd.y, 0.0), veil = 1.0 - 0.8 * uRain;
        vec3 col = mix(vec3(0.0085, 0.034, 0.050), vec3(0.0012, 0.0034, 0.0105), 1.0 - exp(-el * 6.0)) * (1.0 - 0.35 * uNight);
        vec2 uv = vec2(atan(rd.z, rd.x) / 6.2831853 + 0.5, asin(clamp(rd.y, -1.0, 1.0)) / 3.14159265 + 0.5);
        col += textureLod(tSky, uv, 1.0).rgb * veil * smoothstep(0.0, 0.25, el) * (1.0 + 0.4 * uNight);
        // The moon, far too large, as it is in stories.
        const float RAD = 0.172;
        float m = acos(clamp(dot(rd, uMoon), -1.0, 1.0)), disc = smoothstep(RAD + 1.5 * px, RAD - 1.5 * px, m);
        col += stars(rd, 80.0, 0.10, px) * veil * (1.0 - disc) * smoothstep(0.02, 0.2, el) * sharp + stars(rd, 190.0, 0.07, px) * 0.4 * veil * (1.0 - disc) * smoothstep(0.05, 0.25, el) * sharp;
        vec3 mx = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))), my = cross(mx, uMoon);
        vec2 q = vec2(dot(rd, mx), dot(rd, my)) / RAD;
        vec3 moonC = mix(vec3(1.0, 0.90, 0.72), vec3(0.80, 0.92, 1.05), uSnow);
        if (disc > 0.0) {
          float r2 = min(dot(q, q), 1.0), z = sqrt(1.0 - r2);
          vec2 s = q / (0.55 + 0.45 * z) * 1.1;
          float mare = smoothstep(0.40, 0.66, fbm(s * 1.7 + 4.2)), pit = fbm(s * 9.0 + 2.0), ray = fbm(s * 26.0);
          float face = mix(0.98, 0.52, mare) * (0.72 + 0.42 * pit) * (0.86 + 0.22 * ray) * (0.62 + 0.38 * z);
          col = mix(col, moonC * face * 1.05, disc * (1.0 - 0.65 * uRain));
        }
        float halo = max(m - RAD, 0.0);
        col += moonC * vec3(0.55, 0.75, 1.0) * (0.12 * exp(-halo * 15.0) + 0.035 * exp(-halo * 4.5)) * (1.0 - disc) * (1.0 - 0.5 * uRain);
        // Long thin cloud near the horizon, lit along its edges by the moon.
        float drift = uTime * 0.0012;
        vec4 c1 = textureLod(tMist, vec2(uv.x * 3.0 + drift, el * 1.6), 1.5), c2 = textureLod(tMist, vec2(uv.x * 7.0 - drift * 2.0, el * 4.5 + 0.4), 1.0);
        float cloud = smoothstep(0.38, 0.95, c1.r * 0.75 + c2.r * 0.45 + 0.35 * uRain) * exp(-pow((el - 0.10) / (0.13 + 0.2 * uRain), 2.0));
        col = mix(col, vec3(0.005, 0.016, 0.024) + moonC * vec3(0.36, 0.52, 0.70) * (0.012 + 0.50 * exp(-m * 5.0)) * (0.4 + 0.8 * c2.g), cloud * 0.72);
        col += vec3(0.6, 0.75, 1.0) * uFlash * uRain * (0.10 + 0.6 * cloud);
        return col;
      }
      vec2 ring(vec2 p, vec4 g, float speed) {
        vec2 d = p - g.xy; float r = max(length(d), 1.0), x = r - g.z * speed;
        return d / r * sin(x * 0.55) * exp(-x * x / (90.0 + 30.0 * g.z)) * g.w * exp(-g.z * 0.10);
      }
      void main() {
        vec3 rd = normalize(vRay), ro = cameraPosition, dir = rd;
        float down = min(rd.y, -1e-4), t = -ro.y / down, near = 1.0;
        vec3 deep = vec3(0.0); float fres = 1.0, foam = 0.0;
        bool sea = rd.y < 0.0;
        if (sea) {
          t = min(t, 4000.0);
          vec2 p = ro.xz + rd.xz * t;
          near = exp(-t * 0.010);
          float chop = 0.42 + 0.9 * uBreeze + 1.3 * uRain - 0.2 * uSnow;
          vec2 s = texture2D(tWaves, p * 0.016 + vec2(uTime * 0.004, uTime * 0.007)).xy * 0.34;
          s += texture2D(tWaves, p * vec2(0.055, 0.042) + vec2(-uTime * 0.010, uTime * 0.013)).zw * 0.22;
          s += texture2D(tWaves, p * 0.19 + vec2(uTime * 0.03, -uTime * 0.022)).zw * 0.12 * near;
          vec2 rings = ring(p, uRingA, 15.0);
          vec3 n = normalize(vec3(s.x * 0.20 * chop, 1.0, s.y * 0.20 * chop) - vec3(rings.x, 0.0, rings.y) * 0.13);
          foam = clamp(length(rings) - 0.45, 0.0, 1.0) * near;
          dir = reflect(rd, n);
          dir.y = abs(dir.y) + 0.003;
          fres = 0.05 + 0.95 * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 4.0);
          deep = vec3(0.0006, 0.0050, 0.0085) + vec3(0.0010, 0.0100, 0.0140) * near;
        }
        float px = max(length(fwidth(dir)), 1e-5);
        vec3 col = sky(normalize(dir), min(px, 0.02), sea ? 0.7 : 1.0);
        if (sea) {
          col = deep + col * fres * 0.92 + vec3(0.20, 0.36, 0.42) * foam * 0.30;
          col = mix(col, vec3(0.0085, 0.034, 0.050) * (1.0 - 0.35 * uNight), (1.0 - exp(-t * 0.0016)) * 0.85);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  world.frustumCulled = false;
  world.renderOrder = -20;
  scene.add(world);
  await nextFrame();

  /* ---- The Kun ------------------------------------------------------------ */
  const pos = [], part = [], index = [];
  const sheet = (nu, nv, at, kind, spanOf) => {
    const base = pos.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...at(i / nu, j / nv)); part.push(kind, spanOf(i / nu)); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = base + i * (nv + 1) + j, b = a + nv + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  };
  const bodyAt = (s, k) => { const a = k * Math.PI * 2, up = Math.sin(a); return [halfW(s) * Math.cos(a), up * (up > 0 ? topH(s) : lowH(s)), s]; };
  const finAt = (side) => (a, c) => { const chord = 0.074 * (1 - a) ** 0.55 * (0.75 + 0.5 * a) + 0.004; return [side * (0.070 + 0.215 * a), -0.030 - 0.045 * a, 0.225 + 0.20 * a ** 1.35 + (c - 0.3) * chord]; };
  const flukeAt = (k, c) => { const x = k * 2 - 1, a = Math.abs(x), chord = (0.026 + 0.052 * a ** 0.7) * (1 - a ** 3.2) + 0.002; return [x * 0.155, 0.006 * a * a, 0.956 + 0.072 * a ** 1.3 + c * chord]; };
  const dorsalAt = (a, c) => [0, topH(0.68) * 0.8 + 0.036 * a, 0.645 + 0.045 * a + c * 0.055 * (1 - a) + 0.002];
  sheet(many ? 150 : 90, many ? 56 : 32, (s, k) => bodyAt(Math.min(s ** 1.25, 0.9995), k), 0, () => 0);
  for (const side of [-1, 1]) sheet(26, 8, finAt(side), 1, (u) => side * u);
  sheet(44, 8, flukeAt, 2, (u) => u * 2 - 1);
  sheet(10, 6, dorsalAt, 0, () => 0);
  const kunGeo = new THREE.BufferGeometry();
  kunGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  kunGeo.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 2));
  kunGeo.setIndex(index);
  kunGeo.computeVertexNormals();
  const kunMesh = (mirror) => {
    const mesh = new THREE.Mesh(kunGeo, shader({
      side: THREE.DoubleSide, transparent: true, depthWrite: true, uniforms: { ...S, uMirror: { value: mirror } },
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `attribute vec2 aPart; uniform float uMirror; varying vec3 vB, vN, vW; varying vec2 vPart; varying float vY;
        ${FORMS}
        void main() {
          mat3 f; vec3 p = kunPoint(position, aPart, f);
          vN = f * vec3(normal.xy, -normal.z); vB = position; vPart = aPart; vW = p; vY = p.y;
          if (uMirror > 0.5) p = ripple(p);
          else if (p.y < 0.0) p.x += sin(p.z * 0.35 + uTime * 1.2) * 0.35 * smoothstep(0.0, -3.0, p.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `uniform float uTime, uMirror, uRain, uFlash, uSnow; uniform vec3 uMoon; varying vec3 vB, vN, vW; varying vec2 vPart; varying float vY;
        void main() {
          if (uMirror > 0.5 && vY < 0.0) discard;
          vec3 v = normalize(cameraPosition - vW), n = normalize(vN);
          if (dot(n, v) < 0.0) n = -n;
          float nv = max(dot(n, v), 0.0), ang = atan(vB.y + 0.004, abs(vB.x)), isBody = step(vPart.x, 0.5), a = abs(vPart.y);
          // Its skin is a night sky: slow cloud, and under it the light that runs from head to tail.
          float neb = fbm3(vB * vec3(30.0, 30.0, 15.0) + vec3(0.0, 0.0, uTime * 0.03)), fine = fbm3(vB * vec3(90.0, 90.0, 46.0));
          float round_ = atan(vB.x, -vB.y - 0.002), belly = isBody * smoothstep(0.05, -0.45, ang);
          vec3 skin = mix(vec3(0.004, 0.014, 0.028), vec3(0.018, 0.060, 0.092), smoothstep(0.30, 0.75, neb) * 0.75 + 0.25 * fine);
          skin = mix(skin, vec3(0.022, 0.056, 0.078) * (0.4 + 1.1 * fine), belly * 0.75);
          // Old scratches, and patches where things have grown on it.
          float scar = pow(1.0 - abs(2.0 * vnoise3(vB * vec3(46.0, 46.0, 13.0) + 9.0) - 1.0), 26.0), crust = smoothstep(0.66, 0.80, fbm3(vB * 40.0 + 21.0)) * smoothstep(0.35, 0.65, vnoise3(vB * 420.0));
          skin += vec3(0.030, 0.055, 0.062) * (0.8 * scar + 1.2 * crust);
          // Pleats of the throat, and the line of the jaw above them.
          float jaw = -0.10 - 0.55 * smoothstep(0.10, 0.165, vB.z) + 0.10 * smoothstep(0.03, 0.0, vB.z), throat = isBody * smoothstep(jaw - 0.12, jaw - 0.30, ang) * smoothstep(0.56, 0.44, vB.z + 0.05 * abs(round_)) * smoothstep(0.004, 0.03, vB.z);
          float fold = round_ * 15.0 + 0.25 * sin(vB.z * 22.0 + round_ * 3.0), groove = smoothstep(0.62, 1.0, abs(fract(fold) - 0.5) * 2.0);
          skin *= 1.0 - 0.75 * throat * groove;
          float mouth = isBody * exp(-pow((ang - jaw) * 34.0, 2.0)) * smoothstep(0.175, 0.150, vB.z) * smoothstep(0.0, 0.01, vB.z);
          skin *= 1.0 - 0.85 * mouth;
          float moonlit = max(dot(n, uMoon), 0.0), back = pow(1.0 - nv, 5.0);
          vec3 lamp = mix(vec3(0.78, 0.88, 0.92), vec3(0.7, 0.9, 1.1), uSnow);
          vec3 col = skin * (0.10 + 0.80 * nv * nv + 2.8 * moonlit * lamp) + lamp * back * (0.04 + 0.26 * pow(max(dot(-v, uMoon), 0.0), 3.0)) * (0.55 + 0.9 * fine) + lamp * pow(max(dot(n, normalize(uMoon + v)), 0.0), 26.0) * 0.32 * (0.5 + fine);
          // Living light: freckles strewn like stars, thicker along the flanks; and a slow pulse, head to tail.
          vec2 at = isBody > 0.5 ? vec2(vB.z * 11.6, round_) : vB.xz * vec2(11.0, 11.6); at += 0.10 * vec2(neb, fine);
          float spot = 0.0, pulse = 0.55 + 0.45 * sin(vB.z * 17.0 - uTime * 1.3 + neb * 5.0);
          for (int i = 0; i < 3; i++) {
            float fi = float(i); vec2 g = mat2(0.80, 0.60, -0.60, 0.80) * at * (4.6 + 4.4 * fi * fi + 3.0 * fi) + fi * 17.3, id = floor(g);
            float h = hash12(id + 3.0 + fi * 31.0), rad = 0.05 + 0.13 * h * h * h; vec2 o = (vec2(hash12(id + 7.0), hash12(id + 19.0)) - 0.5) * 0.62;
            float dd = length(fract(g) - 0.5 - o) / rad, dense = 0.30 + 0.45 * smoothstep(0.35, 0.7, neb);
            spot += (exp(-dd * dd * 1.6) + 0.10 * exp(-dd * 0.9)) * step(1.0 - dense, h) * (0.25 + 1.3 * h * h * h) * step(max(abs(fract(g.x) - 0.5), abs(fract(g.y) - 0.5)), 0.5);
            at = at.yx * vec2(1.0, -1.0) + 0.37;
          }
          spot *= mix(1.0, 0.45, belly) * (1.0 - mouth);
          float flank = isBody * (exp(-pow((ang - jaw * step(vB.z, 0.15) - 0.04 - 0.09 * sin(vB.z * 14.0)) * 15.0, 2.0)) * smoothstep(0.15, 0.24, vB.z) + 0.45 * exp(-pow((ang - 0.55 - 0.06 * sin(vB.z * 22.0)) * 22.0, 2.0)) * smoothstep(0.10, 0.2, vB.z)) * (0.15 + 0.85 * smoothstep(0.40, 0.72, fine));
          float veins = (1.0 - isBody) * (spot * 0.2 + 0.5 * smoothstep(0.78, 1.0, a));
          float glow = spot * 1.25 + flank * 0.75 + throat * groove * 0.12 * smoothstep(0.4, 0.8, neb) + veins;
          vec3 light = mix(vec3(0.12, 0.62, 0.95), vec3(0.60, 1.0, 0.92), pulse) * glow * (0.30 + 1.1 * pulse * pulse);
          // The eye.
          vec2 e = vec2((vB.z - 0.125) * ${LEN.toFixed(1)}, (ang + 0.16) * 4.6); float er = length(e) * 2.0 * isBody + (1.0 - isBody) * 9.0;
          col = mix(col, vec3(0.002), smoothstep(0.95, 0.80, er));
          light = mix(light, vec3(0.0), smoothstep(1.3, 0.9, er)) + vec3(0.80, 0.52, 0.24) * exp(-pow((er - 0.70) * 6.0, 2.0)) * 0.13 + vec3(0.9, 0.96, 1.0) * exp(-dot(e - vec2(-0.10, 0.12), e - vec2(-0.10, 0.12)) * 150.0) * 1.3;
          col += vec3(0.5, 0.65, 0.9) * uFlash * uRain * (0.2 + back);
          if (uMirror > 0.5) { float fade = 0.50 * exp(-vY * 0.018); gl_FragColor = vec4((col * 0.6 + light * 0.6) * fade, fade); return; }
          // Under the surface only its light gets out.
          float depth = max(-vY, 0.0), under = smoothstep(0.0, 0.6, depth);
          vec3 seen = (light * 1.25 + vec3(0.012, 0.085, 0.115) * smoothstep(0.0, 0.75, nv) * (0.4 + 1.2 * neb)) * vec3(0.30, 0.90, 1.0) * exp(-depth * 0.075) * (0.55 + 0.45 * smoothstep(0.05, 0.5, nv));
          float wash = exp(-pow(vY * 1.2, 2.0)) * (0.4 + fine);
          gl_FragColor = vec4(mix(col + light + vec3(0.45, 0.65, 0.72) * wash, seen, under), 1.0 - under);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = mirror ? -8 : -4;
    scene.add(mesh);
    return mesh;
  };
  const kun = [kunMesh(1), kunMesh(0)];
  await nextFrame();

  /* ---- The light it sheds --------------------------------------------------- */
  // Some of it lives on the skin, most of it is left behind in the air, like a river of stars.
  const R = Math.random, N = many ? 60000 : 14000, gB = new Float32Array(N * 3), gPart = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const k = R();
    if (k < 0.76) gB.set(bodyAt(0.005 + 0.985 * R() ** 1.15, R()), i * 3);
    else if (k < 0.90) { const side = R() < 0.5 ? -1 : 1, a = R(); gB.set(finAt(side)(a, R()), i * 3); gPart.set([1, side * a], i * 2); }
    else { const a = R(); gB.set(flukeAt(a, R()), i * 3); gPart.set([2, a * 2 - 1], i * 2); }
  }
  const grain = new THREE.BufferGeometry();
  grain.setAttribute("position", new THREE.BufferAttribute(gB, 3));
  grain.setAttribute("aPart", new THREE.BufferAttribute(gPart, 2));
  grain.setAttribute("aSeed", new THREE.BufferAttribute(Float32Array.from({ length: N * 4 }, R), 4));
  for (const mirror of [1, 0]) {
    const mesh = new THREE.Points(grain, shader({
      transparent: true, depthWrite: false, depthTest: mirror === 0, blending: THREE.AdditiveBlending, uniforms: { ...S, uMirror: { value: mirror } },
      vertexShader: /* glsl */ `attribute vec2 aPart; attribute vec4 aSeed; uniform float uMirror, uPx, uSnow, uFall; varying vec3 vC;
        ${FORMS}
        void main() {
          vec3 p; float show, warm = 0.0;
          if (aSeed.x < 0.30) {
            mat3 f; p = kunPoint(position, aPart, f);
            show = 0.55 * step(aSeed.x, 0.10) * (0.25 + aSeed.w * aSeed.w);
          } else if (aSeed.x < 0.93) {
            // The wake: each grain left the skin some way back along the path, and has been drifting since.
            float lag = LEN * (0.10 + 2.3 * pow(aSeed.y, 1.5)), d = uHead - lag, old = lag / (2.4 * LEN);
            vec3 c = route(d), ahead = normalize(route(d + 4.0) - route(d - 4.0) + vec3(1e-4, 0.0, 0.0)), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up = cross(side, ahead);
            float turn = aSeed.z * 6.2831853 + d * 0.035 + uTime * 0.10, r = LEN * (0.045 + 0.13 * old) * sqrt(aSeed.w) * (0.8 + 0.5 * sin(d * 0.11 + aSeed.z * 9.0));
            p = c + (side * cos(turn) + up * sin(turn) * 0.7) * r - vec3(0.0, 15.0 * old * old * (0.5 + aSeed.x), 0.0);
            p += 1.4 * vec3(sin(d * 0.21 + aSeed.z * 5.0), sin(d * 0.17 + 2.0), cos(d * 0.19)) * (0.3 + old);
            show = smoothstep(0.02, 0.16, old) * pow(1.0 - old, 1.6) * smoothstep(-1.0, 6.0, c.y) * (0.16 + 0.9 * pow(aSeed.w, 3.0)); warm = 0.65 * old * step(0.6, aSeed.z);
          } else {
            // Afterwards, embers, swaying as they come down.
            float c = clamp((uFall - 0.45 * aSeed.z) / 0.55, 0.0, 1.0);
            p = vec3((aSeed.y - 0.5) * 120.0, 44.0 * (1.0 - c) * (0.4 + 0.6 * fract(aSeed.y * 37.0)) + 0.2, -90.0 * aSeed.w * aSeed.w - 6.0);
            p.xz += vec2(sin(uTime * 0.7 + aSeed.y * 40.0), cos(uTime * 0.6 + aSeed.z * 40.0)) * 1.8;
            show = 0.9 * smoothstep(0.0, 0.12, c) * smoothstep(1.0, 0.86, c) * (0.3 + aSeed.z); warm = 0.85;
          }
          float y = p.y, under = step(y, 0.0);
          if (uMirror > 0.5) { p = ripple(p); show *= (1.0 - under) * 0.30; } else show *= mix(1.0, exp(y * 0.085) * 0.85, under);
          vec4 e = viewMatrix * vec4(p, 1.0);
          float d = max(-e.z, 0.1), size = uPx * (0.09 + 0.30 * pow(aSeed.w, 6.0)) / d, least = 1.4 * max(uPx / 1200.0, 1.0);
          gl_PointSize = clamp(size, least, 18.0);
          vec3 cool = mix(vec3(0.22, 0.70, 1.0), vec3(0.72, 1.0, 0.94), aSeed.y), hot = mix(vec3(1.0, 0.56, 0.18), vec3(1.0, 0.90, 0.66), aSeed.y);
          vC = mix(mix(cool, hot, warm), vec3(0.7, 0.92, 1.1), 0.5 * uSnow) * show * min(size / least + 0.25, 1.0) * smoothstep(1.5, 9.0, d) * (0.75 + 0.45 * sin(uTime * (1.0 + 3.0 * aSeed.x) + aSeed.y * 60.0));
          gl_Position = show > 0.003 ? projectionMatrix * e : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: "varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); gl_FragColor = vec4(vC * (exp(-r * 5.0) + 0.6 * exp(-r * 26.0)) * smoothstep(1.0, 0.7, r), 1.0); }",
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = mirror ? -6 : 2;
    scene.add(mesh);
  }

  /* ---- Water it carries up and throws out ------------------ */
  const W = many ? 15000 : 3600, drop = new THREE.BufferGeometry();
  drop.setAttribute("position", new THREE.BufferAttribute(new Float32Array(W * 3), 3));
  drop.setAttribute("aSeed", new THREE.BufferAttribute(Float32Array.from({ length: W * 4 }, R), 4));
  drop.setAttribute("aKind", new THREE.BufferAttribute(Float32Array.from({ length: W }, () => { const k = R(); return k < 0.66 ? 0 : 1; }), 1));
  const spray = new THREE.Points(drop, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...S, uPour: { value: 0 }, uBurst: { value: 0 }, uExit: { value: exit } },
    vertexShader: /* glsl */ `attribute vec4 aSeed; attribute float aKind; uniform float uPx, uPour, uBurst; uniform vec3 uExit; varying vec3 vC;
      ${FORMS}
      void main() {
        vec3 p; float show, big = 0.07 + 0.22 * pow(aSeed.w, 5.0);
        if (aKind < 0.5) {
          // Sheets of water sliding off its flanks. Each drop left the skin a moment ago.
          float life = 2.9, age = fract(uTime / life + aSeed.w) * life, s = 0.03 + 0.92 * aSeed.x, d = uHead - uPace * age * 0.55 - s * LEN;
          vec3 ahead = normalize(route(d + 4.0) - route(d - 4.0) + vec3(1e-4, 0.0, 0.0)), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up = cross(side, ahead);
          float an = -0.3 - 2.5 * aSeed.y, r = LEN * 0.088 * sqrt(max(sin(3.14159 * pow(s, 0.62)), 0.0));
          vec3 at = route(d) + (side * cos(an) + up * sin(an) * 0.8) * r;
          p = at + (ahead * 1.5 + side * cos(an) * 1.4) * age - vec3(0.0, 4.2 * age * age, 0.0) + (vec3(aSeed.zxy) - 0.5) * (0.4 + 1.2 * age);
          show = uPour * smoothstep(0.0, 0.3, at.y) * smoothstep(0.0, 1.0, p.y) * pow(1.0 - age / life, 1.2) * 0.55;
        } else {
          float life = 3.6, age = fract(uTime / life + aSeed.w) * life, an = aSeed.x * 6.2831853, out_ = 4.0 + 12.0 * aSeed.y;
          p = uExit + vec3(cos(an) * (5.0 + out_ * age), (15.0 + 13.0 * aSeed.z) * (1.2 - 0.7 * aSeed.y) * age - 6.5 * age * age, sin(an) * (4.0 + out_ * age * 0.8));
          show = uBurst * smoothstep(-0.5, 1.0, p.y) * pow(1.0 - age / life, 1.1) * 0.7; big *= 1.5;
        }
        vec4 e = viewMatrix * vec4(p, 1.0); float d = max(-e.z, 0.1), size = uPx * big / d, least = 1.4 * max(uPx / 1200.0, 1.0);
        gl_PointSize = clamp(size, least, 14.0);
        vC = mix(vec3(0.34, 0.62, 0.74), vec3(0.85, 0.96, 1.0), aSeed.z) * show * min(size / least + 0.3, 1.0) * smoothstep(1.0, 7.0, d);
        gl_Position = show > 0.003 ? projectionMatrix * e : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: "varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); gl_FragColor = vec4(vC * exp(-r * 3.5) * smoothstep(1.0, 0.6, r), 1.0); }",
  }));
  spray.frustumCulled = false;
  spray.renderOrder = 3;
  scene.add(spray);

  /* ---- The boat ----------------------------------------------------------------- */
  const wood = new THREE.MeshBasicMaterial({ color: 0x020304 }), cloth = new THREE.MeshBasicMaterial({ color: 0x04070a }), flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 2.5, 0.8) });
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-2.2, 0.55);
  hullShape.quadraticCurveTo(-1.3, 0.02, 0, 0);
  hullShape.quadraticCurveTo(1.3, 0.02, 2.4, 0.70);
  hullShape.quadraticCurveTo(1.2, 0.30, 0, 0.27);
  hullShape.quadraticCurveTo(-1.2, 0.28, -2.2, 0.55);
  const hull = new THREE.ExtrudeGeometry(hullShape, { depth: 0.7, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -0.35);
  const boats = [1, -1].map((sign) => {
    const b = new THREE.Group();
    const add = (g, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.z = rz; b.add(o); return o; };
    add(hull, wood, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.10, 0.27, 0.95, 12), cloth, -0.75, 0.75, 0, 0.05);
    add(new THREE.SphereGeometry(0.12, 12, 8), cloth, -0.78, 1.30, 0);
    add(new THREE.ConeGeometry(0.36, 0.20, 18), wood, -0.79, 1.44, 0, 0.08);
    add(new THREE.CylinderGeometry(0.014, 0.014, 2.6, 5), wood, -0.35, 1.0, 0.1, -0.55);
    add(new THREE.CylinderGeometry(0.018, 0.018, 1.35, 5), wood, 1.55, 1.0, 0, -0.12);
    add(new THREE.SphereGeometry(0.115, 14, 10), flame, 1.62, 1.42, 0);
    b.scale.set(1, sign, 1);
    b.traverse((o) => { o.renderOrder = sign < 0 ? -5 : 1; });
    scene.add(b);
    return b;
  });
  const halo = (stretch) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uStretch: { value: stretch } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uTime, uStretch;
        void main() {
          vec2 q = vUv; float cut = 1.0;
          if (uStretch > 0.5) { q.x += 0.10 * sin(vUv.y * 34.0 + uTime * 3.0) * (1.0 - vUv.y); cut = 0.45 + 0.55 * sin(vUv.y * 46.0 + uTime * 2.4); q.x *= 3.4; }
          float r = length(q), g = 0.020 / (r * r + 0.018) * smoothstep(1.0, 0.1, length(vUv));
          gl_FragColor = vec4(vec3(1.0, 0.52, 0.18) * g * cut * (0.92 + 0.08 * sin(uTime * 7.0)) * (uStretch > 0.5 ? 0.42 : 0.55), 1.0);
        }`,
    }));
    m.renderOrder = 4;
    scene.add(m);
    return m;
  };
  const lampGlow = halo(0), lampPath = halo(1);
  lampGlow.scale.setScalar(9);
  lampPath.scale.set(7, 9, 1);

  const spirits = motes({ count: many ? 90 : 40, color: 0x8fe6ff, size: 0.16, opacity: 0.55, box: [60, 12, 46], center: [0, 6, -34], drift: [0.05, 0.10, 0], wander: 1.4, twinkle: 0.9 });
  const wet = precipitation({ tint: 0xbfe0f0, center: [0, 8, -20] });
  scene.add(spirits, wet);

  /* ---- The telling ---------------------------------------------------------------- */
  const T = (...pairs) => track(pairs.map((p) => p[0]), pairs.map((p) => p[1]));
  const story = {
    head: T([0, mark(1) + 6], [13, mark(4) - 6], [20, mark(6) + 4], [24, mark(7) - 14], [32, mark(8) + 14], [40, mark(10) - 6], [44, mark(11)], [47, mark(13)], [50, mark(14)], [57, mark(15) + 8], [64, mark(16) + 14], [71, mark(17) + 24], [77, mark(18) + 40], [84, total + LEN], [LOOP, total + LEN]),
    x: T([0, 0], [40, 0], [50, 8], [57, 9], [64, 0], [72, -9], [81, 0], [LOOP, 0]),
    look: T([0, 5], [15, 5], [22, 11], [31, 21], [44, 26], [57, 29], [64, 33], [71, 34], [80, 24], [90, 12], [LOOP, 5]),
    pour: T([0, 0], [22, 0], [25, 1], [36, 0.8], [46, 0.15], [52, 0.45], [70, 0.35], [76, 0], [LOOP, 0]),
    burst: T([0, 0], [21.8, 0], [23.4, 1], [31, 0.75], [35, 0], [LOOP, 0]),
    fall: T([0, 0], [66, 0], [94, 1], [LOOP, 1]),
  };
  const look = { bloom: 0.36, threshold: 0.82, exposure: 1.0, contrast: 1.06, saturation: 1.06, vignette: 0.30, grain: 0.010 };
    let opened = 0, seen = -9, lastHead = 0;

  return {
    scene, look, fov: 52, maxHFov: 104,
    update(e, cam) {
      const t = e.t, portrait = e.aspect < 0.9;
      if (t - seen > 1) { opened = t; lastHead = 0; }
      seen = t;
      const s = (t - opened) % LOOP, V = (k) => story[k](s);
      wet.userData.update();

      const headAt = V("head");
      S.uPace.value = lastHead && e.dt > 0 ? THREE.MathUtils.lerp(S.uPace.value, Math.min(Math.max((headAt - lastHead) / e.dt, 0), 30), 0.1) : 10;
      lastHead = headAt;
      S.uHead.value = headAt;
      S.uFall.value = V("fall");
      for (const m of kun) m.visible = headAt < total + LEN * 0.6;
      S.uRingA.value.z = Math.max(s - 22.4, 0);
      S.uRingA.value.w = s > 22.4 && s < 46 ? 1.3 : 0;
      spray.material.uniforms.uPour.value = V("pour");
      spray.material.uniforms.uBurst.value = V("burst");

      const wide = portrait ? 1.35 : 1;
      cam.position.set(e.mx * 2.2 + 0.6 * Math.sin(t * 0.07), 7 - e.my * 1.4 + 0.12 * Math.sin(t * 0.5), 3 * wide);
      cam.lookAt(V("x") + e.mx * 5, V("look") - e.my * 3, -60);
      cam.rotateZ(0.012 * Math.sin(t * 0.11));

      // The boat feels both.
      const bx = portrait ? 4 : 13, bz = -38, swell = (g, speed) => { const d = Math.hypot(bx - g.x, bz - g.y) - g.z * speed; return Math.exp(-(d * d) / 160) * g.w * Math.exp(-g.z * 0.1); };
      const heave = swell(S.uRingA.value, 15), rock = 0.025 * Math.sin(t * 0.9) + 0.16 * heave * Math.sin(t * 2.2);
      boats.forEach((b, i) => { const sign = i ? -1 : 1; b.position.set(bx, sign * (-0.08 + 0.05 * Math.sin(t * 0.8) + 0.5 * heave), bz); b.rotation.set(0, 0.35, sign * rock); });
      lampGlow.position.set(bx + 1.5, 1.42 + 0.5 * heave, bz - 0.5);
      lampGlow.quaternion.copy(cam.quaternion);
      lampPath.position.set(bx + 1.5, -3.2, bz - 0.5);
      lampPath.quaternion.copy(cam.quaternion);
      spirits.material.uniforms.uOpacity.value = 0.55 * (1 - e.rain);
    },
  };
}
