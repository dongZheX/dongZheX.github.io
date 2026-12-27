/**
 * Gargantua: a black hole and the whirlpool of light it is drinking, after the one in
 * Interstellar. It opens on the whole hole, round and black inside its ring, and then we fall:
 * after a small ship, down until the disk is a sea of glowing cloud racing by underneath, and on
 * into the dark. Then it begins again.
 *
 * Light paths around a non-rotating black hole are integrated once, from infinity inward, into a
 * small table (distance along the orbit, by impact parameter and angle). Wherever the camera is,
 * each pixel picks up its ray partway along one of them and finds where it meets the disk with a
 * few lookups. That gives the near side, the far side bent up and over the shadow, the photon
 * ring and the lensed stars. The horizon radius is 1.
 *
 * Everything runs on the world's own clock, which slows as the pointer nears the hole.
 */
const RIN = 3.0; // inner edge of the disk
const BC = 1.5 * Math.sqrt(3); // light with a smaller impact parameter falls in
const BMAX = 18.5;
const WIDE = 16.5; // where the fall begins
const TURN = 0.010; // how fast the camera circles the hole, rad/s
const COLS = 512, HALF = 256, PHI = 3 * Math.PI;

/* Rows 0..HALF-1 hold rays that fall in, the rest rays that escape, both packed toward the
   critical one. R: 1/r at each angle (negative once escaped). G: the angle of escape. */
async function traceOrbits(nextFrame) {
  const data = new Float32Array(COLS * HALF * 2 * 2), peaks = new Int32Array(HALF * 2);
  const sub = 2, h = PHI / COLS / sub;
  const acc = (u) => 1.5 * u * u - u;
  for (let row = 0; row < HALF * 2; row++) {
    if (row % 96 === 95) await nextFrame();
    const s = ((row % HALF) + 0.5) / HALF, out = row >= HALF;
    const b = Math.max(out ? BC + (BMAX - BC) * s ** 3 : BC * (1 - s ** 3), 0.03);
    let u = 0, v = 1 / b;
    let escape = PHI, state = 0; // 1 = escaped, 2 = swallowed
    const step = (dt) => {
      if (state === 1) { u += v * dt; return; }
      if (state === 2) return;
      const k1 = v, l1 = acc(u), k2 = v + (l1 * dt) / 2, l2 = acc(u + (k1 * dt) / 2);
      const k3 = v + (l2 * dt) / 2, l3 = acc(u + (k2 * dt) / 2), k4 = v + l3 * dt, l4 = acc(u + k3 * dt);
      u += (dt * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
      v += (dt * (l1 + 2 * l2 + 2 * l3 + l4)) / 6;
    };
    step(h * sub * 0.5); // columns sit at texel centres
    if (u > 1.4) { u = 1.4; state = 2; }
    for (let col = 0; col < COLS; col++) {
      data[(row * COLS + col) * 2] = u;
      if (u > data[(row * COLS + peaks[row]) * 2]) peaks[row] = col;
      for (let i = 0; i < sub; i++) {
        const before = u;
        step(h);
        if (!state && u <= 0) {
          state = 1;
          escape = ((col + 0.5) * sub + i + before / (before - u)) * h;
        } else if (!state && u > 1.4) {
          state = 2;
          u = 1.4;
        }
      }
    }
    for (let col = 0; col < COLS; col++) data[(row * COLS + col) * 2 + 1] = escape;
  }
  return { data, peaks };
}

/* The angle each of those rays has already turned through when it passes the camera. */
function startAngles({ data, peaks }, dist, out) {
  const u0 = 1 / dist;
  for (let row = 0; row < HALF * 2; row++) {
    const u = (col) => data[(row * COLS + col) * 2];
    let lo = 0, hi = peaks[row];
    if (u(0) >= u0) { out[row] = (0.5 * u0) / u(0); continue; }
    if (u(hi) <= u0) { out[row] = hi + 0.5; continue; }
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (u(m) < u0) lo = m; else hi = m; }
    out[row] = lo + 0.5 + (u0 - u(lo)) / (u(hi) - u(lo));
  }
}

/* A smooth curve through values at given times. */
const track = (times, values) => (t) => {
  let i = 0;
  while (i < times.length - 2 && t > times[i + 1]) i++;
  const slope = (k) => (k <= 0 || k >= times.length - 1 ? 0 : (values[k + 1] - values[k - 1]) / (times[k + 1] - times[k - 1]));
  const w = times[i + 1] - times[i], x = Math.min(Math.max((t - times[i]) / w, 0), 1), y = 1 - x;
  return values[i] * (1 + 2 * x) * y * y + values[i + 1] * x * x * (3 - 2 * x) + w * x * y * (slope(i) * y - slope(i + 1) * x);
};

