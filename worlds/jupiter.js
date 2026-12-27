/* Jupiter, the way a probe on a polar orbit sees it. Low over Io the planet fills the whole sky,
 * and the Great Red Spot looks down at us. We fall to it, pass low over the dome of it, and go on
 * into the night, where lightning goes off under the clouds; then we follow the aurora round the
 * pole, and meet the Sun coming up on the other side.
 *
 * The clouds are made the way Jupiter makes them. First a field of wind: the real pattern of jets,
 * east and west by turns, with the Red Spot, white ovals and small eddies set into it. Then every
 * point of the map is followed back upwind to where it came from, and takes the colour it had there.
 * What is left is drawn out, folded and rolled up by the wind; and the same wind keeps it moving.
 *
 * The planet has radius 100. It is wider than it is tall, as Jupiter is; the squashing is done to the
 * rays, so everything else can treat it as a ball. */
const R = 100, LOOP = 112, RAD = Math.PI / 180;

/* A smooth curve through values at given times. */
const track = (points) => (t) => {
  let i = 0;
  while (i < points.length - 2 && t > points[i + 1][0]) i++;
  const p = (k) => points[Math.max(0, Math.min(points.length - 1, k))], [t1, a] = p(i), [t2, b] = p(i + 1), w = t2 - t1, u = Math.max(0, Math.min(1, (t - t1) / w));
  const m = (k) => { const q = p(k - 1), r = p(k + 1); return k <= 0 || k >= points.length - 1 ? 0 : ((r[1] - q[1]) / (r[0] - q[0])) * w; };
  const m1 = m(i), m2 = m(i + 1);
  return a + u * (m1 + u * (3 * (b - a) - 2 * m1 - m2 + u * (2 * (a - b) + m1 + m2)));
};

/* The colour of each latitude, from the south pole to the north. */
const BANDS = [
  [-90, "#565b66"], [-72, "#666a72"], [-62, "#7d7b78"], [-56, "#928a80"], [-51, "#82796f"], [-47, "#ab9c89"], [-43, "#a28a72"], [-40, "#c4b196"], [-37, "#9a7d61"],
  [-34, "#cdbb9f"], [-31, "#a7805e"], [-28.5, "#d8c6a9"], [-25, "#e9dfca"], [-21.5, "#e4d3b6"], [-19.8, "#a06a49"], [-17, "#87492d"], [-13.5, "#b98b66"], [-11, "#8b5033"], [-8, "#98684a"],
  [-6.2, "#d9c5a4"], [-3, "#efe5d1"], [0, "#e0caa6"], [3, "#efe6d5"], [6, "#d3c2a8"], [7.6, "#7f7672"], [9.5, "#7b4126"], [13.5, "#86492c"], [16.8, "#a86d48"], [18.8, "#e2d0b3"],
  [22, "#ece2ce"], [24, "#c58d5d"], [27, "#a56c48"], [30, "#cfba9d"], [34, "#b8997b"], [38, "#a58870"], [42, "#b9a793"], [47, "#928880"], [53, "#8d8883"], [60, "#777a7d"], [70, "#646973"], [90, "#525966"],
];

