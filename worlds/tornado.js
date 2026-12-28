/**
 * Tornado Alley. A section road in Kansas, a few miles short of Greensburg, an hour before dark. A supercell turns overhead, slowly, like something
 * thinking. Its middle sinks; a finger comes down; dust gets up off the field to meet it. Then it is
 * a column three hundred metres wide and it is coming this way, taking the power lines as it comes.
 * And then, as they do, it goes thin, becomes a rope, and is gone.
 *
 * The field, the road and the texture of the cloud are photographs (Poly Haven, CC0: "Rural Evening
 * Road", "Overcast Soil"); their shape, their light and everything that moves is worked out here.
 *
 * One unit is ten metres. The cloud is a surface over the plain (height as a function of place) that
 * rays climb to; the funnel and its dust are a real volume. Everything turns as one body, at its own
 * rate, so the patterns never wind up.
 */
const H = 92; // the base of the cloud
const LOOP = 104;

/* A smooth curve through values at given times. */
const track = (pairs) => (t) => {
  const n = pairs.length;
  let i = 0;
  while (i < n - 2 && t > pairs[i + 1][0]) i++;
  const slope = (k) => (k <= 0 || k >= n - 1 ? 0 : (pairs[k + 1][1] - pairs[k - 1][1]) / (pairs[k + 1][0] - pairs[k - 1][0]));
  const w = pairs[i + 1][0] - pairs[i][0], x = Math.min(Math.max((t - pairs[i][0]) / w, 0), 1), y = 1 - x;
  return pairs[i][1] * (1 + 2 * x) * y * y + pairs[i + 1][1] * x * x * (3 - 2 * x) + w * x * y * (slope(i) * y - slope(i + 1) * x);
};