export default async function buildGargantua(kit) {
  const { THREE, env, bake, shader, motes, roundedBox, nextFrame } = kit;
  const scene = new THREE.Scene();

  const paths = await traceOrbits(nextFrame);
  const orbits = new THREE.DataTexture(paths.data, COLS, HALF * 2, THREE.RGFormat, THREE.FloatType);
  orbits.needsUpdate = true;
  const starts = new THREE.DataTexture(new Float32Array(HALF * 2), HALF * 2, 1, THREE.RedFormat, THREE.FloatType);
  const lens = { uDist: { value: WIDE }, uWide: { value: 1 }, tStart: { value: starts } };
  const moveTo = (dist) => {
    if (Math.abs(dist - lens.uDist.value) < 1e-4 && starts.version) return;
    startAngles(paths, dist, starts.image.data);
    starts.needsUpdate = true;
    lens.uDist.value = dist;
  };
  moveTo(WIDE);

  /* ---- Baked detail ------------------------------------------------------ */
  const gas = await kit.threads();
  const sky = await bake(/* glsl */ `varying vec2 vUv;
    void main() {
      float th = vUv.x * 6.2831853, ph = (vUv.y - 0.5) * 3.14159265;
      vec3 d = vec3(cos(ph) * cos(th), sin(ph), cos(ph) * sin(th));
      float warp = fbm3(d * 2.6 + 3.0) - 0.5, b = dot(d, normalize(vec3(-0.36, 0.86, 0.30)));
      float band = exp(-pow((b + warp * 0.26) * 3.4, 2.0));
      float dust = smoothstep(0.40, 0.70, fbm3(d * 6.5 + 14.0)) * exp(-pow((b + warp * 0.3) * 7.0, 2.0));
      vec3 col = band * (0.25 + 1.1 * fbm3(d * 18.0 + 5.0)) * mix(vec3(0.09, 0.12, 0.21), vec3(0.23, 0.15, 0.11), smoothstep(0.35, 0.7, fbm3(d * 2.0 + 8.0)));
      col *= 1.0 - 0.88 * dust;
      col += vec3(0.05, 0.03, 0.09) * pow(fbm3(d * 3.1 + 31.0), 3.0);
      gl_FragColor = vec4(pow(col, vec3(1.5)) * 0.24, 1.0);
    }`, 2048, 1024, { tiles: 4 });

  const clock = { value: 0 };

  /* ---- Black hole, disk and stars ---------------------------------------- */
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    depthTest: false, depthWrite: false,
    uniforms: { ...lens, uClock: clock, tOrbits: { value: orbits }, tGas: { value: gas }, tSky: { value: sky } },
    vertexShader: /* glsl */ `varying vec3 vRay;
      void main() {
        vec3 v = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0);
        vRay = transpose(mat3(viewMatrix)) * v;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform highp sampler2D tOrbits, tStart; uniform sampler2D tGas, tSky; uniform float uDist, uWide;
      uniform float uClock, uRain, uSnow, uFlash, uNight, uPx;
      varying vec3 vRay;
      const float RIN = ${RIN.toFixed(2)}, TURN = ${TURN.toFixed(4)};
      const float BC = ${BC.toFixed(7)}, BMAX = ${BMAX.toFixed(5)}, PHI = ${PHI.toFixed(7)};
      const float COLS = ${COLS}.0, HALF_ROWS = ${HALF}.0, PI = 3.14159265;

      // 1/r after turning by phi around the hole from the camera, and the angle of escape.
      vec2 orbit(float b, float phi) {
        bool falls = b < BC;
        float s = pow(clamp(falls ? 1.0 - b / BC : (b - BC) / (BMAX - BC), 0.0, 1.0), 1.0 / 3.0);
        float y = clamp(s * HALF_ROWS - 0.5, 0.0, HALF_ROWS - 1.0);
        int y0 = int(y), y1 = min(y0 + 1, int(HALF_ROWS) - 1), o = falls ? 0 : int(HALF_ROWS);
        float fy = y - float(y0), start = mix(texelFetch(tStart, ivec2(y0 + o, 0), 0).r, texelFetch(tStart, ivec2(y1 + o, 0), 0).r, fy);
        float x = clamp(phi / PHI * COLS + start - 0.5, 0.0, COLS - 1.0);
        int x0 = int(x), x1 = min(x0 + 1, int(COLS) - 1);
        float fx = x - float(x0);
        return mix(mix(texelFetch(tOrbits, ivec2(x0, y0 + o), 0).rg, texelFetch(tOrbits, ivec2(x1, y0 + o), 0).rg, fx),
                   mix(texelFetch(tOrbits, ivec2(x0, y1 + o), 0).rg, texelFetch(tOrbits, ivec2(x1, y1 + o), 0).rg, fx), fy) - vec2(0.0, start / COLS * PHI);
      }

      /* A whirlpool that looks the same at every scale: a pattern laid out along log spirals can
         turn and be drawn inward forever without being torn. It also slows down toward the hole,
         as everything does there. a is the angle along the flow, l the log of the radius, and
         (ax, lx, ay, ly) how both change from one pixel to the next. */
      vec4 whirl(float a, float l, vec4 d, float arms, float pitch, float reps, float spin, float sink, float seed) {
        a = (a - spin * uClock) / (2.0 * PI);
        l += sink * uClock;
        d.xz /= 2.0 * PI;
        return textureGrad(tGas, vec2(a * reps - l * 0.35 + seed, a * arms + l * pitch + seed * 1.7),
          vec2(d.x * reps - d.y * 0.35, d.x * arms + d.y * pitch), vec2(d.z * reps - d.w * 0.35, d.z * arms + d.w * pitch));
      }

      /* Light and opacity of the gas where a ray meets the plane of the disk. Under the camera it is
         a sea of glowing cloud; on the far side, which light bends up into a wall, it is all fibres
         and ends sooner. front is 1 toward the camera and -1 behind the hole. */
      vec4 gasAt(vec2 p, float r, vec4 d, float bz, float front) {
        vec2 q = vec2(-atan(p.y, p.x), log(r));
        vec4 n0 = whirl(q.x, q.y, d, 1.0, 1.25, 1.0, 0.060, 0.034, 0.0), n1 = whirl(q.x, q.y, d, 3.0, 3.40, 2.0, 0.085, 0.040, 0.37);
        float fibre = n0.g * 0.55 + n1.g * 0.55 + n1.b * 0.30 - 0.62, wall = smoothstep(0.05, -0.45, front);
        // Banks and streaks of cloud, lit from the side that faces the hole.
        vec4 a = whirl(q.x, q.y, d * 2.0, 1.0, 1.70, 9.0, 0.110, 0.046, 0.19), b = whirl(q.x, q.y, d * 1.4, 3.0, 5.20, 27.0, 0.120, 0.048, 0.55);
        vec4 c = whirl(q.x, q.y, d, 8.0, 12.8, 61.0, 0.125, 0.050, 0.83), e = whirl(q.x + 0.004, q.y - 0.022, d * 2.0, 1.0, 1.70, 9.0, 0.110, 0.046, 0.19);
        float cloud = 0.50 * (a.r - 0.5) + 0.36 * (b.r - 0.5) + 0.22 * (c.r - 0.5) + 0.80 * (a.r - e.r) + 0.40 * (n0.r - 0.5);
        cloud = mix(cloud, fibre * 0.40, smoothstep(4.0, 3.1, r)) * mix(0.35, 0.85, smoothstep(3.4, 6.5, r));
        float edge = smoothstep(3.3, 4.4, r), detail = mix(cloud, (fibre * 1.1 + 0.3 * (n0.r - 0.5)) * edge, wall);
        // Brighter toward the hole, and on the side that turns toward us.
        float o = max(r, RIN), shift = clamp(1.0 / (1.0 - sqrt(0.5 / (o * o * o)) * bz), 0.7, 1.4);
        float power = mix(0.40 * pow(5.3 / o, 3.0), 0.62 * pow(5.3 / o, 2.0), uWide) * mix(1.0, shift * shift, 0.5) * exp(detail * 1.55) * mix(1.0, mix(1.7, 1.0, edge), wall);
        float reach = mix(mix(30.0, 8.6 + 2.6 * (a.r - 0.5), uWide), mix(4.15, 5.8, uWide) + 0.7 * (n1.g - 0.4) + 0.7 * (a.r - 0.5), wall);
        float there = smoothstep(RIN - mix(0.22, 0.10, wall), RIN + mix(0.30, 0.12, wall), r + (1.0 - wall) * (fibre - 0.1) * 0.22) * (1.0 - smoothstep(reach * 0.82, reach * mix(1.5, 1.42, wall), r + wall * (0.4 - fibre) * 0.6));
        vec3 tone = mix(vec3(1.0, 0.40, 0.17), vec3(1.0, 0.60, 0.29), smoothstep(-0.35, 0.25, detail));
        tone = mix(tone, vec3(1.0, 0.82, 0.56), smoothstep(0.35, 2.2, power));
        // The last of it reddens as it goes over the edge. Past that there is only black.
        float fall = smoothstep(RIN + 0.35, RIN - 0.1, r) * (1.0 - wall);
        tone = mix(tone, vec3(1.0, 0.34, 0.09), fall * 0.8);
        power *= 1.0 - 0.45 * fall;
        if (uRain > 0.01) power *= 1.0 + uRain * smoothstep(0.45, 0.9, a.r) * (0.3 + 6.0 * uFlash) - 0.25 * uRain;
        tone = mix(tone, vec3(0.62, 0.80, 1.0) * (0.35 + 0.65 * tone.g), uSnow * 0.75);
        return vec4(tone * power, there * mix(1.0, clamp(0.80 + fibre * 0.7, 0.0, 1.0), wall * smoothstep(3.4, 5.0, r)));
      }

      /* One star per cell of a grid on a cube. Distances are measured in screen pixels, so stars
         stay sharp however strongly the sky is bent. Each is exposed for a moment while the sky
         turns, which draws it out into an arc where the hole sweeps the light around itself. */
      vec3 stars(vec3 d, vec3 dx, vec3 dy, float shutter, float cells, float keep, float seed) {
        vec3 a = abs(d), v = vec3(d.z, 0.0, -d.x);
        vec3 q; vec4 m; vec2 mx; vec3 w; float face;
        if (a.x >= a.y && a.x >= a.z) { q = d.yzx; m = vec4(dx.yz, dy.yz); mx = vec2(dx.x, dy.x); w = v.yzx; face = 1.0; }
        else if (a.y >= a.z) { q = d.xzy; m = vec4(dx.xz, dy.xz); mx = vec2(dx.y, dy.y); w = v.xzy; face = 3.0; }
        else { q = d; m = vec4(dx.xy, dy.xy); mx = vec2(dx.z, dy.z); w = v; face = 5.0; }
        face += step(0.0, q.z) + seed;
        vec2 g = q.xy / q.z, k = vec2(0.5 * cells / q.z);
        vec2 jx = (m.xy - g * mx.x) * k, jy = (m.zw - g * mx.y) * k, sweep = (w.xy - g * w.z) * k * TURN * shutter;
        sweep *= min(1.0, 0.26 / max(length(sweep), 1e-5));
        g = (g * 0.5 + 0.5) * cells;
        vec2 id = floor(g), f = g - id;
        float pick = hash13(vec3(id, face));
        if (pick > keep) return vec3(0.0);
        vec2 o = vec2(hash13(vec3(id, face + 11.0)), hash13(vec3(id, face + 23.0))) * 0.6 + 0.2 - f;
        float det = jx.x * jy.y - jx.y * jy.x;
        det = abs(det) < 1e-9 ? 1e-9 : det;
        vec2 e = vec2(o.x * jy.y - o.y * jy.x, o.y * jx.x - o.x * jx.y) / det;
        vec2 trail = vec2(sweep.x * jy.y - sweep.y * jy.x, sweep.y * jx.x - sweep.x * jx.y) / det;
        float len2 = dot(trail, trail);
        e += trail * clamp(-dot(e, trail) / max(len2, 1e-6), -1.0, 1.0);
        float mag = pow(hash13(vec3(id, face + 37.0)), 7.0), temp = hash13(vec3(id, face + 53.0));
        float size = max(uPx / 1900.0, 0.6) * (0.62 + 0.50 * mag);
        vec3 c = mix(vec3(1.0), temp < 0.5 ? vec3(0.55, 0.72, 1.0) : vec3(1.0, 0.70, 0.44), abs(temp - 0.5) * 1.5);
        float crowd = max(length(jx), length(jy));
        vec2 rim = smoothstep(0.0, 0.07, f) * smoothstep(1.0, 0.93, f);
        return c * (0.28 + 0.55 * temp + 6.0 * mag) * exp(-dot(e, e) / (size * size)) / sqrt(1.0 + sqrt(len2) / size * 0.35)
             * (1.0 - smoothstep(0.10, 0.34, crowd)) * rim.x * rim.y;
      }

      void main() {
        vec3 rd = normalize(vRay), er = normalize(cameraPosition);
        float c = -dot(rd, er);
        vec3 et = rd + er * c;
        float s = max(length(et), 1e-5);
        et /= s;
        float b = c > 0.0 ? min(uDist * s / sqrt(1.0 - 1.0 / uDist), BMAX) : BMAX;

        // The ray stays in the plane of er and et, and meets the disk every half turn.
        float first = atan(-er.y, et.y);
        if (first < 0.0) first += PI;
        vec3 e0 = cos(first) * er + sin(first) * et;
        float bz = -b * (er.z * et.x - er.x * et.z);

        // Space itself is not still: faint ripples run outward through the lensed sky.
        vec2 far = orbit(b, 0.0);
        far.y += 0.010 * sin(b * 1.9 - uClock * 0.55) * exp(-(b - BC) * 0.16);
        vec3 out_ = cos(far.y) * er + sin(far.y) * et;
        vec3 ox = dFdx(out_), oy = dFdy(out_);

        // The pattern changes from pixel to pixel by how the crossing point moves across the disk.
        float r = 1.0 / clamp(orbit(b, first).x, 0.012, 1.2);
        vec2 p = e0.xz * r;
        float l = log(r);
        vec4 d = vec4(-(e0.x * dFdx(e0.z) - e0.z * dFdx(e0.x)), dFdx(l), -(e0.x * dFdy(e0.z) - e0.z * dFdy(e0.x)), dFdy(l));
        vec3 col = vec3(0.0);
        float through = 1.0;
        if (r < 60.0) {
          vec4 g = gasAt(p, r, d, bz, dot(e0.xz, normalize(cameraPosition.xz)));
          col = g.rgb * g.a;
          through = 1.0 - g.a;
        }
        // From far enough away the underside shows too, as a second ring below the shadow.
        if (uWide > 0.01 && through > 0.02) {
          float u = orbit(b, first + PI).x, k = fwidth(b) * 0.4;
          float r2 = 1.0 / clamp(u, 0.012, 1.2), l2 = log(r2);
          vec4 d2 = vec4(d.x, dFdx(l2), d.z, dFdy(l2));
          if (r2 < 20.0) {
            vec4 g = gasAt(-e0.xz * r2, r2, d2, bz, -0.6);
            // It is squeezed thin, so soften it by how much of it one pixel spans.
            g.a *= uWide / (1.0 + 2.0 * abs(1.0 / clamp(orbit(b + k, first + PI).x, 0.03, 1.2) - 1.0 / clamp(orbit(max(b - k, 0.0), first + PI).x, 0.03, 1.2)));
            col += g.rgb * g.a * through;
            through *= 1.0 - g.a;
          }
        }
        // Everything that circles more than once piles up into one hairline, the photon ring. Up close
        // it would hang in the dark on its own, so it belongs to the wide view.
        float w = max(0.006, fwidth(b) * 0.7);
        col += vec3(1.0, 0.82, 0.58) * exp(-pow((b - BC - 0.010) / w, 2.0)) * 0.006 / w * 1.5 * through * uWide;
        if (b > BC) {
          vec3 d = normalize(out_);
          vec3 back = textureLod(tSky, vec2(atan(d.z, d.x) / (2.0 * PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5), 0.0).rgb;
          float shutter = mix(0.35, 0.9, uWide) * exp(-(b - BC) * 0.75);
          back += (stars(d, ox, oy, shutter, 46.0, 0.16, 0.0) + stars(d, ox, oy, shutter, 120.0, 0.22, 90.0) * 0.5) * through;
          col += back * through * 0.55 * (1.0 + 0.6 * uNight) * mix(smoothstep(3.7, 6.5, b), 1.0, uWide);
        }
        // Nothing leaks into the shadow: only a breath of light clings to the outside of the wall.
        vec3 warm = mix(vec3(1.0, 0.80, 0.55), vec3(0.62, 0.80, 1.0), uSnow * 0.75);
        float off = asin(min(s, 1.0)) - asin(min(mix(3.62, 4.6, uWide) * sqrt(1.0 - 1.0 / uDist) / uDist, 1.0));
        col += vec3(1.0, 0.62, 0.34) * through * mix(0.022, 0.035, uWide) * exp(-max(off, 0.0) * 14.0) * smoothstep(-0.02, 0.05, off);
        // Thin veils of light race by between the camera and the clouds.
        if (uWide < 0.98) for (int i = 0; i < 2; i++) {
          float high = cameraPosition.y * (0.34 + 0.26 * float(i)), drop = (high - cameraPosition.y) / min(rd.y, -1e-3);
          if (rd.y > -0.012 || drop > 4.5) continue;
          vec2 mp = cameraPosition.xz + rd.xz * drop;
          float mr = max(length(mp), 1.0), w = drop / uPx / mr, slant = w / max(-rd.y, 0.02);
          vec4 n = whirl(-atan(mp.y, mp.x), log(mr), vec4(w, slant, slant, w) * 0.7, 2.0, 2.2, 5.0, 0.17 + 0.05 * float(i), 0.07, 0.31 + 0.27 * float(i));
          float veil = smoothstep(0.35, 1.0, n.r * (0.55 + 0.55 * n.g)) * smoothstep(0.3, 1.0, drop) * smoothstep(4.5, 2.2, drop) * smoothstep(3.4, 4.4, mr);
          col = mix(col, warm * (0.22 + 1.6 * pow(RIN / mr, 2.6)), veil * 0.30 * (1.0 - uWide) * (1.0 - through));
        }
        gl_FragColor = vec4(col * (1.0 - 0.14 * uNight), 1.0);
      }`,
  }));
  hole.frustumCulled = false;
  hole.renderOrder = -10;
  scene.add(hole);

  /* ---- Embers riding the river ------------------------------------------- */
  // Sparks on the same spirals as the gas, drawn out along their path as they fall in.
  const N = env.mobile ? 700 : 2600, spark = new THREE.InstancedBufferGeometry();
  spark.setAttribute("position", new THREE.Float32BufferAttribute([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0], 3));
  spark.setIndex([0, 1, 2, 0, 2, 3]);
  spark.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, Math.random), 4));
  spark.instanceCount = N;
  const embers = new THREE.Mesh(spark, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uClock: clock },
    vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uClock, uPx; varying vec2 vP; varying vec3 vC;
      const float FROM = 12.0, TO = 2.8, SINK = 0.046, WIND = 1.9, FALL = log(FROM / TO), LIFE = FALL / SINK;
      vec3 path(float k) {
        float r = FROM * exp(-k * FALL), a = -(aSeed.y * 6.2831853 + k * FALL * WIND);
        return vec3(cos(a) * r, (0.06 + 0.40 * aSeed.z * aSeed.z) * r / 12.0 * (1.0 + 0.3 * sin(a * 3.0 + aSeed.w * 20.0)), sin(a) * r);
      }
      void main() {
        float k = fract(uClock / LIFE + aSeed.x);
        vec3 p = path(k), t = path(k + 0.0110 * (0.5 + aSeed.w)) - p;
        float edge = smoothstep(3.2, 4.1, length(p.xz));
        vec3 eye = cameraPosition - p;
        float d = length(eye), wide = max(0.0006 + 0.0012 * aSeed.w * aSeed.w, 0.9 * d / uPx);
        float front = dot(normalize(p.xz), normalize(cameraPosition.xz));
        vP = vec2(position.x, position.y * 2.0);
        vC = mix(vec3(1.0, 0.34, 0.09), vec3(1.0, 0.80, 0.52), k) * (0.45 + 3.2 * pow(aSeed.w, 4.0))
           * smoothstep(0.0, 0.12, k) * edge * smoothstep(0.0, 0.5, front) * smoothstep(0.7, 2.4, d);
        p += t * position.x + normalize(cross(t, eye)) * position.y * wide;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `varying vec2 vP; varying vec3 vC;
      void main() { gl_FragColor = vec4(vC * vP.x * vP.x * (1.0 - vP.y * vP.y) * smoothstep(1.0, 0.94, vP.x) * 1.6, 1.0); }`,
  }));
  embers.frustumCulled = false;
  scene.add(embers);

  /* ---- Ring ship ---------------------------------------------------------- */
  // Everything near the camera hangs on a rig that keeps the hole straight ahead (-z).
  const rig = new THREE.Group();
  scene.add(rig);

  // What the hull reflects: black space with the disk burning in it.
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vD; void main() { vec3 d = normalize(vD);
      vec3 c = vec3(0.012, 0.014, 0.022);
      float w = exp(-pow(d.x * 1.7, 2.0)) * smoothstep(0.1, -0.6, d.z);
      c += vec3(1.0, 0.62, 0.30) * exp(-pow(d.y * 9.0, 2.0)) * w * 9.0;
      c += vec3(1.0, 0.56, 0.26) * w * exp(-abs(length(d.xy) - 0.26) * 14.0) * 2.2;
      gl_FragColor = vec4(c, 1.0); }`,
  })));
  const pmrem = new THREE.PMREMGenerator(kit.renderer);
  scene.environment = pmrem.fromScene(envScene, 0.02, 0.1, 40).texture;
  scene.environmentIntensity = 0.10; // against this much light the hull is all but a silhouette
  pmrem.dispose();

  const hull = new THREE.MeshStandardMaterial({ color: 0x2c2825, metalness: 0.45, roughness: 0.50 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141210, metalness: 0.7, roughness: 0.45 });
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 1.5) });
  const ship = new THREE.Group(), wheel = new THREE.Group();
  ship.add(wheel);
  const at = new THREE.Object3D();
  const ringOf = (count, geo, mat, place) => {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      at.position.set(0, 0, 0); at.rotation.set(0, 0, 0); at.scale.setScalar(1);
      place(at, (i / count) * Math.PI * 2, i);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    }
    mesh.frustumCulled = false;
    wheel.add(mesh);
  };
  const around = (o, a, radius, z = 0) => { o.position.set(Math.cos(a) * radius, Math.sin(a) * radius, z); o.rotation.z = a; };
  // Twelve modules: four engine blocks and eight cabins, joined by short tunnels.
  ringOf(12, roundedBox(0.30, 0.38, 0.34, 0.035), hull, (o, a, i) => { around(o, a, 1); o.scale.set(i % 3 ? 0.92 : 1.12, i % 3 ? 0.96 : 1.08, i % 3 ? 0.86 : 1.25); });
  ringOf(12, new THREE.BoxGeometry(0.14, 0.2, 0.15), dark, (o, a) => around(o, a + Math.PI / 12, 0.985));
  ringOf(12, new THREE.BoxGeometry(0.02, 0.22, 0.2), dark, (o, a) => around(o, a, 1.165));
  ringOf(24, new THREE.BoxGeometry(0.16, 0.028, 0.012), dark, (o, a, i) => around(o, Math.floor(i / 2) * (Math.PI / 6) + (i % 2 ? 0.09 : -0.09), 1, 0.158));
  ringOf(24, new THREE.BoxGeometry(0.035, 0.03, 0.01), lamp, (o, a, i) => around(o, Math.floor(i / 2) * (Math.PI / 6) + (i % 2 ? 0.045 : -0.045), 0.95, 0.16));
  ringOf(4, new THREE.CylinderGeometry(0.075, 0.105, 0.12, 18).rotateX(-Math.PI / 2), dark, (o, a) => around(o, a, 1.02, -0.26));
  ringOf(2, new THREE.BoxGeometry(0.82, 0.085, 0.085), hull, (o, a) => around(o, a, 0.43));
  ringOf(2, new THREE.BoxGeometry(0.82, 0.03, 0.03), dark, (o, a) => around(o, a + Math.PI / 2, 0.43));
  const part = (geo, mat, x, y, z, rot) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); wheel.add(m); return m; };
  part(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 24), hull, 0, 0, 0, [Math.PI / 2, 0, 0]);
  part(new THREE.CylinderGeometry(0.09, 0.13, 0.1, 24), dark, 0, 0, 0.26, [Math.PI / 2, 0, 0]);
  // Two docked craft, wedges nose to nose with the hub.
  const wedge = new THREE.CylinderGeometry(0.07, 0.17, 0.46, 4, 1).rotateY(Math.PI / 4).scale(1.25, 1, 0.42);
  part(wedge, hull, 0, 0.05, 0.50, [Math.PI / 2, 0, 0]);
  part(wedge, hull, 0, -0.03, -0.42, [-Math.PI / 2, 0, 0]);
  rig.add(ship);

  const glow = new THREE.DirectionalLight(0xffd9a4, 5.0), fill = new THREE.DirectionalLight(0xffe2c4, 0.35);
  glow.position.set(-0.7, 0.25, -1.0);
  fill.position.set(0.4, -1.5, 0.6); // light thrown back up by the clouds
  rig.add(glow, glow.target, fill, fill.target);

  const ice = motes({ count: 260, color: 0xcfe4ff, size: 0.12, opacity: 0.6, box: [30, 18, 16], center: [0, 0, -10], drift: [-0.25, -0.16, 0.1] });
  scene.add(ice);

  const look = { bloom: 0.17, threshold: 1.20, exposure: 1.0, contrast: 1.05, saturation: 1.04, vignette: 0.22, grain: 0.012 };
  const EL = 0.052;
  const FALL = 78, times = [0, 7, 26, 40, 56, 67, 73, FALL];
  const along = (...values) => track(times, values);
  const path = {
    dist: along(...[WIDE, 15.8, 8.6, 6.5, 5.6, 3.9, 2.5, 2.0].map(Math.log)),
    yaw: along(0, 0, -0.34, -0.515, -0.56, -0.24, 0, 0),
    roll: along(-0.20, -0.20, -0.08, 0, 0.02, -0.06, -0.12, -0.12),
    fov: along(43, 43, 39, 35, 35, 42, 48, 50),
    low: along(0, 0, 0.7, 1, 1, 0.6, 0, 0), // how close to the cloud tops the shot plays
    shipX: along(0.36, 0.40, 1.25, 1.50, 1.75, 0.80, 0.10, 0),
    shipZ: along(-3.3, -3.2, -2.4, -1.8, -2.2, -2.0, -1.4, -1.2),
  };
  let turn = 0.6, opened = 0, seen = -9;

  const world = {
    scene, look, pixels: 2.2e6, fov: 46, maxHFov: 104,
    update(e, cam) {
      const t = e.t, portrait = e.aspect < 0.9;
      // Time runs slower the closer the pointer is to the hole.
      const near = Math.exp(-(e.mx * e.mx * 2.2 + (e.my + 0.12) ** 2 * 2.6));
      clock.value += e.dt * (1.35 - 0.85 * near + e.breeze * 1.4 + e.rain * 0.3);

      // One long fall, timed in seconds: the whole hole, the plunge toward it, a run low over the
      // clouds beside the wall of light, then straight down until the dark fills everything.
      if (t - seen > 1) opened = t;
      seen = t;
      const age = t - opened, s = age % FALL, dist = Math.exp(path.dist(s)), low = path.low(s);
      const wide = THREE.MathUtils.smoothstep(dist, 7.2, 13), mix = THREE.MathUtils.lerp;
      moveTo(dist);
      lens.uWide.value = wide;
      turn += e.dt * TURN;
      const az = turn + e.mx * 0.05, el = EL + 0.012 * wide + Math.sin(t * 0.045) * 0.005 + e.my * 0.012;
      world.fov = path.fov(s) * (portrait ? 1.42 - 0.24 * low : 1);
      cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist);
      cam.lookAt(0, 0, 0);
      cam.rotateY(path.yaw(s) - e.mx * 0.02);
      cam.rotateX(mix(-0.01, 0.020, low) + e.my * 0.004);
      cam.rotateZ(path.roll(s) + Math.sin(t * 0.031) * 0.012);
      look.bloom = mix(0.075, 0.17, wide);
      // Over the dark the ship would vanish, so there the wall of light picks out its hull.
      scene.environmentIntensity = 0.10 + 0.70 * THREE.MathUtils.smoothstep(s, 55, 62);
      // Black at the bottom of the fall, and back up out of it.
      look.exposure = (1 - THREE.MathUtils.smoothstep(s, FALL - 4, FALL - 0.8)) * (age < FALL ? 1 : THREE.MathUtils.smoothstep(s, 0, 4));

      rig.position.set(Math.sin(turn), EL, Math.cos(turn)).multiplyScalar(dist);
      rig.rotation.y = scene.environmentRotation.y = turn;
      // The ship goes ahead of us the whole way, black against the light, and is lost in the dark.
      const sway = 0.04 * Math.sin(t * 0.21), bob = 0.010 * Math.sin(t * 0.47);
      ship.position.set(path.shipX(s) * (portrait ? 0.5 : 1) + sway, -0.150 + bob, path.shipZ(s));
      ship.rotation.set(0.10 + 0.05 * Math.sin(t * 0.31), mix(-0.30, -0.72, low) - 0.10 * Math.sin(t * 0.19), 0.16 * Math.sin(t * 0.23));
      ship.scale.setScalar(0.034);
      wheel.rotation.z = clock.value * 0.22;

      ice.material.uniforms.uCenter.value.copy(rig.position).multiplyScalar(0.55);
      ice.visible = e.snow > 0.02;
      ice.material.uniforms.uOpacity.value = 0.6 * e.snow;
    },
  };
  return world;
}