export default async function buildJupiter(kit) {
  const { THREE, env, shader, bake, nextFrame } = kit, many = !env.mobile, rnd = Math.random;
  const scene = new THREE.Scene();
  const dir = (lon, lat) => new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD));
  const sun = dir(-66, 3), pole = dir(150, 80);

  // Latitude to colour, as light.
  const strip = new Uint8Array(1024 * 4), tint = new THREE.Color(), next = new THREE.Color();
  for (let i = 0; i < 1024; i++) {
    const lat = (i / 1023) * 180 - 90, k = Math.max(0, BANDS.findIndex((b) => b[0] >= lat) - 1), a = BANDS[k], b = BANDS[k + 1], u = THREE.MathUtils.smoothstep(lat, a[0], b[0]);
    tint.set(a[1]).lerp(next.set(b[1]), u);
    strip.set([Math.sqrt(tint.r) * 255, Math.sqrt(tint.g) * 255, Math.sqrt(tint.b) * 255, 255], i * 4);
  }
  const bands = new THREE.DataTexture(strip, 1024, 1);
  bands.minFilter = bands.magFilter = THREE.LinearFilter; bands.needsUpdate = true;

  const BALL = /* glsl */ `
    const float PI = 3.14159265, DEG = 57.2957795;
    vec3 dirOf(vec2 l) { return vec3(cos(l.y) * cos(l.x), sin(l.y), -cos(l.y) * sin(l.x)); }
    vec2 placeOf(vec3 n) { return vec2(atan(-n.z, n.x), asin(clamp(n.y, -1.0, 1.0))); }
    vec3 eastOf(vec3 n) { return normalize(vec3(n.z, 0.0, -n.x) + vec3(0.0, 0.0, 1e-6)); }
    const vec2 SPOT = vec2(0.0, -22.4), SPOT_R = vec2(15.0, 8.6);           // the Great Red Spot, degrees; as wide as it was 150 years ago
    const vec2 NEAR0 = vec2(-32.0, -47.0), NEAR1 = vec2(32.0, 5.0);         // the part that is also mapped finely
    float spot(vec2 d, out vec2 q) { q = (d - SPOT) * vec2(cos(d.y / DEG), 1.0) / SPOT_R; return length(q); }`;

  const WIND = /* glsl */ `
    float bell(float x, float c, float w) { x = (x - c) / w; return exp(-x * x); }
    float jets(float y) {
      float u = 0.95 * bell(abs(y), 7.0, 3.0) + 0.55 * bell(y, 0.0, 5.0)
        - 0.60 * bell(y, 17.0, 2.4) + 1.15 * bell(y, 23.8, 1.9) - 0.35 * bell(y, 31.0, 2.2) + 0.40 * bell(y, 35.6, 2.0) - 0.20 * bell(y, 39.5, 1.6)
        - 0.75 * bell(y, -19.4, 2.2) + 0.55 * bell(y, -27.2, 1.9) - 0.30 * bell(y, -32.0, 1.7) + 0.42 * bell(y, -36.3, 1.8) - 0.12 * bell(y, -39.6, 1.3) + 0.36 * bell(y, -43.6, 1.8);
      return u + 0.26 * sin(y * 1.35) * smoothstep(42.0, 50.0, abs(y)) * smoothstep(74.0, 62.0, abs(y));
    }
    // Ovals: one to a cell, in some cells. xy: wind. z: how much inside one. w: which way it turns.
    vec4 ovals(vec2 d) {
      vec4 o = vec4(0.0); const vec2 CELL = vec2(12.0, 7.0); vec2 c0 = floor(d / CELL);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 c = c0 + vec2(float(i), float(j)), w = vec2(mod(c.x, 30.0), c.y); float h = hash12(w + 3.7), y = (c.y + 0.5) * CELL.y, a = abs(y);
        float odds = mix(0.12, 0.72, smoothstep(26.0, 36.0, a)) * step(a, 66.0) * step(6.0, a);
        if (h > odds) continue;
        vec2 at = (c + 0.5 + 0.55 * (vec2(hash12(w + 11.3), hash12(w + 27.1)) - 0.5)) * CELL, k = (d - at) * vec2(cos(at.y / DEG), 1.0);
        if (length((at - SPOT) / vec2(29.0, 14.5)) < 1.0) continue;
        float size = mix(1.0, 2.9, pow(hash12(w + 41.9), 1.6)), turn = (hash12(w + 53.3) < 0.68 ? 1.0 : -0.8) * -sign(y); k /= vec2(1.35, 1.0) * size; float r = length(k), on = exp(-pow(r, 4.0));
        o.xy += turn * on * vec2(-k.y * 1.35, k.x) * size * 1.0; if (on > o.z) { o.z = on; o.w = turn * -sign(y); }
      }
      return o;
    }`;

  /* The wind, east and north. */
  const wind = (w, h, fine) => bake(/* glsl */ `varying vec2 vUv;
    ${BALL}
    ${WIND}
    float eddies(vec3 n) {
      vec3 p = n * vec3(1.0, 1.5, 1.0);
      return vnoise3(p * 8.0 + 3.1) / 9.0 + vnoise3(p * 19.0 + 7.7) / 25.0 + vnoise3(p * 43.0 + 1.9) / 72.0 ${fine ? "+ vnoise3(p * 96.0 + 5.3) / 210.0 + vnoise3(p * 210.0 + 8.8) / 620.0" : ""};
    }
    void main() {
      vec2 d = ${fine ? "mix(NEAR0, NEAR1, vUv)" : "vec2(vUv.x * 360.0 - 180.0, vUv.y * 180.0 - 90.0)"}; vec3 n = dirOf(d / DEG), e = eastOf(n), t = cross(n, e);
      const float E = 0.0016;
      vec2 stir = vec2(-(eddies(n + t * E) - eddies(n - t * E)), eddies(n + e * E) - eddies(n - e * E)) / (2.0 * E);
      vec2 q; float r = spot(d, q), a = abs(d.y);
      // Stronger in the belts and toward the poles, and wild in the wake of the Red Spot, to its west.
      float amp = 0.17 + 0.50 * (bell(d.y, -13.0, 5.5) + bell(d.y, 12.0, 5.0)) + 0.85 * smoothstep(42.0, 60.0, a) + 1.15 * bell(d.y, -15.0, 4.2) * smoothstep(-6.0, -13.0, d.x) * smoothstep(-85.0, -30.0, d.x);
      float out_ = 1.0 - exp(-pow(r / 1.22, 5.0));
      vec4 o = ovals(d);
      vec2 v = vec2(jets(d.y) * 15.0 * (1.0 - o.z), 0.0) * out_ + stir * amp * 13.5 * mix(0.35, 1.0, out_) * (1.0 - 0.7 * o.z) + o.xy * 4.2;
      // The jets part and go round the Spot; inside, it turns once every few days, faster at its rim.
      float bend = exp(-pow(max(r - 1.0, 0.0) / 0.55, 2.0)) * smoothstep(0.75, 1.1, r);
      v += vec2(-q.y * SPOT_R.x / SPOT_R.y, q.x) * -1.0 * SPOT_R.y * vec2(-1.0, -1.0) * (exp(-pow(r / 1.05, 5.0)) * (0.35 + 1.25 * r * r) + 0.55 * bend / max(r, 0.5)) * 1.5;
      gl_FragColor = vec4(v, o.z * o.w, 1.0); // degrees in a unit of time
    }`, w, h, { wrap: !fine, tiles: 4 });
  const G = many ? [2048, 1024] : [1024, 512], flowAll = await wind(...G, false), flowNear = await wind(many ? 1536 : 768, many ? 1248 : 624, true);

  /* Every point, followed back upwind. */
  const clouds = (w, h, fine) => bake(/* glsl */ `varying vec2 vUv; uniform sampler2D tAll, tNear, tBands;
    ${BALL}
    ${WIND}
    vec2 blow(vec2 d) {
      vec2 q = (d - NEAR0) / (NEAR1 - NEAR0), m = smoothstep(vec2(0.0), vec2(0.08), q) * smoothstep(vec2(1.0), vec2(0.92), q); float k = m.x * m.y;
      vec2 a = textureLod(tAll, vec2(d.x / 360.0 + 0.5, d.y / 180.0 + 0.5), 0.0).xy;
      return ${fine ? "k > 0.0 ? mix(a, textureLod(tNear, q, 0.0).xy, k) : a" : "a"};
    }
    // thin: how far apart, in the noise, two neighbouring points of the map have come. What is finer than that is left out.
    float heap(vec3 p, int k, float thin) { float s = 0.0, a = 0.5, w = 0.0; for (int i = 0; i < k; i++) { s += a * mix(0.5, vnoise3(p), smoothstep(0.85, 0.25, thin)); w += a; p = p * 2.07 + 13.1; thin *= 2.07; a *= 0.52; } return s / w; }
    vec4 cloud(vec2 at) {
      vec2 d0 = ${fine ? "mix(NEAR0, NEAR1, at)" : "vec2(at.x * 360.0 - 180.0, at.y * 180.0 - 90.0)"}, d = d0; vec3 n = dirOf(d / DEG); float shear = 0.0;
      const float DT = ${(2.1 / (many ? 130 : 80)).toFixed(5)};
      for (int i = 0; i < ${many ? 130 : 80}; i++) {
        vec3 e = eastOf(n), t = cross(n, e); vec2 v = blow(placeOf(n) * DEG) * DT / DEG;
        // Half a step to look, a whole one to go.
        vec3 m = normalize(n - 0.5 * (e * v.x + t * v.y)); e = eastOf(m); t = cross(m, e); v = blow(placeOf(m) * DEG) * DT / DEG;
        n = normalize(n - (e * v.x + t * v.y));
      }
      d = placeOf(n) * DEG; vec3 sx = dFdx(n), sy = dFdy(n);
      #define THIN(k) max(length(sx * k), length(sy * k))
      const vec3 KA = vec3(6.0, 14.0, 6.0), KB = vec3(17.0, 40.0, 17.0), KC = vec3(44.0, 84.0, 44.0), KD = vec3(330.0, 560.0, 330.0);
      float a = heap(n * KA, 4, THIN(KA)), b = heap(n * KB + 4.0, 4, THIN(KB)), c = heap(n * KC + 9.0, 3, THIN(KC)), y0 = ${fine ? "heap(n * KD + 2.0, 3, THIN(KD))" : "0.5"}, y = d.y + 5.0 * (a - 0.5) + 2.0 * (b - 0.5);
      vec3 col = texture2D(tBands, vec2(y / 180.0 + 0.5, 0.5)).rgb; col *= col;
      c = clamp(c + 0.42 * (y0 - 0.5), 0.0, 1.0);
      float pale = dot(col, vec3(0.3, 0.5, 0.2)), lat = abs(d.y);
      // Fresh white cloud comes up in the belts; brown smoke lies over the zones; the poles are mottled blue and grey.
      float fresh = smoothstep(0.52, 0.70, b * 0.62 + a * 0.38) * (1.0 - smoothstep(0.25, 0.55, pale)) * (0.35 + 0.65 * smoothstep(2.0, 9.0, lat));
      col = mix(col, vec3(0.86, 0.79, 0.67), 0.75 * fresh);
      float smoke = smoothstep(0.50, 0.30, b * 0.55 + a * 0.45); col = mix(col, col * vec3(0.72, 0.50, 0.34), 0.60 * smoke * smoothstep(60.0, 40.0, lat));
      col = mix(col, col * mix(vec3(0.42, 0.52, 0.70), vec3(1.45, 1.34, 1.20), smoothstep(0.34, 0.66, a * 0.5 + b * 0.5)), 0.9 * smoothstep(44.0, 62.0, lat));
      // Blue-grey holes along the edge of the equatorial zone.
      col = mix(col, vec3(0.085, 0.115, 0.150), 0.62 * bell(d.y, 6.8, 2.2) * smoothstep(0.50, 0.62, vnoise3(n * vec3(9.0, 3.0, 9.0) + 2.0)));
      col *= 0.76 + 0.48 * c; col *= 0.78 + 0.44 * b;
      vec2 q; float r = spot(d, q), r0 = spot(d0, q); vec4 o = ovals(d);
      col = mix(col, mix(vec3(0.80, 0.74, 0.64), vec3(0.20, 0.075, 0.034), step(o.w, 0.0)) * (0.80 + 0.40 * c), 0.85 * smoothstep(0.25, 0.75, o.z) * smoothstep(66.0, 56.0, lat));
      vec3 brick = mix(vec3(0.27, 0.040, 0.018), vec3(0.54, 0.140, 0.062), smoothstep(0.36, 0.66, a * 0.35 + b * 0.65)); brick = mix(brick, vec3(0.70, 0.40, 0.25), 0.24 * smoothstep(0.54, 0.78, c));
      brick = mix(brick, brick * vec3(1.02, 0.74, 0.62), smoothstep(0.75, 0.15, r0));
      col = mix(col, vec3(0.80, 0.735, 0.62) * (0.80 + 0.40 * c), 0.80 * exp(-pow((r0 - 1.20) / 0.15, 2.0)));
      col = mix(col, brick * (0.74 + 0.52 * c), smoothstep(1.10, 0.95, r0 + 0.10 * (b - 0.5)));
      float up = clamp(0.18 + 0.50 * dot(col, vec3(0.3, 0.5, 0.2)) + 0.95 * (c - 0.5) + 0.85 * (b - 0.5) + 0.25 * fresh + 0.12 * smoothstep(1.1, 0.7, r0), 0.0, 1.0);
      return vec4(clamp(col, 0.0, 1.0), up);
    }
    void main() {
      vec4 s = vec4(0.0); vec2 px = 1.0 / vec2(${w}.0, ${h}.0);
      for (int i = 0; i < ${fine || !many ? 2 : 4}; i++) { float f = float(i) + 0.5; s += cloud(vUv + px * (vec2(fract(f * 0.7549), fract(f * 0.5698)) - 0.5)); }
      s /= ${fine || !many ? "2.0" : "4.0"}; gl_FragColor = vec4(sqrt(s.rgb), s.a);
    }`, w, h, { wrap: !fine, uniforms: { tAll: { value: flowAll }, tNear: { value: flowNear }, tBands: { value: bands } }, type: THREE.UnsignedByteType, tiles: many ? 26 : 12 });
  const mapAll = await clouds(many ? 4096 : 2048, many ? 2048 : 1024, false), mapNear = await clouds(many ? 4096 : 2048, many ? 3328 : 1664, true);
  await nextFrame();

  const FL = 7, S = {
    tMap: { value: mapAll }, tNear: { value: mapNear }, tFlow: { value: flowAll }, tFlowNear: { value: flowNear }, tCloud: { value: await kit.cumulus() },
    uSun: { value: sun }, uPole: { value: pole }, uIo: { value: new THREE.Vector4(0, 0, 0, 2.6) }, uFlashes: { value: Array.from({ length: FL }, () => new THREE.Vector4(0, 1, 0, 0)) },
    uClose: { value: 0 }, uPlume: { value: new THREE.Vector3(0, 1, 0) }, uFade: { value: 1 },
  };
  const view = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    depthTest: false, depthWrite: false, uniforms: S, defines: { MARCH: many ? 30 : 20, CURTAIN: many ? 44 : 26 },
    vertexShader: "varying vec3 vRay; void main() { vRay = transpose(mat3(viewMatrix)) * vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0); gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: /* glsl */ `varying vec3 vRay; uniform sampler2D tMap, tNear, tFlow, tFlowNear; uniform highp sampler3D tCloud;
      uniform vec3 uSun, uPole; uniform vec4 uIo, uFlashes[${FL}]; uniform float uTime, uPx, uClose, uFade; uniform vec3 uPlume;
      ${BALL}
      const float R = ${R.toFixed(1)}, SWELL = 3.6;
      // The Spot is a high: its clouds stand above the others, a smooth dome that leans toward us.
      float dome(vec2 l) { vec2 q; float r = spot(l * DEG, q); return r > 2.0 ? 0.0 : SWELL * exp(-pow(r / 0.92, 2.6)); }
      float nearness(vec2 q) { vec2 m = smoothstep(vec2(0.0), vec2(0.10), q) * smoothstep(vec2(1.0), vec2(0.90), q); return m.x * m.y; }
      vec2 toAll(vec2 l) { return vec2(l.x / (2.0 * PI) + 0.5, l.y / PI + 0.5); }
      vec2 toNear(vec2 l) { return (l * DEG - NEAR0) / (NEAR1 - NEAR0); }
      vec4 chart(vec2 l, float lod) { // lod: of the map of the whole planet
        vec2 q = toNear(l); float k = nearness(q);
        vec4 a = k < 1.0 ? textureLod(tMap, toAll(l), max(lod, 0.0)) : vec4(0.0);
        return k > 0.0 ? mix(a, textureLod(tNear, q, max(lod + 2.5, 0.0)), k) : a;
      }
      vec4 chartGrad(vec2 l, vec2 dx, vec2 dy) {
        vec2 q = toNear(l), s = DEG / (NEAR1 - NEAR0), g = vec2(0.5, 1.0) / PI; float k = nearness(q);
        vec4 a = k < 1.0 ? textureGrad(tMap, toAll(l), dx * g, dy * g) : vec4(0.0);
        return k > 0.0 ? mix(a, textureGrad(tNear, q, dx * s, dy * s), k) : a;
      }
      vec2 windAt(vec2 l) { vec2 q = toNear(l); float k = nearness(q); vec2 a = textureLod(tFlow, toAll(l), 0.0).xy; if (k > 0.0) a = mix(a, textureLod(tFlowNear, q, 1.0).xy, k); return a / DEG / vec2(max(cos(l.y), 0.05), 1.0); }

      vec3 stars(vec3 d) {
        vec3 c = vec3(0.0);
        for (int k = 0; k < 2; k++) {
          float s = k == 0 ? 60.0 : 150.0; vec3 i = floor(d * s), j = vec3(hash13(i), hash13(i + 9.1), hash13(i + 17.7)); float h = hash13(i + 31.3);
          vec3 at = normalize(i + 0.25 + 0.5 * j); float a = length(d - at) * uPx, m = pow(h, k == 0 ? 70.0 : 34.0) * (k == 0 ? 1.4 : 0.32);
          c += mix(vec3(1.0, 0.80, 0.62), vec3(0.72, 0.84, 1.0), j.x) * m * exp(-a * a * 0.9);
        }
        return c;
      }
      // Where a ray meets a ball round the middle of the planet.
      vec2 ball(vec3 o, vec3 d, float r) { float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c; return h < 0.0 ? vec2(1e9, -1e9) : vec2(-b - sqrt(h), -b + sqrt(h)); }
      float shade(vec3 p) { // of Io
        vec3 q = uIo.xyz - p; float s = dot(q, uSun); return s < 0.0 ? 1.0 : smoothstep(uIo.w * 0.72, uIo.w * 1.18, length(q - uSun * s));
      }

      void main() {
        const vec3 SQUASH = vec3(1.0, 1.0695, 1.0);
        vec3 rd = normalize(vRay * SQUASH), ro = cameraPosition, L = uSun, col = vec3(0.0);
        float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float mid = -dot(ro, rd); vec3 near_ = ro + rd * max(mid, 0.0); float low = length(near_) - R; // how close the ray comes to the clouds
        vec2 hit = ball(ro, rd, R), shell = ball(ro, rd, R + SWELL + 0.05); float dist = 1e9; bool ground = hit.x < 1e8 && hit.y > 0.0;
        vec3 p = ro + rd * max(hit.x, 0.0);

        if (shell.y > 0.0 && shell.x < 1e8) {
          // The wind has two hands on the map: while one lets go and starts again, the other has it.
          const float T = 9.0, PACE = 0.042; float f1 = fract(uTime / T), f2 = fract(f1 + 0.5), w = abs(2.0 * f1 - 1.0); f1 = (f1 - 0.5) * T * PACE; f2 = (f2 - 0.5) * T * PACE;
          float t = max(ground ? hit.x : shell.x, 0.0);
          vec2 l = placeOf(normalize(p)), v = windAt(l); float foot = t / uPx, lod = log2(max(foot / 0.153, 1e-4));
          #define TALLNESS(ll, dd) (mix(chart((ll) - v * f1, dd).a, chart((ll) - v * f2, dd).a, w))
          // Walk down to the clouds; only over the Spot are they higher than the ball.
          float was = 0.0, last = 0.0; t = max(shell.x, 0.0); bool in_ = false;
          for (int i = 0; i < MARCH; i++) {
            vec3 s = ro + rd * t; float h = length(s); vec3 n = s / h; float over = h - R - dome(placeOf(n)), down = abs(dot(rd, n));
            if (over < 0.0) { t -= last * clamp(-over / max(was - over, 1e-4), 0.0, 1.0); in_ = true; break; }
            was = over; last = max(over / (down + 0.32 * sqrt(1.0 - down * down)), 0.03 + t * 0.001); t += last;
            if (ground ? t > hit.x : t > shell.y) break;
          }
          if (!in_) { if (ground) t = hit.x; else dist = -1.0; }
          if (dist > 0.0) {
            dist = t; p = ro + rd * t; vec3 n = normalize(p); l = placeOf(n); vec3 e = eastOf(n), u = cross(n, e); foot = t / uPx; lod = log2(max(foot / 0.153, 1e-4));
            float mu = max(dot(n, -rd), 0.0), m0 = dot(n, L), c_ = max(cos(l.y), 0.03);
            // The footprint of the pixel on the ground, written out by hand so that no seam shows.
            vec3 side = normalize(cross(rd, n) + 1e-6), along = normalize(rd - n * dot(rd, n) + 1e-6); vec2 gx = vec2(dot(side, e) / c_, dot(side, u)) * foot / R, gy = vec2(dot(along, e) / c_, dot(along, u)) * foot / R / max(mu, 0.06);
            vec4 a = mix(chartGrad(l - v * f1, gx, gy), chartGrad(l - v * f2, gx, gy), w); vec3 alb = a.rgb * a.rgb;
            float body_ = dot(alb, vec3(0.3, 0.5, 0.2)); vec3 round_ = mix(chart(l - v * f1, lod + 4.5).rgb, chart(l - v * f2, lod + 4.5).rgb, w); round_ *= round_;
            alb *= pow(clamp(body_ / max(dot(round_, vec3(0.3, 0.5, 0.2)), 0.02), 0.40, 2.2), 0.08 + 0.22 * uClose);
            alb = mix(vec3(dot(alb, vec3(0.3, 0.55, 0.15))), alb, 1.16);
            float s1 = max(foot * 3.0, 0.75), h0 = a.a, soft = log2(s1 / 0.153); vec2 ex = vec2(s1 / R / c_, 0.0), ey = vec2(0.0, s1 / R);
            vec3 N = normalize(n - (e * (TALLNESS(l + ex, soft) - TALLNESS(l - ex, soft)) + u * (TALLNESS(l + ey, soft) - TALLNESS(l - ey, soft))) * 0.5 * mix(0.10, 0.22, uClose) / s1);
            float b0 = dome(l), g_ = 0.8; N = normalize(N - e * (dome(l + vec2(g_ / R / c_, 0.0)) - b0) / g_ - u * (dome(l + vec2(0.0, g_ / R)) - b0) / g_);
            // The shade the Spot throws on the clouds beside it, when the Sun is low.
            float open = 1.0;
            if (m0 > -0.05) {
              vec3 way = normalize(L - n * m0); vec2 step_ = vec2(dot(way, e) / c_, dot(way, u)) / R; float slope = max(m0, 0.02) / max(sqrt(1.0 - m0 * m0), 0.05);
              for (int i = 1; i <= 6; i++) { float s = float(i) * 1.3; open = min(open, 1.0 - 0.55 * smoothstep(-0.4, 0.9, dome(l + step_ * s) - b0 - s * slope)); }
            }
            vec3 light = mix(vec3(1.05, 0.36, 0.12), vec3(1.04, 0.98, 0.90), smoothstep(-0.03, 0.17, m0)) * (1.0 + 0.45 * uClose);
            float day = smoothstep(-0.10, 0.16, m0), lam = max(dot(N, L), 0.0), moon = shade(p);
            col = alb * light * (lam * open * moon * 1.18 * smoothstep(-0.04, 0.08, m0) + 0.085 * day) * mix(0.52, 1.0, pow(mu, 0.55));
            // Thin haze above the clouds: blue over the day, red along the edge of night.
            float veil = pow(1.0 - mu, 7.0); col = mix(col, mix(vec3(0.42, 0.14, 0.05), vec3(0.25, 0.29, 0.33), smoothstep(0.0, 0.35, m0)) * day, veil);
            float far_ = 1.0 - exp(-max(t - 14.0, 0.0) * 0.011); col = mix(col, mix(vec3(0.30, 0.095, 0.035), vec3(0.24, 0.235, 0.24), smoothstep(0.05, 0.42, m0)) * day * (0.18 + 0.82 * open), far_ * uClose * uClose * uClose);
            // Night: lightning inside the clouds, and what the aurora lights.
            float dark = 1.0 - day; vec3 glow = vec3(0.0022, 0.0030, 0.0046) * (0.2 + 2.2 * h0 * h0);
            for (int i = 0; i < ${FL}; i++) if (uFlashes[i].w > 0.002) {
              float r = length(p - uFlashes[i].xyz * R), body = 0.35 + 1.5 * h0 * h0;
              glow += uFlashes[i].w * (vec3(0.30, 0.52, 1.0) * exp(-r * 0.42) * 1.5 * body + vec3(0.72, 0.86, 1.0) * exp(-r * r * 0.7) * 4.2 * body);
            }
            float ring = acos(clamp(dot(n, uPole), -1.0, 1.0)) * DEG - 15.0; glow += vec3(0.16, 0.20, 0.80) * 0.050 * exp(-ring * ring / 22.0) * (0.3 + h0);
            col += glow * (0.35 * dark + 0.65 * dark * dark);
          }
        }
        if (dist < 0.0) dist = 1e9;
        bool sky = dist > 1e8;

        if (sky) {
          col += stars(rd);
          // The Sun, small out here, and the glare of it.
          float s = dot(rd, L), a = acos(clamp(s, -1.0, 1.0)), clearOf = smoothstep(-0.25, 0.35, low + (mid < 0.0 ? 99.0 : 0.0));
          vec3 sx = normalize(cross(L, vec3(0.0, 1.0, 0.0))); vec2 sq = vec2(dot(rd, sx), dot(rd, cross(sx, L))); float spin = atan(sq.y, sq.x + 1e-7);
          float star = pow(max(0.5 + 0.5 * cos(spin * 6.0 + 0.5), 1e-4), 26.0) + 0.5 * pow(max(0.5 + 0.5 * cos(spin * 10.0 + 1.9), 1e-4), 40.0);
          col += clearOf * step(0.0, s) * (vec3(1.0, 0.96, 0.90) * 90.0 * smoothstep(0.0062, 0.0046, a) + vec3(1.0, 0.84, 0.62) * (0.034 / (a * 4.0 + 0.008) * exp(-a * 3.6) + star * 0.020 / (a + 0.012) * exp(-a * 9.0)));
          // The air at the edge of the planet, lit from here or from behind.
          if (mid > 0.0) {
            vec3 n = near_ / (low + R); float m0 = dot(n, L), lit = smoothstep(-0.16, 0.12, m0), through = pow(max(s, 0.0), 10.0);
            float thin = exp(-max(low - 0.15, 0.0) / 0.32), high_ = exp(-max(low, 0.0) / 1.1);
            col += lit * (mix(vec3(0.42, 0.14, 0.05), vec3(0.25, 0.29, 0.33), smoothstep(0.0, 0.35, m0)) * thin * 0.85 + vec3(0.10, 0.17, 0.30) * high_ * 0.16) * smoothstep(-0.05, 0.25, m0 + 0.10);
            col += smoothstep(-0.30, 0.02, m0) * through * (vec3(1.0, 0.36, 0.10) * thin * 5.5 + vec3(0.95, 0.52, 0.30) * high_ * 0.9);
          }
        }

        // The aurora: curtains that stand on a ring round the magnetic pole.
        vec2 top = ball(ro, rd, R + 7.0);
        if (dot(ro, uPole) > 0.25 * R && top.y > 0.0 && top.x < 1e8) {
          float t = max(top.x, 0.0), a1 = min(top.y, dist), hop = 0.0; vec3 sum = vec3(0.0), X = normalize(cross(uPole, vec3(1.0, 0.0, 0.0))), Y = cross(uPole, X);
          t += dither * 0.35;
          for (int i = 0; i < CURTAIN && t < a1; i++) {
            vec3 s = ro + rd * t; float r = length(s), h = r - R; vec3 n = s / r; float c = acos(clamp(dot(n, uPole), -1.0, 1.0)) * DEG;
            float az = atan(dot(n, Y), dot(n, X)), fold = 1.5 * sin(az * 5.0 + uTime * 0.13) + 0.8 * sin(az * 13.0 - uTime * 0.21) + 0.30 * sin(az * 31.0 + uTime * 0.5);
            float x = c - 15.0 - fold; hop = clamp(abs(x) * 1.75 * 0.55, 0.30, 9.0); // long strides until a curtain is near
            if (abs(x) < 3.0) {
              float ray = vnoise(vec2(az * 60.0 + fold * 2.0, uTime * 0.5)) * 0.6 + vnoise(vec2(az * 170.0, uTime * 0.9)) * 0.4, some = 0.25 + smoothstep(0.30, 0.8, vnoise(vec2(az * 3.0 + 4.0, uTime * 0.12)));
              float wall = exp(-x * x / 0.16) + 0.10 * exp(-x * x / 2.2), up = smoothstep(0.15, 0.8, h) * exp(-max(h - 0.6, 0.0) / (0.5 + 2.6 * ray * ray));
              sum += wall * up * (0.20 + 1.5 * ray * ray) * some * mix(vec3(0.10, 0.42, 1.0), vec3(0.62, 0.16, 0.95), smoothstep(0.5, 3.8, h)) * hop;
            }
            t += hop;
          }
          col += sum * 0.62;
        }

        // Io: sulphur, lava, and a plume of its snow standing out against the dark.
        if (uIo.w > 0.0) {
          vec3 o = ro - uIo.xyz; float b = dot(o, rd), h = b * b - dot(o, o) + uIo.w * uIo.w, t = -b - sqrt(max(h, 0.0)), nearest = length(o - rd * b), away = nearest - uIo.w * (1.0 + 0.0065 * (vnoise3((o - rd * b) / nearest * 13.0) + 0.45 * vnoise3((o - rd * b) / nearest * 41.0) - 0.7)), aa = max(-b, 0.1) / uPx;
          if (b < 0.0 && t < dist) {
            float cover = smoothstep(aa, -aa, away);
            if (cover > 0.0) {
              vec3 n = normalize(o + rd * t), q = n * 2.1 + 4.0; float a = fbm3(q), c = fbm3(q * 3.1 + 7.0), d = fbm3(q * 9.0 + 2.0);
              float f_ = fbm3(q * 24.0 + 1.0); vec3 k = mix(vec3(0.46, 0.35, 0.13), vec3(0.60, 0.56, 0.42), smoothstep(0.34, 0.66, a * 0.6 + c * 0.4)); k = mix(k, vec3(0.30, 0.165, 0.060), smoothstep(0.42, 0.74, c * 0.55 + d * 0.45) * 0.75); k = mix(k, vec3(0.20, 0.13, 0.065), smoothstep(0.40, 0.95, abs(n.y)) * 0.8); k *= 0.55 + 0.9 * f_;
              float pits = 0.0, lava = 0.0;
              for (int i = 0; i < 22; i++) { float f = float(i); vec3 at = normalize(vec3(hash12(vec2(f, 1.0)), hash12(vec2(f, 2.0)), hash12(vec2(f, 3.0))) - 0.5); float r = length(n - at) + 0.030 * (d - 0.5), z = 0.018 + 0.050 * pow(hash12(vec2(f, 4.0)), 2.0); pits = max(pits, smoothstep(z, z * 0.8, r)); lava = max(lava, smoothstep(z * 0.45, z * 0.2, r) * step(0.5, hash12(vec2(f, 5.0)))); if (i < 3) k = mix(k, vec3(0.50, 0.13, 0.045), 0.75 * exp(-pow((r - 0.30) / 0.075, 2.0))); }
              k = mix(k, vec3(0.045, 0.036, 0.030), pits * 0.88);
              // Its ground is rough: frost, scarps and lava plains.
              float g = 0.010 + 0.6 * t / uPx; vec3 z = n * 0.46, e = eastOf(n), u = cross(n, e);
              #define ROCK(x) (0.60 * textureLod(tCloud, x, 0.0).r + 0.28 * textureLod(tCloud, (x) * 3.7, 0.0).g + 0.12 * textureLod(tCloud, (x) * 11.0, 0.0).g)
              float r0 = ROCK(z); vec3 relief = (e * (ROCK(z + e * g) - r0) + u * (ROCK(z + u * g) - r0)) / g; k = mix(k, vec3(0.20, 0.16, 0.09), 0.65) * (0.45 + 0.9 * r0); n = normalize(n - relief * 0.16);
              float m = dot(n, L); vec3 lit = k * vec3(1.05, 0.98, 0.90) * max(m, 0.0) * 0.30 + k * vec3(0.95, 0.70, 0.48) * 0.055 * max(dot(n, -normalize(uIo.xyz)) + 0.35, 0.0) + vec3(1.0, 0.24, 0.04) * lava * smoothstep(0.05, -0.15, m) * 1.6;
              col = mix(col, lit, cover);
            }
            vec3 near2 = o - rd * b, at = uPlume; float hgt = length(near2) - uIo.w, off = length(normalize(near2) - at), dome = 0.125 * uIo.w * (1.0 - pow(off / 0.105, 2.0));
            if (hgt > 0.0 && off < 0.12 && b < 0.0) col += vec3(0.40, 0.52, 0.80) * (sky ? 1.0 : 0.22) * (0.10 * exp(-pow((hgt - dome) / (0.020 * uIo.w), 2.0)) + 0.26 * smoothstep(0.04, -0.06, hgt - dome) * (0.30 + exp(-off * 60.0) + 0.5 * exp(-hgt * 9.0))) * smoothstep(0.118, 0.080, off) * (0.55 + 0.9 * vnoise(vec2(off * 130.0, hgt * 16.0 - uTime * 1.2)));
          }
        }
        gl_FragColor = vec4(col * uFade, 1.0);
      }`,
  }));
  view.frustumCulled = false;
  scene.add(view);

  /* ---- The flight: over the Spot, north, along the aurora, and round to the morning side ---- */
  const T = (...p) => track(p), way = [[-14, -62], [-12, -47], [-7, -40], [-2, -28], [1, -16], [6, -3], [20, 16], [46, 36], [78, 50], [108, 56], [136, 56], [160, 51], [180, 45], [198, 40]].map(([a, b]) => dir(a, b));
  const path = new THREE.CatmullRomCurve3(way, false, "centripetal"), at = (k) => path.getPoint(Math.max(0, Math.min(1, k / (way.length - 1)))).normalize();
  const flight = {
    s: T([0, 2.80], [13, 2.86], [17, 2.82], [24, 2.34], [31, 2.34], [41, 2.95], [52, 3.60], [60, 4.6], [70, 6.6], [80, 8.6], [90, 10.1], [100, 11.1], [LOOP, 12.0]),
    alt: T([0, 42.0], [7, 40.6], [13, 38.4], [18, 33], [24, 21], [31, 12.5], [40, 9.5], [50, 8.2], [58, 9.5], [68, 17], [80, 22], [92, 17], [102, 15], [LOOP, 15]),
    pitch: T([0, 73], [13, 72], [20, 58], [28, 43], [36, 45], [43, 54], [52, 43], [60, 42], [70, 39], [82, 37], [92, 29], [102, 25], [LOOP, 24]),
    yaw: T([0, 0], [40, 0], [54, 6], [64, -6], [76, -26], [86, -16], [96, 0], [LOOP, 0]),
    dawn: T([0, 0], [84, 0], [97, 0.86], [LOOP, 0.92]), // turning to face the Sun
    open: T([0, 1.0], [18, 1.05], [36, 1.15], [50, 1.15], [60, 1.05], [100, 1.0], [LOOP, 1.0]), // of the lens
    roll: T([0, 5], [22, 2], [36, 0], [54, 5], [64, -7], [78, 3], [96, 4], [LOOP, 0]),
  };
  const look = { bloom: 0.34, threshold: 0.92, exposure: 1.02, contrast: 1.10, saturation: 1.04, vignette: 0.30, grain: 0.022 };
  const flashes = S.uFlashes.value.map(() => ({ born: -9, wait: rnd() * 2, size: 1 })), a = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(), m = new THREE.Matrix4(), turn = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const ahead = new THREE.Vector3(), side = new THREE.Vector3(), origin = new THREE.Vector3();
  // Where we are at a moment, and which way we look: forward and outward, tipped down by the pitch, turned by the yaw.
  const stand = (s, turnBy = 0, tip = 0) => {
    const k = flight.s(s); a.copy(at(k)); fwd.copy(at(k + 0.02)).sub(at(k - 0.02)); fwd.addScaledVector(a, -fwd.dot(a)).normalize(); right.crossVectors(fwd, a).normalize();
    const y = flight.yaw(s) * RAD + turnBy + flight.dawn(s) * Math.atan2(sun.dot(right), sun.dot(fwd)), p = flight.pitch(s) * RAD + tip;
    const level = fwd.clone().multiplyScalar(Math.cos(y)).addScaledVector(right, Math.sin(y));
    side.crossVectors(level, a).normalize(); ahead.copy(level).multiplyScalar(Math.cos(p)).addScaledVector(a, -Math.sin(p)); up.copy(level).multiplyScalar(Math.sin(p)).addScaledVector(a, Math.cos(p));
    return k;
  };
  // Io lies right under us when we begin, its plume on the horizon to the left.
  stand(0);
  const io = a.clone().multiplyScalar(R + flight.alt(0)).addScaledVector(up, -3.10).addScaledVector(ahead, 1.7).addScaledVector(side, 0.3), above = a.clone().multiplyScalar(R + flight.alt(0)).sub(io), rim = Math.acos(2.6 / above.length()) + 0.09;
  above.normalize(); fwd.copy(ahead).multiplyScalar(0.985).addScaledVector(side, -0.17); fwd.addScaledVector(above, -fwd.dot(above)).normalize();
  S.uPlume.value.copy(above).multiplyScalar(Math.cos(rim)).addScaledVector(fwd, Math.sin(rim));
  let opened = 0, seen = -9;

  return {
    scene, look, pixels: 2.0e6, fov: 52, maxHFov: 92,
    update(e, cam) {
      const t = e.t;
      if (t - seen > 1) opened = t;
      seen = t;
      const s = (t - opened) % LOOP, ease = THREE.MathUtils.smoothstep, alt = flight.alt(s), k = stand(s, e.mx * 0.05, e.my * 0.04), free = 0.06 + 0.94 * ease(s, 14, 28);
      cam.position.copy(a).multiplyScalar(R + alt).addScaledVector(side, e.mx * (0.4 + alt * 0.03) * free).addScaledVector(up, e.my * alt * 0.02 * free);
      m.lookAt(origin, ahead, up); cam.quaternion.setFromRotationMatrix(m).multiply(turn.setFromAxisAngle(Z, flight.roll(s) * RAD));
      S.uClose.value = 1 - ease(alt, 16, 60);
      S.uFade.value = (t - opened < LOOP ? 1 : ease(s, 0, 3)) * ease(LOOP - s, 0, 3.5);
      S.uIo.value.set(io.x, io.y, io.z, s < 34 ? 2.6 : 0);

      // Lightning, in the dark ahead of us.
      flashes.forEach((f, i) => {
        const v = S.uFlashes.value[i], age = t - f.born;
        if (age > f.wait) {
          f.born = t; f.wait = 0.5 + 2.6 * rnd(); f.size = 0.35 + 0.9 * rnd() * rnd();
          const spot = at(k + 0.25 + 0.55 * rnd()).clone().addScaledVector(right, (rnd() - 0.5) * 0.36).normalize(); v.set(spot.x, spot.y, spot.z, 0);
        }
        const g = t - f.born; v.w = f.size * (Math.exp(-g * 11) + 0.8 * (g > 0.12 ? Math.exp(-(g - 0.12) * 14) : 0) + 0.55 * (g > 0.31 ? Math.exp(-(g - 0.31) * 6) : 0));
      });
      look.exposure = flight.open(s) * (1 - 0.30 * e.night);
    },
  };
}