export default async function buildTornado(kit) {
  const { THREE, env, shader, nextFrame } = kit, many = !env.mobile, R = Math.random;
  const scene = new THREE.Scene();
  const sun = new THREE.Vector3(0.30, 0.055, -1).normalize();
  const [field, aloft] = await Promise.all(["plains_road", "storm_sky"].map((name) => kit.texture(`assets/env/${name}.webp`)));
  const S = {
    tCloud: { value: await kit.cumulus() }, tField: { value: field }, tSky: { value: aloft }, uSun: { value: sun },
    uFoot: { value: new THREE.Vector4(-12, -230, 1, 2) }, // x, z, how high the tip still is (0..1), radius at the ground
    uStage: { value: new THREE.Vector4() }, // wall cloud, dust, force, lean
    uBolt: { value: new THREE.Vector4(0, 0, 0, 0) }, // place along the horizon, strength, shape, where it starts
    uInner: { value: new THREE.Vector4(0, 0, 0, 0) }, // x, z, strength of a flash inside the cloud
    uArc: { value: 0 },
  };
  await nextFrame();

  const LIGHT = /* glsl */ `
    uniform highp sampler3D tCloud; uniform vec3 uSun; uniform vec4 uFoot, uStage, uBolt, uInner; uniform float uTime, uPx, uArc;
    const float H = ${H.toFixed(1)};
    const vec3 WARM = vec3(1.0, 0.64, 0.33), PALE = vec3(1.0, 0.84, 0.60);
    vec4 cl(vec3 p) { return textureLod(tCloud, p, 0.0); }
    // The strip of clear evening under the storm.
    vec3 strip(vec3 rd) {
      vec2 f = normalize(rd.xz); float az = dot(f, normalize(uSun.xz)), e = max(rd.y, 0.0), near = smoothstep(0.62, 1.0, az);
      vec3 low = mix(vec3(0.075, 0.100, 0.100), mix(vec3(0.42, 0.24, 0.12), vec3(1.42, 0.92, 0.48), near * near), 0.10 + 0.90 * near);
      return mix(low, vec3(0.050, 0.074, 0.078) + vec3(0.15, 0.105, 0.05) * near, 1.0 - exp(-e * 11.0));
    }
    // Sheets of rain that hang from the storm, thick to the left, a few in front of the light.
    float rain(vec3 rd) {
      float x = atan(rd.x, -rd.z), e = rd.y;
      float fine = vnoise(vec2(x * 90.0 + e * 26.0, e * 3.0 + uTime * 0.20)) * 0.5 + vnoise(vec2(x * 34.0 + e * 10.0, e * 2.0 + uTime * 0.12)) * 0.5;
      float body = smoothstep(-0.10, -0.62, x + 0.16 * (vnoise(vec2(x * 7.0, uTime * 0.03)) - 0.5)) + 0.55 * exp(-pow((x - 0.74) * 6.0, 2.0)) + 0.24 * exp(-pow((x - 0.13) * 13.0, 2.0));
      return clamp(body * (0.55 + 0.9 * fine), 0.0, 1.0);
    }`;

  /* ---- Sky, storm, funnel and plain, in one pass ------------------------------ */
  const world = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    depthTest: false, depthWrite: false, uniforms: S, defines: { STEPS: many ? 44 : 26, CLIMB: many ? 40 : 26, VAPOUR: many ? 12 : 8 },
    vertexShader: "varying vec3 vRay; void main() { vRay = transpose(mat3(viewMatrix)) * vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0); gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: /* glsl */ `${LIGHT}
      varying vec3 vRay; uniform sampler2D tField, tSky;
      vec2 top() { return uFoot.xy + uStage.w * vec2(26.0, -10.0); }
      mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

      // Height of the underside of the storm. g: how deep in a groove (for shading).
      float base(vec2 p, out float g) {
        vec2 q = p - top(); float r = length(q), a = uTime * 0.050;
        vec2 k = rot(a) * q; float th = atan(k.y, k.x), curl = 2.1 * log(r + 9.0);
        float s = r * (1.0 + 0.085 * sin(th + curl) + 0.045 * sin(2.0 * th + curl * 1.7 + 1.0));
        vec4 n1 = cl(vec3(k * 0.0036, 0.30 + uTime * 0.0010)), n2 = cl(vec3(k * 0.0105, 0.62 + uTime * 0.0025));
        s += 16.0 * (n1.a - 0.5) * smoothstep(10.0, 60.0, r) + 7.0 * (n2.a - 0.5);
        // Wall cloud in the middle, then shelves that step up and out, like stacked plates.
        float W = 33.0 + max(0.95 * uFoot.w - 2.0, 0.0);
        float h = H - 25.0 * uStage.x * (1.0 - smoothstep(W - 17.0, W + 3.0, s)) - 7.0 * uStage.x * (1.0 - smoothstep(W + 2.0, W + 21.0, s));
        h += 8.0 * smoothstep(62.0, 78.0, s) + 8.0 * smoothstep(94.0, 114.0, s) + 10.0 * smoothstep(136.0, 164.0, s) + 10.0 * smoothstep(196.0, 236.0, s);
        // Fine ribs that follow the turning, sharpest on the plates.
        float rib = sin(s * 0.40 + 3.0 * n1.a + curl) * 0.7 + 0.3 * sin(s * 0.93 + 6.0 * n2.a + curl * 2.0), band = smoothstep(16.0, 40.0, s) * smoothstep(420.0, 130.0, s);
        g = rib * band;
        h += 1.25 * g + 20.0 * (n1.a - 0.5) * smoothstep(80.0, 330.0, s) + 4.0 * (n2.a - 0.5) * smoothstep(0.0, 60.0, s);
        // Rags of low cloud, being drawn in under the edge.
        h -= 6.0 * smoothstep(0.50, 0.95, n2.g) * exp(-pow((s - W - 4.0) / 15.0, 2.0)) * uStage.x;
        return h;
      }

      // The photographed cloud in a direction, and the same cloud carried round the storm. Two copies,
      // each turned a little way and faded out before it smears.
      vec3 photo(vec3 d, float lod) { return textureLod(tSky, vec2(atan(d.x, -d.z) / 3.8397 + 0.5, asin(clamp(d.y, 0.0, 1.0)) / 1.5707963), lod).rgb; }
      vec3 carried(vec3 p, vec3 ro, float lod) {
        const float T = 16.0;
        vec2 c = top(), q = p.xz - c; float w = 0.062 / (1.0 + dot(q, q) / 60000.0), f = fract(uTime / T), f2 = fract(f + 0.5);
        vec2 a = c + rot((f - 0.5) * T * w) * q * (1.0 + 0.07 * (f - 0.5)), b = c + rot((f2 - 0.5) * T * w) * q * (1.0 + 0.07 * (f2 - 0.5));
        return mix(photo(normalize(vec3(a.x, p.y, a.y) - ro), lod), photo(normalize(vec3(b.x, p.y, b.y) - ro), lod), abs(2.0 * f - 1.0));
      }

      // The funnel: where its middle is at a height, and how wide it is there.
      vec2 heart(float y) {
        float u = clamp(y / H, 0.0, 1.0), loose = (1.0 - u) * u * 4.0;
        return mix(uFoot.xy, top(), pow(u, 1.5)) + loose * (1.6 + 5.0 * smoothstep(3.5, 1.0, uFoot.w) * uStage.w) * vec2(sin(y * 0.062 - uTime * 0.55), cos(y * 0.050 - uTime * 0.47));
      }
      float wide(float y) {
        float tip = uFoot.z * (H - 22.0), u = clamp((y - tip) / (H - 14.0 - tip), 0.0, 1.0);
        float r = mix(uFoot.w, 11.0 + 1.10 * uFoot.w, pow(u, 1.55)) + 9.0 * pow(u, 8.0);
        return r * mix(1.0, smoothstep(0.0, 0.42, u), smoothstep(0.0, 0.10, uFoot.z)) * step(tip, y + 0.5);
      }

      void main() {
        vec3 rd = normalize(vRay), ro = cameraPosition;
        float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec3 haze = strip(vec3(rd.x, max(rd.y, 0.012) + 0.05, rd.z)) * 0.62, col;
        float far = 1e4; vec2 L2 = normalize(uSun.xz);

        if (rd.y > 0.0) {
          /* The gap, the rain, lightning. */
          col = strip(rd);
          float x = atan(rd.x, -rd.z), cloudlets = cl(vec3(x * 1.1, rd.y * 5.0, 0.4)).r;
          col *= 0.80 + 0.45 * smoothstep(0.35, 0.8, cloudlets);
          float d = x - uBolt.x, e = rd.y, w = 1.0 / uPx;
          if (uBolt.y > 0.004 && abs(d) < 0.35) {
            float path = 0.030 * (vnoise(vec2(e * 26.0, uBolt.z)) - 0.5) + 0.016 * (vnoise(vec2(e * 90.0, uBolt.z + 7.0)) - 0.5) + 0.006 * (vnoise(vec2(e * 300.0, uBolt.z + 3.0)) - 0.5);
            float lit = 0.0;
            for (int i = 0; i < 4; i++) {
              float fi = float(i), start = i == 0 ? 1.0 : 0.05 + 0.13 * hash12(vec2(fi, uBolt.z)), lean = i == 0 ? 0.0 : (hash12(vec2(fi + 5.0, uBolt.z)) - 0.5) * 1.6;
              float off = path + max(start - e, 0.0) * lean + (i == 0 ? 0.0 : 0.010 * (vnoise(vec2(e * 120.0, fi * 9.0 + uBolt.z)) - 0.5));
              float m = abs(d - off), on = i == 0 ? 1.0 : step(e, start) * smoothstep(start - 0.10, start - 0.02, e);
              lit += on * (i == 0 ? 1.0 : 0.45) * (exp(-m * m / (w * w * 3.0)) * 7.0 + 0.0011 / (m + 0.0022));
            }
            col += vec3(0.72, 0.80, 1.0) * lit * uBolt.y;
          }
          float r = rain(rd);
          col = mix(col, vec3(0.040, 0.056, 0.060) + haze * 0.10, r * 0.86);
          col += vec3(0.55, 0.65, 0.9) * uBolt.y * 0.16 * exp(-abs(d) * 5.0);

          /* Up to the storm: climb to its underside, then a little way into it, so its edges are soft. */
          float t = (H - 38.0 - ro.y) / max(rd.y, 1e-3), flatness = length(rd.xz), clear = 1.0, g; vec3 sum = vec3(0.0);
          float lod = max(0.0, log2(1067.0 / uPx));
          for (int pass_ = 0; pass_ < 2 && t < 1800.0; pass_++) {
            for (int i = 0; i < CLIMB; i++) {
              vec3 p = ro + rd * t; float gap = base(p.xz, g) - p.y - 2.5;
              if (gap < 0.2 + t * 0.0016 || t > 1800.0) break;
              t += gap * 0.80 / (rd.y + mix(1.45, 0.60, smoothstep(45.0, 100.0, length(p.xz - top()))) * flatness);
            }
            if (t > 1800.0) break;
            // Its colour: the photograph, lit again according to the shape it has been given.
            vec3 p = ro + rd * t; float g0, g1, g2, e2 = max(1.6, t * 0.012), h0 = base(p.xz, g0);
            vec3 n = normalize(vec3(base(p.xz + vec2(e2, 0.0), g1) - h0, -e2, base(p.xz + vec2(0.0, e2), g2) - h0));
            vec2 q = p.xz - top(); float r2 = length(q), open = smoothstep(-260.0, 700.0, dot(p.xz, L2)), side = dot(n, normalize(vec3(uSun.x, -0.16, uSun.z)));
            vec3 real = carried(p, ro, lod), mean = carried(p, ro, lod + 6.0); float lum = dot(real, vec3(0.3, 0.55, 0.15)), detail = lum / max(dot(mean, vec3(0.3, 0.55, 0.15)), 0.02);
            vec3 body = mix(vec3(0.040, 0.054, 0.058), vec3(0.024, 0.052, 0.043), 0.7 * exp(-r2 * r2 / 15000.0)) * (0.62 + 0.75 * max(-n.y, 0.0)) * (1.0 + 0.30 * g0) * mix(0.55, 1.35, smoothstep(20.0, 330.0, r2));
            body += mix(WARM, PALE, 0.5 + 0.5 * open) * (0.30 * pow(max(side, 0.0), 1.3) + 0.050 * max(side + 0.5, 0.0)) * (0.10 + 0.90 * open);
            body *= pow(clamp(detail, 0.3, 2.2), 1.9) * mix(0.55, 1.55, smoothstep(0.10, 0.62, lum)) * (real / max(lum, 0.02));
            body *= 1.0 - 0.45 * uStage.x * exp(-r2 * r2 / 1100.0);
            vec2 fl = p.xz - uInner.xy; body += vec3(0.72, 0.77, 0.92) * uInner.z * exp(-dot(fl, fl) / 5200.0) * 0.50 * lum * detail * detail + vec3(0.5, 0.6, 0.85) * uBolt.y * 0.03 * detail;
            body = mix(body, haze * (0.55 + 0.75 * detail), smoothstep(0.10, 1.0, 1.0 - exp(-t * 0.0016)));
            float ds = 1.1 + t * 0.0055, tt = t + ds * dither, depth = 0.0;
            if (t > 460.0) {
              float end = 1.0 - smoothstep(900.0, 1750.0, t + 1300.0 * (cl(vec3(p.xz * 0.0011, 0.7)).r - 0.5) + 700.0 * (detail - 1.0));
              sum += clear * body * end; clear *= 1.0 - end; far = min(far, t); break;
            }
            for (int i = 0; i < VAPOUR; i++) {
              vec3 v = ro + rd * tt; vec2 k = rot(uTime * 0.05) * (v.xz - top());
              depth = v.y - base(v.xz, g);
              vec4 n3 = cl(vec3(k * 0.037, v.y * 0.045 - uTime * 0.006)), f3 = cl(vec3(k * 0.105, v.y * 0.12 - uTime * 0.013));
              float torn = 0.55 * n3.g + 0.45 * f3.g, dens = smoothstep(-2.0, 6.0, depth + (torn - 0.55) * 13.0);
              if (dens > 0.01) {
                float a = 1.0 - exp(-dens * ds * 0.42);
                sum += clear * a * body * (0.72 + 0.50 * torn); clear *= 1.0 - a;
                if (clear < 0.5 && far > 9e3) far = tt;
                if (clear < 0.03) break;
              }
              tt += ds; ds *= 1.12;
            }
            if (clear < 0.08 || depth > -1.0 || pass_ == 1) { sum += clear * body * 0.8; clear = 0.0; far = min(far, tt); break; }
            t = tt;
          }
          col = sum + col * clear;
        } else {
          /* The plain. */
          float t = -ro.y / min(rd.y, -1e-4); vec3 p = ro + rd * t; far = t;
          float px = t / uPx, along = max(dot(normalize(rd.xz), L2), 0.0);
          vec2 wind = normalize(uFoot.xy - p.xz + 1e-3); // everything leans in toward it
          float gust = vnoise(p.xz * 0.11 - vec2(0.25, -0.9) * uTime * (0.9 + 1.3 * uStage.z)) * 0.6 + vnoise(p.xz * 0.42 - vec2(0.1, -0.6) * uTime * 2.6) * 0.4;
          // The photograph was taken from two metres up; put every point of the ground back where it saw it.
          vec3 from = normalize(p - vec3(0.0, 0.2, 0.0));
          // (Its own horizon has woods and hills on it: the last degrees are drawn up so that its fields reach ours.)
          float ax = atan(from.x, -from.z) / 2.79194 + 0.5, down = -asin(from.y) * 1303.8;
          float brow = 27.0 - 30.0 * smoothstep(0.64, 1.02, ax) - 9.0 * smoothstep(0.24, 0.0, ax);
          vec2 at = vec2(ax, 1.0 - (18.0 + down + brow * exp(-down / 70.0)) / 1500.0), dx = dFdx(at), dy = dFdy(at);
          vec3 soft = textureGrad(tField, at, vec2(0.006, 0.0), vec2(0.0, 0.012)).rgb;
          float crop = smoothstep(0.80, 1.35, (soft.r + soft.g) / max(2.0 * soft.b, 0.01)); // what is not blue-grey road
          vec2 sway = vec2(0.0018, 0.0012) * (gust - 0.45) * min(1.0, 2.6 / (t * t)) + vec2(0.00022, 0.00010) * sin(uTime * 5.0 + at.x * 700.0 + 6.0 * gust);
          vec3 seen = textureGrad(tField, vec2(at.x, min(at.y, 0.9990)) + sway * crop * (0.35 + 1.3 * uStage.z) * smoothstep(0.999, 0.93, at.y), dx, dy).rgb;
          // Its blue dusk is taken out, and the light of this evening put in.
          float fine = clamp(dot(seen, vec3(1.6)) / max(dot(soft, vec3(1.6)), 0.02) * 0.5, 0.0, 1.0);
          vec3 key = mix(vec3(0.72, 0.80, 0.76), vec3(1.30, 1.02, 0.70), smoothstep(0.55, 1.0, along));
          col = seen * vec3(1.55, 1.22, 0.86) * key * mix(1.0, 0.62 + 0.80 * smoothstep(0.25, 0.80, gust), crop) * 0.92;
          col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, mix(0.55, 0.92, crop));
          // It has rained: the packed gravel shines toward the light.
          float fres = 0.02 + 0.98 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 6.0), wet = (1.0 - crop) * smoothstep(0.42, 0.75, fine * 0.7 + 0.45 * fbm(p.xz * vec2(3.0, 0.8)));
          vec3 up = normalize(vec3(rd.x + 0.03 * (fine - 0.5), abs(rd.y) + 0.05, rd.z));
          col = mix(col * mix(1.0, 0.72, 1.0 - crop), strip(up), fres * (0.10 + 0.55 * wet) * (1.0 - crop));
          // Dust that runs low over the ground, in toward the foot.
          float dist = length(p.xz - uFoot.xy), sweep = uStage.y * exp(-dist / (26.0 + 5.0 * uFoot.w)) * (0.35 + 0.9 * vnoise(p.xz * 0.16 + wind * uTime * 2.2));
          col = mix(col, vec3(0.115, 0.082, 0.052), clamp(sweep, 0.0, 0.85));
          col += vec3(0.55, 0.65, 0.9) * (uBolt.y * 0.035 + uInner.z * 0.02) * (0.4 + fine);
          col += vec3(0.25, 0.95, 0.80) * uArc * 0.5 * exp(-dist * 0.05);
          float r = rain(vec3(rd.x, 0.0, rd.z));
          vec3 edge_ = mix(haze, vec3(0.040, 0.056, 0.060) + haze * 0.10, r * 0.86);
          col = mix(col, edge_ * 0.92, 1.0 - exp(-t * 0.0030));
        }

        /* The funnel and its dust: walk through a cylinder around it. */
        vec2 mid = mix(uFoot.xy, top(), 0.35), o = ro.xz - mid; float reach = 17.0 + 3.4 * uFoot.w + 30.0 * uStage.y * 0.6 + 14.0 * uStage.w + 10.0;
        float A = dot(rd.xz, rd.xz), B = dot(o, rd.xz), C = dot(o, o) - reach * reach, D = B * B - A * C;
        if (D > 0.0) {
          float t0 = max((-B - sqrt(D)) / A, 0.0), t1 = min((-B + sqrt(D)) / A, min(far, H / max(rd.y, 1e-3)));
          // Do not spend steps on air: narrow the walk to what is near the axis.
          float tc = -B / A;
          if (t1 > t0) {
            float dt = (t1 - t0) / float(STEPS), t = t0 + dt * dither; vec3 sum = vec3(0.0); float clear = 1.0;
            for (int i = 0; i < STEPS; i++) {
              vec3 p = ro + rd * t; vec2 q = p.xz - heart(p.y); float d = length(q), R0 = wide(p.y);
              float dustR = (4.0 + 2.2 * uFoot.w + 9.0 * uStage.y) * (1.0 + 0.9 * exp(-p.y / 5.0)), fall = exp(-p.y / (6.0 + 1.5 * uFoot.w));
              if (d < R0 + 9.0 || d < dustR) {
                float spin = uTime * 1.05 + p.y * 0.035; vec2 k = rot(spin) * q;
                vec4 n = cl(vec3(k * 0.026 / (1.0 + 0.045 * uFoot.w), p.y * 0.0085 - uTime * 0.055)), m = cl(vec3(k * 0.085 / (1.0 + 0.045 * uFoot.w), p.y * 0.021 - uTime * 0.12));
                float rag = (n.r - 0.5) * (2.0 + 0.55 * R0) + (m.g - 0.5) * (0.9 + 0.16 * R0);
                float body = smoothstep(0.0, 1.3 + 0.16 * R0, R0 + rag - d) * step(0.05, R0);
                vec2 kd = rot(uTime * 1.5 - d * 0.05) * q; vec4 dn = cl(vec3(kd * 0.030, p.y * 0.022 - uTime * 0.10)), df = cl(vec3(kd * 0.105, p.y * 0.07 - uTime * 0.16));
                float dust = uStage.y * fall * smoothstep(dustR, dustR * 0.30, d) * smoothstep(0.30, 0.78, dn.r * 0.72 + df.g * 0.38 + 0.18 * fall);
                float dens = body * (0.55 + 0.6 * m.g) + dust * 0.62;
                if (dens > 0.004) {
                  // How much funnel stands between here and the bright part of the sky.
                  float s = dot(q, L2), b2 = max(d * d - s * s, 0.0), Rl = max(R0, dustR * 0.55 * fall * uStage.y), chord = max(sqrt(max(Rl * Rl - b2, 0.0)) - s, 0.0);
                  float turn = atan(q.y, q.x) / 6.2831853, wind_ = pow(cl(vec3(turn * 2.0 + p.y * 0.010 + uTime * 0.30, p.y * 0.0075 - uTime * 0.045, 0.23)).r, 2.0) * 1.6;
                  float neck = smoothstep(H - 20.0, H - 46.0, p.y), thru = exp(-chord * 0.20) * neck, face = 0.5 - 0.5 * s / max(d, 0.5);
                  vec3 tone = mix(vec3(1.0), vec3(0.86, 0.60, 0.38), clamp(dust * 0.8 / max(dens, 1e-3) + 0.55 * fall * uStage.y, 0.0, 1.0));
                  vec3 lit = tone * (vec3(0.044, 0.057, 0.060) * (0.16 + 2.1 * pow(n.r, 3.0) + 0.9 * pow(m.g, 3.0) + 0.55 * wind_) * (0.45 + 0.75 * face) * (0.55 + 0.65 * neck) + mix(WARM, PALE, 0.25) * thru * (0.06 + 0.85 * m.g * m.g + 0.25 * wind_) * 0.70);
                  lit += vec3(0.60, 0.70, 1.0) * (uInner.z * 0.10 * smoothstep(20.0, 90.0, p.y) + uBolt.y * 0.10 * thru) + vec3(0.25, 0.95, 0.80) * uArc * exp(-p.y * 0.14) * 0.6;
                  lit *= 1.0 - 0.62 * smoothstep(0.05, 0.75, uFoot.z); // while it is still coming down it is the colour of the cloud
                  float a = 1.0 - exp(-dens * dt * 0.55);
                  sum += clear * a * lit; clear *= 1.0 - a;
                  if (clear < 0.01) break;
                }
              }
              t += dt;
            }
            float air = 1.0 - exp(-max(tc, 0.0) * 0.0019);
            sum = mix(sum, haze * (1.0 - clear), air * 0.55);
            col = sum + col * clear;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  world.frustumCulled = false;
  world.renderOrder = -20;
  scene.add(world);
  await nextFrame();

  const FADE = /* glsl */ `vec3 air(vec3 c, vec3 w) { vec3 d = w - cameraPosition; c = mix(c, strip(normalize(vec3(d.x, 0.06, d.z))) * 0.55, 1.0 - exp(-length(d) * 0.0030));
    float veil = uStage.y * exp(-max(length(w.xz - uFoot.xy) - 6.0 - 2.5 * uFoot.w, 0.0) / 16.0); return mix(c, vec3(0.050, 0.042, 0.032), min(veil * 1.3, 0.985)); }`;

  /* ---- Poles along the road, a farm, and somebody who stopped to look ------------- */
  const solid = (color, glow = 0, sunk = 0) => shader({
    uniforms: { ...S, uColor: { value: new THREE.Color(color) }, uGlowing: { value: glow }, uSunk: { value: sunk } }, // sunk: how deep it stands in the crop
    vertexShader: "varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `varying vec3 vW, vN; uniform vec3 uColor; uniform float uGlowing, uSunk;
      ${LIGHT}
      ${FADE}
      void main() {
        if (uSunk > 0.0 && vW.y < uSunk * (0.55 + 0.75 * vnoise(vec2((vW.x + vW.z) * 260.0, 1.0)))) discard;
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0), lit = max(dot(n, normalize(vec3(uSun.x, 0.1, uSun.z))), 0.0);
        vec3 c = uColor * (0.10 + 0.14 * max(n.y, 0.0) + 0.9 * lit * WARM) + WARM * rim * 0.05 + vec3(0.55, 0.65, 0.9) * uBolt.y * 0.03;
        gl_FragColor = vec4(uGlowing > 0.0 ? uColor * uGlowing : air(c, vW), 1.0);
      }`,
  });
  const dark = solid(0x3a332c), stake = solid(0x3a332c, 0, 0.085), add = (g, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  const poles = [];
  for (let z = -3.4; z > -84; z -= 4.6) poles.push([-1.12, z, (R() - 0.5) * 0.05]);
  const pole = new THREE.CylinderGeometry(0.011, 0.016, 1.0, 7).translate(0, 0.5, 0), arm = new THREE.BoxGeometry(0.24, 0.014, 0.014).translate(0, 0.92, 0), pot = new THREE.CylinderGeometry(0.006, 0.006, 0.03, 5);
  for (const [x, z, tilt] of poles) {
    const p = add(pole, stake, x, 0, z); p.rotation.z = tilt; add(arm, dark, 0, 0, 0, p);
    for (const k of [-0.105, 0, 0.105]) add(pot, dark, k, 0.94, 0, p);
  }
  const wirePoints = [];
  for (let i = 0; i < poles.length - 1; i++) for (const k of [-0.105, 0, 0.105]) for (let j = 0; j < 12; j++) {
    for (const u of [j / 12, (j + 1) / 12]) wirePoints.push(THREE.MathUtils.lerp(poles[i][0], poles[i + 1][0], u) + k, 0.955 - 0.36 * u * (1 - u), THREE.MathUtils.lerp(poles[i][1], poles[i + 1][1], u));
  }
  const wires = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(wirePoints, 3)), shader({
    transparent: true, depthWrite: false, uniforms: S,
    vertexShader: "varying float vD; uniform float uTime; uniform vec4 uStage; void main() { vec3 p = position; float sway = sin(uTime * 2.3 + p.z * 0.6) * 0.012 * (0.4 + 2.5 * uStage.z); p.x += sway * (0.96 - p.y) * 14.0; vec4 e = viewMatrix * vec4(p, 1.0); vD = -e.z; gl_Position = projectionMatrix * e; }",
    fragmentShader: "varying float vD; void main() { gl_FragColor = vec4(vec3(0.012, 0.014, 0.014), 0.85 * exp(-vD * 0.035)); }",
  }));
  scene.add(wires);

  // A guide sign. These are the real places, in the order you reach them.
  const board = document.createElement("canvas"); board.width = 768; board.height = 384;
  const b2 = board.getContext("2d"), rr = (x, y, w, h, r) => { b2.beginPath(); b2.roundRect(x, y, w, h, r); };
  b2.fillStyle = "#0b5a3c"; rr(0, 0, 768, 384, 34); b2.fill();
  b2.strokeStyle = "#e9efe9"; b2.lineWidth = 9; rr(12, 12, 744, 360, 26); b2.stroke();
  b2.fillStyle = "#eef3ee"; b2.font = '600 104px "Overpass", "Interstate", "DIN Alternate", "Helvetica Neue", Arial, sans-serif'; b2.textBaseline = "middle";
  [["Greensburg", "7", 122], ["Pratt", "38", 262]].forEach(([name, miles, y]) => { b2.textAlign = "left"; b2.fillText(name, 48, y); b2.textAlign = "right"; b2.fillText(miles, 720, y); });
  for (let i = 0; i < 900; i++) { b2.fillStyle = `rgba(${R() < 0.6 ? "20,24,20" : "190,180,160"},${0.05 + 0.10 * R()})`; b2.fillRect(R() * 768, R() * 384, 1 + 5 * R(), 1 + 14 * R() * R()); } // weather, and some hail
  const signMap = new THREE.CanvasTexture(board); signMap.colorSpace = THREE.SRGBColorSpace; signMap.anisotropy = kit.maxAniso;
  const sign = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), shader({
    transparent: true, side: THREE.DoubleSide, uniforms: { ...S, tFace: { value: signMap } },
    vertexShader: "varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; uniform sampler2D tFace;
      ${LIGHT}
      ${FADE}
      void main() { vec4 m = texture2D(tFace, vUv); gl_FragColor = vec4(air(m.rgb * (vec3(0.20, 0.23, 0.24) + vec3(0.55, 0.65, 0.9) * uBolt.y * 0.5), vW), m.a); }`,
  }));
  face.position.y = 0.335;
  sign.add(face);
  for (const x of [-0.11, 0.11]) add(new THREE.BoxGeometry(0.010, 0.42, 0.008).translate(0, 0.21, -0.007), stake, x, 0, 0, sign);
  sign.position.set(1.06, 0, -3.0); sign.rotation.y = -0.18;
  scene.add(sign);

  const farm = new THREE.Group(), wood = solid(0x6b5a48), red = solid(0x6a2c22), tin = solid(0x59625f);
  const gable = (w, h, d, roof) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(0, h + roof); s.lineTo(-w / 2, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
  add(gable(1.0, 0.62, 1.3, 0.42), wood, 0, 0, 0, farm).rotation.y = 0.5;
  add(gable(1.7, 1.05, 2.2, 0.85), red, 2.9, 0, -0.9, farm).rotation.y = -0.35;
  add(new THREE.CylinderGeometry(0.36, 0.36, 2.3, 16).translate(0, 1.15, 0), tin, 4.5, 0, -1.2, farm);
  add(new THREE.SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), tin, 4.5, 2.3, -1.2, farm);
  // A wind pump.
  const mill = new THREE.Group(); mill.position.set(-1.7, 0, 0.3); farm.add(mill);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const leg = add(new THREE.CylinderGeometry(0.018, 0.024, 1.75, 4), dark, a * 0.13, 0.86, b * 0.13, mill); leg.rotation.set(-b * 0.13, 0, a * 0.13); }
  const wheel = new THREE.Group(); wheel.position.set(0, 1.78, 0.12); mill.add(wheel);
  for (let i = 0; i < 14; i++) { const v = add(new THREE.BoxGeometry(0.075, 0.22, 0.006), tin, 0, 0, 0, wheel), a = (i / 14) * Math.PI * 2; v.position.set(Math.sin(a) * 0.24, Math.cos(a) * 0.24, 0); v.rotation.set(0, 0.5, -a, "ZYX"); }
  add(new THREE.BoxGeometry(0.02, 0.16, 0.36), tin, 0, 1.78, -0.24, mill);
  const leaf = new THREE.IcosahedronGeometry(1, 1), foliage = solid(0x20251a);
  for (const [x, z, h] of [[-3.4, -1.6, 1.5], [-4.3, -0.6, 1.2], [6.4, -1.8, 1.7]]) { add(new THREE.CylinderGeometry(0.03, 0.05, h * 0.6, 5), dark, x, h * 0.3, z, farm); for (let i = 0; i < 34; i++) { const u = R(), a = R() * 6.283, w = h * 0.46 * Math.sqrt(R()) * Math.sin(0.35 + 2.5 * u); add(leaf, foliage, x + Math.cos(a) * w, h * (0.42 + 0.72 * u), z + Math.sin(a) * w, farm).scale.set(h * (0.09 + 0.08 * R()), h * (0.06 + 0.06 * R()), h * 0.1); } }
  const pane = solid(0xffb257, 2.4), windows = [];
  for (const [x, y, z] of [[-0.20, 0.36, 0.72], [0.14, 0.36, 0.54]]) { const w = add(new THREE.PlaneGeometry(0.17, 0.20), pane, x + 0.42, y, z, farm); w.rotation.y = 0.5; windows.push(w); }
  farm.position.set(17.5, 0, -47);
  scene.add(farm);

  // The grain elevator: what you see first of any town out here.
  const elevator = new THREE.Group(), concrete = solid(0xa9a497), silo = new THREE.CylinderGeometry(0.46, 0.46, 3.4, 20).translate(0, 1.7, 0);
  for (let i = 0; i < 7; i++) for (const row of [0, 0.8]) add(silo, concrete, i * 0.86, 0, -row, elevator);
  add(new THREE.BoxGeometry(6.1, 0.34, 0.8).translate(0, 3.55, 0), concrete, 2.6, 0, -0.4, elevator);
  add(new THREE.BoxGeometry(1.15, 5.1, 1.5).translate(0, 2.55, 0), concrete, 6.5, 0, -0.4, elevator);
  add(new THREE.BoxGeometry(0.7, 0.5, 0.8).translate(0, 5.3, 0), concrete, 6.5, 0, -0.4, elevator);
  elevator.position.set(-35, 0, -66); elevator.rotation.y = 0.35;
  scene.add(elevator);

  const car = new THREE.Group(), paint = solid(0x20262a), rear = solid(0xff2a16, 3.4), amber = solid(0xff9a28, 5.0);
  const sideOf = new THREE.Shape(); sideOf.moveTo(-0.24, 0.035); sideOf.lineTo(0.24, 0.035); sideOf.lineTo(0.245, 0.10); sideOf.lineTo(0.15, 0.112); sideOf.lineTo(0.09, 0.172); sideOf.lineTo(-0.21, 0.176); sideOf.lineTo(-0.245, 0.11); sideOf.closePath();
  add(new THREE.ExtrudeGeometry(sideOf, { depth: 0.16, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.016, bevelSegments: 3 }).translate(0, 0, -0.08), paint, 0, 0, 0, car).rotation.y = Math.PI / 2;
  for (const x of [-0.075, 0.075]) { add(new THREE.BoxGeometry(0.024, 0.026, 0.008), rear, x, 0.112, 0.262, car); for (const z of [-0.15, 0.15]) add(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 14).rotateZ(Math.PI / 2), dark, x * 1.1, 0.036, z, car); }
  const hazard = [-0.079, 0.079].map((x) => add(new THREE.BoxGeometry(0.016, 0.014, 0.010), amber, x, 0.090, 0.263, car));
  car.position.set(0.03, 0, -7.2); car.rotation.y = -0.07;
  scene.add(car);
  await nextFrame();

  /* ---- What it has picked up ---------------------------------------------------------- */
  const DN = many ? 9000 : 2400, chips = new THREE.BufferGeometry();
  chips.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DN * 3), 3));
  chips.setAttribute("aSeed", new THREE.BufferAttribute(Float32Array.from({ length: DN * 4 }, R), 4));
  const debris = new THREE.Points(chips, shader({
    transparent: true, depthWrite: false, uniforms: S,
    vertexShader: /* glsl */ `attribute vec4 aSeed; varying vec4 vC; varying float vA;
      ${LIGHT}
      ${FADE}
      void main() {
        float life = 7.0 + 9.0 * aSeed.x, age = fract(uTime / life + aSeed.y), r0 = uFoot.w;
        float r = (r0 * 0.9 + 1.0) + (4.0 + 1.5 * r0 + 9.0 * uStage.y) * pow(aSeed.z, 1.6) * (0.6 + 0.7 * age), y = (3.0 + 2.6 * r0) * pow(aSeed.w, 1.3) * sin(3.14159 * age) * (0.4 + 0.6 * uStage.z);
        float a = aSeed.x * 40.0 + uTime * (1.9 - 1.1 * aSeed.z) * (aSeed.w * 0.3 + 0.85);
        vec3 p = vec3(uFoot.x + cos(a) * r, y, uFoot.y - sin(a) * r);
        vec4 e = viewMatrix * vec4(p, 1.0); float size = (0.05 + 0.34 * pow(aSeed.x, 9.0)) * (0.55 + 0.6 * abs(sin(uTime * (3.0 + 5.0 * aSeed.z) + a))) * uPx / max(-e.z, 0.1), least = 1.1 * max(uPx / 1000.0, 1.0);
        gl_PointSize = clamp(size, least, 26.0); vA = a * 3.0 + uTime * 4.0 * aSeed.y;
        vec3 c = mix(vec3(0.012, 0.012, 0.011), vec3(0.075, 0.055, 0.036), aSeed.y);
        vC = vec4(c, uStage.y * min(size / least + 0.15, 1.0) * smoothstep(0.0, 0.08, age) * smoothstep(1.0, 0.9, age) * 0.9);
        gl_Position = vC.a > 0.01 ? projectionMatrix * e : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: "varying vec4 vC; varying float vA; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; q = mat2(cos(vA), sin(vA), -sin(vA), cos(vA)) * q; if (abs(q.x) > 0.85 || abs(q.y) > 0.34) discard; gl_FragColor = vC; }",
  }));
  debris.frustumCulled = false;
  debris.renderOrder = -10;
  debris.material.depthTest = false;
  scene.add(debris);

  // Straw and grit going past us, in toward it.
  const CN = many ? 900 : 260, straw = new THREE.InstancedBufferGeometry();
  straw.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3));
  straw.setIndex([0, 1, 2, 1, 3, 2]);
  straw.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: CN * 4 }, R), 4));
  straw.instanceCount = CN;
  const chaff = new THREE.Mesh(straw, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...S, uRun: { value: 0 } },
    vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uRun; varying vec4 vC;
      ${LIGHT}
      void main() {
        float s = fract(aSeed.x + uRun * (0.030 + 0.035 * aSeed.y)), z = 1.0 - 19.0 * s;
        vec3 p = vec3((aSeed.y - 0.5) * 16.0 + (uFoot.x * 0.05) * s * 4.0, 0.03 + 1.9 * aSeed.z * aSeed.z + 0.10 * sin(uTime * 3.0 + aSeed.w * 30.0), z);
        vec3 dir = normalize(vec3(0.35 * sin(uTime * 2.0 + aSeed.w * 50.0), 0.22 * cos(uTime * 2.6 + aSeed.x * 50.0), -1.0));
        float len = 0.012 + 0.050 * aSeed.w * uStage.z; vec4 e0 = viewMatrix * vec4(p, 1.0), e1 = viewMatrix * vec4(p + dir * len, 1.0);
        vec4 a = projectionMatrix * e0, b = projectionMatrix * e1; vec2 n = normalize((b.xy / b.w - a.xy / a.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0) + 1e-5); n = vec2(-n.y, n.x);
        float d = max(-e0.z, 0.2), w = max(0.0022, 0.7 * d / uPx);
        vec4 c = position.x > 0.5 ? b : a; c.xy += n * position.y * w * vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        vC = vec4(mix(vec3(0.030, 0.026, 0.018), vec3(0.17, 0.125, 0.070), aSeed.z * aSeed.z), uStage.z * smoothstep(0.8, 3.0, d) * smoothstep(1.0, 0.8, s) * min(0.0022 * uPx / d + 0.2, 1.0) * 0.85);
        gl_Position = vC.a > 0.01 && e0.z < -0.15 && e1.z < -0.15 ? c : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: "varying vec4 vC; void main() { gl_FragColor = vC; }",
  }));
  chaff.frustumCulled = false;
  chaff.renderOrder = 5;
  scene.add(chaff);

  /* ---- What happens ---------------------------------------------------------------------- */
  const T = (...p) => track(p), story = {
    wall: T([0, 0.30], [13, 1], [86, 1], [98, 0.35], [LOOP, 0.30]),
    tip: T([0, 1], [11, 1], [22, 0.56], [29, 0.22], [34.5, 0], [90, 0], [97, 0.55], [101, 1], [LOOP, 1]),
    girth: T([0, 1.4], [34, 1.6], [46, 5.0], [58, 11], [72, 12.5], [83, 3.6], [90, 1.1], [98, 0.7], [LOOP, 1.4]),
    dust: T([0, 0], [27, 0], [34, 0.55], [43, 1], [80, 1], [92, 0.25], [97, 0], [LOOP, 0]),
    force: T([0, 0.10], [26, 0.18], [44, 0.55], [60, 1], [74, 1], [92, 0.25], [LOOP, 0.10]),
    lean: T([0, 0.15], [34, 0.25], [60, 0.40], [76, 0.55], [92, 1.5], [100, 0.4], [LOOP, 0.15]),
    x: T([0, -14], [34, -13], [58, -9], [72, 3], [90, 22], [LOOP, -14]),
    z: T([0, -225], [32, -205], [58, -118], [70, -96], [80, -108], [92, -165], [LOOP, -225]),
    look: T([0, 0.30], [12, 0.33], [24, 0.24], [34, 0.17], [48, 0.19], [66, 0.27], [80, 0.22], [92, 0.20], [LOOP, 0.30]),
  };
  const look = { bloom: 0.22, threshold: 0.90, exposure: 1.06, contrast: 1.14, saturation: 0.96, vignette: 0.40, grain: 0.030, edge: 0.12 };
  let opened = 0, seen = -9, nextBolt = 3, nextInner = 1, arcs = [], dark_ = false;

  return {
    scene, look, pixels: 1.5e6, fov: 54, maxHFov: 100,
    update(e, cam) {
      const t = e.t;
      if (t - seen > 1) opened = t;
      seen = t;
      const s = (t - opened) % LOOP, V = (k) => story[k](s), force = V("force"), portrait = e.aspect < 0.9;
      S.uFoot.value.set(V("x") * (portrait ? 0.4 : 1), V("z"), V("tip"), V("girth"));
      S.uStage.value.set(V("wall"), V("dust"), force, V("lean"));
      chaff.material.uniforms.uRun.value += e.dt * (3 + 22 * force);

      // Lightning. It flickers: each stroke uses the same path two or three times.
      const bolt = S.uBolt.value, inner = S.uInner.value;
      if (t > nextBolt || nextBolt - t > 20) { bolt.set(-0.75 + 1.35 * R(), 1, R() * 90, 0); nextBolt = t + 4 + 8 * R(); bolt.w = t; }
      const since = t - bolt.w, stroke = (at, k) => (since > at ? Math.exp(-(since - at) * k) : 0);
      bolt.y = Math.min(1.2, stroke(0, 16) + 0.75 * stroke(0.13, 14) + 0.9 * stroke(0.24, 7));
      if (t > nextInner || nextInner - t > 20) { inner.set(S.uFoot.value.x + (R() - 0.5) * 260, S.uFoot.value.y + (R() - 0.4) * 260, 0, t); nextInner = t + 1.2 + 3.2 * R(); }
      const glow = t - inner.w;
      inner.z = Math.max(0, Math.exp(-glow * 4.5) * (0.65 + 0.35 * Math.sin(glow * 47)) + 0.6 * Math.exp(-Math.abs(glow - 0.35) * 14));

      // It takes the power lines: blue-green arcs at its foot, and the farm goes dark.
      const cuts = [44.5, 46.1, 52.3, 58.8];
      S.uArc.value = cuts.reduce((m, at) => Math.max(m, s > at && s < at + 0.9 ? Math.exp(-(s - at) * 5) * (0.6 + 0.4 * Math.sin((s - at) * 90)) : 0), 0);
      pane.uniforms.uGlowing.value = s > 46.1 && s < 100 ? 0.012 : 2.4;
      wheel.rotation.z = -(t * 1.6 + 26 * force * Math.sin(t * 0.05));
      const blink = Math.sin(t * 5.2) > 0;
      amber.uniforms.uGlowing.value = blink ? 5 : 0.08;

      const shake = 0.0012 + 0.0050 * force * force, n = (f, k) => Math.sin(t * f + k) + 0.6 * Math.sin(t * f * 2.13 + k * 1.7);
      cam.position.set(e.mx * 0.030, 0.20 - e.my * 0.012, 0);
      const yaw = Math.atan2(S.uFoot.value.x * 0.55, -S.uFoot.value.y) + e.mx * 0.07 + shake * n(7.1, 1), pitch = V("look") - e.my * 0.05 + shake * n(8.3, 4);
      cam.rotation.set(pitch, -yaw, 0.006 * Math.sin(t * 0.2) + shake * 0.6 * n(6.2, 2), "YXZ");
      look.saturation = 0.96 - 0.25 * e.night;
      look.exposure = 1.06 - 0.36 * e.night;
    },
  };
}
