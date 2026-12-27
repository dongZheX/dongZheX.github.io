/**
 * GTA 6: Biscayne Bay at dusk. The photo sits on a curved screen; the water is a real
 * reflective plane solved per pixel, the clouds drift, and palms, birds and haze stand
 * in front of it in 3D. Shafts of light fan out from the sun, and the city lets off fireworks
 * over the water, which gives them back.
 */
export default async function buildGTA6(kit) {
  const { THREE, env, texture, bake, shader, motes, precipitation } = kit;
  const photo = await texture(env.mobile ? "assets/env/gta6.webp" : "assets/env/gta6_2x.webp");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0714);

  const R = 42, ARC = 1.62, H = (R * ARC) / (16 / 9);
  const geo = new THREE.CylinderGeometry(R, R, H, 96, 1, true, Math.PI - ARC / 2, ARC);
  geo.scale(-1, 1, 1);

  // Water area, traced along both shorelines (image space, origin top left).
  const mask = document.createElement("canvas");
  mask.width = 640;
  mask.height = 360;
  const m = mask.getContext("2d");
  m.fillStyle = "#000";
  m.fillRect(0, 0, 640, 360);
  m.fillStyle = "#fff";
  m.beginPath();
  [[-4, 271], [40, 264], [80, 253], [120, 239], [160, 222], [196, 206], [222, 198], [240, 196], [404, 196], [420, 202], [450, 211], [500, 228], [540, 243], [580, 256], [620, 265], [644, 270], [644, 364], [-4, 364]]
    .forEach(([x, y], i) => (i ? m.lineTo(x, y) : m.moveTo(x, y)));
  m.fill();
  const maskTex = new THREE.CanvasTexture(mask);

  // Wave slopes in a tile that repeats: broad swell in xy, fine ripple in zw.
  const waves = await bake(/* glsl */ `varying vec2 vUv;
    float cell(vec2 p, float n) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      vec2 a = mod(i, n), b = mod(i + 1.0, n);
      return mix(mix(hash12(a + n), hash12(vec2(b.x, a.y) + n), f.x), mix(hash12(vec2(a.x, b.y) + n), hash12(b + n), f.x), f.y);
    }
    float tile(vec2 uv, float n) {
      float a = 0.5, s = 0.0;
      for (int i = 0; i < 4; i++) { s += a * cell(uv * n, n); n *= 2.0; a *= 0.5; }
      return s;
    }
    void main() {
      const float e = 1.0 / 512.0;
      vec2 u = vUv;
      float a = tile(u, 8.0), b = tile(u, 14.0);
      gl_FragColor = vec4(a - tile(u + vec2(e, 0.0), 8.0), a - tile(u + vec2(0.0, e), 8.0),
                          b - tile(u + vec2(e, 0.0), 14.0), b - tile(u + vec2(0.0, e), 14.0)) * vec4(64.0, 64.0, 36.5714, 36.5714);
    }`, 512, 512, { wrapT: true });

  const screen = new THREE.Mesh(geo, shader({
    uniforms: { tMap: { value: photo }, tMask: { value: maskTex }, tWaves: { value: waves }, uArc: { value: ARC }, uK: { value: H / R } },
    vertexShader: "varying vec2 vUv; void main() { vUv = vec2(1.0 - uv.x, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D tMap, tMask, tWaves;
      uniform float uTime, uRain, uSnow, uBreeze, uFlash, uNight, uWind, uArc, uK;
      varying vec2 vUv;
      const float HORIZON = 0.497;

      void main() {
        vec2 uv = vUv;

        // Clouds: two copies of a slow flow, cross-faded so the drift never ends.
        float skyMask = smoothstep(0.57, 0.68, uv.y);
        vec2 flow = vec2(0.030, 0.004) * skyMask * (0.6 + 0.4 * vnoise(uv * 6.0)) * (1.0 + uBreeze + uRain * 0.5);
        float a = fract(uTime / 46.0), b = fract(uTime / 46.0 + 0.5);
        vec3 col = mix(texture2D(tMap, uv - flow * (a - 0.5)).rgb, texture2D(tMap, uv - flow * (b - 0.5)).rgb, abs(2.0 * a - 1.0));

        float water = texture2D(tMask, uv).r;
        if (water > 0.002) {
          float ny = min((uv.y - HORIZON) * uK, -0.003);
          float ang = (uv.x - 0.5) * uArc;
          float dist = 1.0 / -ny;
          vec3 d = normalize(vec3(sin(ang), ny, cos(ang)));
          vec2 w = vec2(sin(ang), cos(ang)) * dist;
          float chop = 1.0 + uRain * 0.9 + uBreeze * 0.8 - uSnow * 0.4;
          float far = clamp(5.0 / dist, 0.0, 1.0);
          vec2 s = texture2D(tWaves, (w * vec2(2.1, 1.5) + vec2(uTime * 0.22, -uTime * 0.38)) / 8.0).xy * 0.30;
          s += texture2D(tWaves, (w * vec2(7.0, 4.6) + vec2(-uTime * 0.45, -uTime * 0.7)) / 14.0).zw * 0.22 * far;
          s += texture2D(tWaves, (w * 19.0 + vec2(uTime * 1.1, uTime * 0.8)) / 14.0).zw * 0.10 * far * far;
          vec3 n = normalize(vec3(s.x * 0.34 * chop, 1.0, s.y * 0.34 * chop));

          vec3 r = reflect(d, n);
          r.y = abs(r.y) + 0.002;
          vec2 ruv = vec2(0.5 + atan(r.x, r.z) / uArc, HORIZON + r.y / length(r.xz) / uK);
          vec3 refl = texture2D(tMap, vec2(clamp(ruv.x, 0.004, 0.996), clamp(ruv.y, HORIZON, 0.985)), 1.2).rgb;
          float cosi = clamp(dot(-d, n), 0.0, 1.0);
          float fres = 0.03 + 0.97 * pow(1.0 - cosi, 4.0);

          // The photo keeps the shore light trails and the green shallows.
          vec3 body = texture2D(tMap, uv + n.xz * vec2(0.020, 0.032) * (0.3 + 0.7 * far), 1.0).rgb;
          vec3 wc = mix(body * 0.86, refl, clamp(fres * 0.92 + 0.05, 0.0, 0.9));

          // Low sun glitter down the middle of the bay.
          vec3 sun = normalize(vec3(sin(-0.105), 0.055, cos(-0.105)));
          float g = pow(max(dot(r, sun), 0.0), 240.0);
          wc += vec3(1.0, 0.55, 0.26) * g * 2.4 * (1.0 - uRain * 0.8) * (1.0 - uNight * 0.9);
          col = mix(col, wc, water);
        }

        float hi = max(col.r, max(col.g, col.b)), lo = min(col.r, min(col.g, col.b));
        vec2 gap = (uv - vec2(0.585, 0.505)) * vec2(7.5, 17.0);
        float city = smoothstep(0.545, 0.50, uv.y) * (1.0 - water) * (1.0 - exp(-dot(gap, gap)));
        float neon = smoothstep(0.35, 0.75, hi) * smoothstep(0.22, 0.55, hi - lo) * city;
        float lamp = smoothstep(0.55, 0.95, hi) * city;
        float id = hash12(floor(uv * vec2(420.0, 240.0)));
        float flicker = 1.0 + 0.35 * sin(uTime * (0.7 + id * 2.6) + id * 40.0) * step(0.45, id);
        col += col * (neon * 1.7 + lamp * 0.9) * flicker * (1.0 + uRain * 0.5 + uNight * 0.8);

        // Sun haze on the horizon.
        vec2 q = (uv - vec2(0.435, 0.505)) * vec2(1.0, 1.9);
        col += vec3(1.0, 0.48, 0.20) * (exp(-dot(q, q) * 60.0) * 0.13 + exp(-dot(q, q) * 520.0) * 0.34) * (1.0 - 0.85 * uRain) * (1.0 - 0.95 * uNight);

        // Shafts of light through the gaps in the cloud, slowly turning.
        vec2 fan = (uv - vec2(0.435, 0.490)) * vec2(1.78, 1.0);
        float fa = atan(fan.y, fan.x), fr = length(fan);
        float beam = smoothstep(0.30, 0.78, vnoise(vec2(fa * 7.0 + uTime * 0.045, uTime * 0.035)) * 0.62 + vnoise(vec2(fa * 19.0 - uTime * 0.06, 5.0 + uTime * 0.05)) * 0.38);
        col += vec3(1.0, 0.50, 0.30) * beam * exp(-fr * 2.3) * smoothstep(0.03, 0.22, fr) * smoothstep(0.500, 0.60, uv.y) * 0.62 * (1.0 - 0.9 * uRain) * (1.0 - uSnow * 0.6) * (1.0 - uNight);

        // Night falls: the sky sinks to indigo, lights take over.
        vec3 night = col * mix(vec3(0.15, 0.19, 0.40), vec3(1.0), clamp(neon + lamp, 0.0, 1.0));
        col = mix(col, night, uNight);

        vec3 storm = col * mix(vec3(0.44, 0.52, 0.68), vec3(0.95), clamp(neon + lamp, 0.0, 1.0));
        storm += vec3(0.55, 0.65, 0.95) * uFlash * smoothstep(0.44, 0.8, uv.y) * (0.35 + 0.9 * vnoise(uv * vec2(9.0, 6.0) + 3.0));
        col = mix(col, storm, uRain);

        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 frost = mix(col, vec3(luma) * vec3(0.90, 1.02, 1.22), 0.62) + vec3(0.06, 0.08, 0.11) * exp(-abs(uv.y - 0.5) * 7.0);
        col = mix(col, frost, uSnow * 0.9);
        col *= mix(vec3(1.0), vec3(1.10, 1.02, 0.92), uBreeze * 0.8);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  scene.add(screen);

  /* ---- Palms ------------------------------------------------------------- */
  // One frond: a tapering spine with narrow leaflets, bent into shape on the GPU.
  function frondGeometry(pairs = 40) {
    const pos = [], along = [];
    const tri = (a, b, c) => { for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); along.push(p[0], p[3]); } };
    const SEG = 14;
    for (let i = 0; i < SEG; i++) {
      const s0 = i / SEG, s1 = (i + 1) / SEG, w0 = 0.013 * (1 - s0 * 0.85), w1 = 0.013 * (1 - s1 * 0.85);
      tri([s0, 0, -w0, 0], [s0, 0, w0, 0], [s1, 0, w1, 0]);
      tri([s0, 0, -w0, 0], [s1, 0, w1, 0], [s1, 0, -w1, 0]);
    }
    for (let i = 0; i < pairs; i++) {
      const s = 0.10 + (0.9 * i) / pairs;
      const len = 0.40 * Math.pow(Math.sin(Math.PI * (0.10 + 0.86 * s)), 0.7) * (0.85 + Math.random() * 0.25);
      for (const side of [-1, 1]) {
        const fwd = 0.42 + 0.45 * s + Math.random() * 0.1, w = 0.0085;
        const p = (k, off, drop) => [s + fwd * len * k + off, -drop, side * len * k, k];
        tri(p(0, -w, 0), p(0, w, 0), p(0.5, w, len * 0.10));
        tri(p(0, -w, 0), p(0.5, w, len * 0.10), p(0.5, -w, len * 0.10));
        tri(p(0.5, -w, len * 0.10), p(0.5, w, len * 0.10), p(1, 0, len * 0.42));
      }
    }
    return { pos: new Float32Array(pos), along: new Float32Array(along) };
  }
  const frond = frondGeometry();
  const COUNT = 22;
  function palm(lean) {
    const group = new THREE.Group();
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(frond.pos, 3));
    g.setAttribute("aK", new THREE.BufferAttribute(frond.along, 2));
    const inst = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
      const ring = i / COUNT;
      inst.set([i * 2.39996 + Math.random() * 0.3, 1.05 - ring * 1.55 + Math.random() * 0.15, 0.55 + ring * 0.55 + Math.random() * 0.15, 0.85 + Math.random() * 0.3], i * 4);
    }
    g.setAttribute("aInst", new THREE.InstancedBufferAttribute(inst, 4));
    g.instanceCount = COUNT;
    const leaves = new THREE.Mesh(g, shader({
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec2 aK; attribute vec4 aInst; uniform float uTime, uBreeze, uRain; varying float vK; varying float vS; varying float vUp;
        void main() {
          float s = aK.x, gust = 0.35 + uBreeze * 1.5 + uRain * 0.8;
          vec3 p = position;
          float sway = sin(uTime * (0.9 + 0.3 * aInst.w) + aInst.x * 3.0) * 0.045 * gust;
          // Bend the spine into an arc, carrying the leaflets with it.
          float bend = (aInst.z + sway) * s, c = cos(aInst.y - bend), n = sin(aInst.y - bend);
          vec3 q = vec3(0.0);
          q.x = (cos(aInst.y - bend * 0.5)) * s;
          q.y = (sin(aInst.y - bend * 0.5)) * s;
          float flutter = sin(uTime * 4.2 + s * 16.0 + aInst.x * 7.0) * 0.012 * gust * aK.y;
          q.x += -n * p.y; q.y += c * p.y + flutter;
          q.z = p.z * (1.0 - 0.1 * s);
          q *= aInst.w;
          float ya = aInst.x + sin(uTime * 0.6 + aInst.x) * 0.03 * gust + uBreeze * 0.12;
          q = vec3(cos(ya) * q.x - sin(ya) * q.z, q.y, sin(ya) * q.x + cos(ya) * q.z);
          vK = aK.y; vS = s; vUp = c;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight, uRain, uFlash; varying float vK; varying float vS; varying float vUp;
        void main() {
          float k = clamp(vK, 0.0, 1.0), s = clamp(vS, 0.0, 1.0);
          vec3 dusk = mix(vec3(0.010, 0.007, 0.016), vec3(0.150, 0.042, 0.050), k * k * 0.55 * s + s * s * 0.20);
          dusk += vec3(0.30, 0.10, 0.06) * smoothstep(0.55, 1.0, k) * smoothstep(0.35, 1.0, s) * smoothstep(-0.2, 0.7, vUp) * 0.5;
          vec3 c = mix(dusk, vec3(0.004, 0.005, 0.012) + vec3(0.010, 0.010, 0.024) * k * k, max(uNight, uRain * 0.75));
          gl_FragColor = vec4(c + vec3(0.10, 0.12, 0.2) * uFlash * vK, 1.0);
        }`,
    }));
    leaves.frustumCulled = false;
    group.add(leaves);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(-lean * 0.12, -1.1, 0), new THREE.Vector3(-lean * 0.45, -2.5, 0), new THREE.Vector3(-lean, -4.6, 0),
    ]);
    const tube = new THREE.TubeGeometry(curve, 90, 0.062, 10);
    const tp = tube.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const row = Math.floor(i / 11), k = row / 90, cpt = curve.getPointAt(Math.min(k, 1));
      const f = 0.85 + 0.55 * k + (row % 4 === 0 ? 0.12 : 0);
      tp.setXYZ(i, cpt.x + (tp.getX(i) - cpt.x) * f, cpt.y + (tp.getY(i) - cpt.y) * f, cpt.z + (tp.getZ(i) - cpt.z) * f);
    }
    tube.computeVertexNormals();
    group.add(new THREE.Mesh(tube, shader({
      vertexShader: "varying vec3 vN; void main() { vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `uniform float uNight, uRain; varying vec3 vN;
        void main() { float rim = pow(clamp(1.0 - abs(normalize(vN).z), 0.0, 1.0), 2.2); gl_FragColor = vec4(vec3(0.014, 0.009, 0.018) + mix(vec3(0.46, 0.15, 0.10), vec3(0.03, 0.04, 0.09), max(uNight, uRain * 0.7)) * rim * 0.6, 1.0); }`,
    })));
    return group;
  }
  const palms = [
    { mesh: palm(1.1), size: 2.5, side: -1, x: 1.00, y: 1.75, z: -9.5 },
    { mesh: palm(0.7), size: 1.8, side: -1, x: 0.88, y: 0.55, z: -13 },
    { mesh: palm(-1.0), size: 2.3, side: 1, x: 1.02, y: 1.35, z: -10 },
    { mesh: palm(-0.6), size: 1.7, side: 1, x: 0.90, y: 2.35, z: -14 },
  ];
  palms.forEach((p) => scene.add(p.mesh));

  /* ---- Birds --------------------------------------------------------------- */
  const flock = new THREE.InstancedBufferGeometry();
  flock.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.16, 0.5, 0, 0.02, 0.5, 0, 0.02, 0, 0, -0.16, 1, 0, -0.18, 0, 0, 0.16, -0.5, 0, 0.02, 0, 0, -0.16, -0.5, 0, 0.02, -1, 0, -0.18, 0, 0, -0.16], 3));
  const B = 11;
  flock.setAttribute("aId", new THREE.InstancedBufferAttribute(Float32Array.from({ length: B }, (_, i) => i), 1));
  flock.instanceCount = B;
  const birds = new THREE.Mesh(flock, shader({
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `attribute float aId; uniform float uTime;
      void main() {
        float k = aId - 5.0, t = uTime * 0.8;
        float flap = sin(uTime * (3.4 + hash12(vec2(aId, 1.0))) + aId * 2.0) * smoothstep(-0.3, 0.6, sin(uTime * 0.5 + aId));
        vec3 p = position * 0.42;
        p.y += abs(position.x) * (0.10 + 0.17 * flap);
        p += vec3(k * 1.05 + 0.35 * sin(t * 0.7 + aId), -abs(k) * 0.42 + 0.3 * sin(t + aId * 1.7), abs(k) * 0.4);
        p += vec3(mod(uTime * 0.75 + 20.0, 76.0) - 38.0, 8.4 + sin(uTime * 0.13) * 1.4, -34.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: "uniform float uNight; void main() { gl_FragColor = vec4(mix(vec3(0.050, 0.022, 0.050), vec3(0.008, 0.010, 0.022), uNight), 1.0); }",
  }));
  birds.frustumCulled = false;
  scene.add(birds);

  /* ---- Fireworks over the bay, and their reflections ------------------------ */
  const SHELLS = env.mobile ? 4 : 8, SPARKS = env.mobile ? 90 : 190;
  const fire = new THREE.InstancedBufferGeometry();
  fire.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  fire.setIndex([0, 1, 2, 0, 2, 3]);
  const shell = new Float32Array(SHELLS * SPARKS * 4);
  for (let i = 0; i < SHELLS * SPARKS; i++) shell.set([Math.floor(i / SPARKS), (i % SPARKS) / SPARKS, Math.random(), Math.random()], i * 4);
  fire.setAttribute("aSpark", new THREE.InstancedBufferAttribute(shell, 4));
  fire.instanceCount = SHELLS * SPARKS;
  const fireworks = [0, 1].map((mirror) => {
    const mesh = new THREE.Mesh(fire, shader({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uMirror: { value: mirror } },
      vertexShader: /* glsl */ `attribute vec4 aSpark; uniform float uTime, uPx, uMirror, uNight, uRain, uWind; varying vec2 vP; varying vec3 vC;
        const float RISE = 1.5;
        void main() {
          float per = 7.0 + aSpark.x * 0.9, cyc = uTime / per + aSpark.x * 0.37, n = floor(cyc), t = fract(cyc) * per;
          vec4 h = vec4(hash12(vec2(n, aSpark.x)), hash12(vec2(n + 31.0, aSpark.x)), hash12(vec2(n + 67.0, aSpark.x)), hash12(vec2(n + 91.0, aSpark.x)));
          vec3 c = vec3(mix(-15.0, 14.0, h.x), mix(6.0, 11.5, h.y), -37.0);
          float z = 1.0 - 2.0 * aSpark.y, a = aSpark.z * 6.2831853, big = mix(3.6, 6.4, h.z);
          vec3 d = vec3(sqrt(max(1.0 - z * z, 0.0)) * vec2(cos(a), sin(a)), z);
          // Some shells open as a ring, some as a willow that hangs and falls.
          float ring = step(0.72, h.w), willow = step(h.w, 0.34);
          d = mix(d, normalize(vec3(cos(a), sin(a) * 0.45 + cos(a) * 0.3, sin(a))), ring);
          float tau = t - RISE, back = 0.10 + 0.22 * willow, climb = step(tau, 0.0);
          vec3 p, q; float glow;
          if (climb > 0.5) {
            // The shell climbing on its own spark.
            float k = clamp((t - aSpark.y * 0.35) / RISE, 0.0, 1.0), e = 1.0 - (1.0 - k) * (1.0 - k);
            p = vec3(c.x + sin(k * 9.0) * 0.06, mix(0.6, c.y, e), c.z); q = p - vec3(0.0, 0.28, 0.0);
            glow = step(aSpark.y, 0.16) * (1.0 - aSpark.y * 5.0) * smoothstep(0.0, 0.2, k) * 0.7;
          } else {
            float v = big * (0.86 + 0.20 * aSpark.w), u = max(tau - back, 0.0), g = 0.55 + 0.9 * willow;
            p = c + d * v * (1.0 - exp(-tau * 1.5)) - vec3(0.0, g * tau * tau * 0.5, 0.0);
            q = c + d * v * (1.0 - exp(-u * 1.5)) - vec3(0.0, g * u * u * 0.5, 0.0);
            float life = mix(2.4, 3.8, willow) * (0.75 + 0.4 * aSpark.w);
            glow = pow(max(1.0 - tau / life, 0.0), 1.4) * (1.0 + 2.5 * exp(-tau * 7.0)) * (1.0 + 0.8 * sin(uTime * 31.0 + aSpark.w * 90.0) * smoothstep(0.5, 1.0, tau / life));
          }
          vec3 hot = h.w < 0.34 ? vec3(1.0, 0.66, 0.26) : h.z < 0.33 ? vec3(1.0, 0.22, 0.52) : h.z < 0.66 ? vec3(0.22, 0.72, 1.0) : vec3(0.62, 0.36, 1.0);
          vC = mix(hot, vec3(1.0, 0.92, 0.80), 0.25 + 0.6 * exp(-max(tau, 0.0) * 3.0));
          // A show every so often at sunset, and all night long.
          float show = max(smoothstep(0.42, 0.46, fract(uTime / 58.0 + 0.55)) , uNight);
          glow *= show * (1.0 - uRain);
          float wide = max(0.045, 1.1 * length(p) / uPx);
          if (uMirror > 0.5) {
            // Broken by the waves into a long column of glints, each lying flat on the water.
            float w1 = aSpark.w, w2 = fract(aSpark.w * 57.3 + aSpark.z * 13.1), deep = mix(0.35, 1.25, w2);
            p.y = -p.y * deep; p.x = mix(p.x, c.x, 0.45) + (w1 - 0.5) * 1.6 + sin(p.y * 5.0 + uTime * 2.2) * 0.30;
            float lie = 0.10 + 0.30 * w1 * smoothstep(0.0, -9.0, p.y); q = p - vec3(lie, 0.0, 0.0);
            glow *= 0.50 * smoothstep(0.0, -1.6, abs(p.x) - (6.6 - p.y * 2.6)) * smoothstep(-0.4, -1.4, p.y) * smoothstep(0.35, 0.9, sin(p.y * 13.0 + uTime * 5.0 + w1 * 40.0)) * exp(p.y * 0.05);
          }
          vec3 along = p - q; along = length(along) < 1e-4 ? vec3(0.0, 1e-3, 0.0) : along;
          vP = position.xy; vC *= max(glow, 0.0);
          vec3 w = q + along * position.x + normalize(cross(along, p)) * position.y * wide;
          gl_Position = glow > 0.002 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: "varying vec2 vP; varying vec3 vC; void main() { gl_FragColor = vec4(vC * vP.x * vP.x * (1.0 - vP.y * vP.y) * 2.4, 1.0); }",
    }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });

  const dust = motes({ count: 90, color: 0xffa878, size: 0.20, opacity: 0.42, box: [44, 24, 20], center: [0, 0, -17], drift: [0.22, 0.05, 0] });
  const bokeh = motes({ count: 14, color: 0xff7fa8, size: 1.5, opacity: 0.075, box: [34, 16, 8], center: [0, -2, -15], drift: [0.10, 0.03, 0], ring: 1, twinkle: 0.35 });
  const wet = precipitation({ tint: 0xd8c4ea });
  scene.add(dust, bokeh, wet);

  const look = { bloom: 0.34, threshold: 0.86, exposure: 0.95, contrast: 1.12, saturation: 1.10, vignette: 0.38, grain: 0.010 };
  return {
    scene, look, fov: 38, maxHFov: 76,
    update(e, cam) {
      wet.userData.update();
      cam.position.set(e.mx * 1.2, Math.sin(e.t * 0.35) * 0.14 - e.my * 0.6, 0);
      cam.lookAt(e.mx * 4.6 + Math.sin(e.t * 0.16) * 0.5, -e.my * 1.9 - 0.3, -40);
      const tan = Math.tan((cam.fov * Math.PI) / 360) * e.aspect;
      // A phone in portrait only has room for one pair, tucked into the upper corners.
      const narrow = e.aspect < 0.9;
      palms.forEach((p, i) => {
        p.mesh.visible = !narrow || i % 2 === 0;
        p.mesh.scale.setScalar(narrow ? p.size * 0.52 : p.size);
        p.mesh.position.set(p.side * (narrow ? 1.12 : p.x) * tan * -p.z, narrow ? p.y + 1.1 : p.y, p.z);
      });
      birds.visible = e.rain < 0.6;
      for (const f of fireworks) f.visible = e.rain < 0.95;
    },
  };
}
