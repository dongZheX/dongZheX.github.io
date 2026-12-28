/**
 * Milky Way: our own galaxy, seen from where nobody has ever stood. The whole wheel turns under
 * us while we glide from far above it down to skim the arms, with the golden heart rising ahead.
 *
 * The disk is a baked map seen from above (young stars, dust, stellar nurseries, old stars),
 * given real thickness: each pixel steps through it, gathering light and losing some to dust, so
 * lanes stand in front of what lies behind them. Tens of thousands of single stars, laid along
 * the same arms, carry the parallax. One unit is a tenth of the galaxy's radius.
 */
const SIZE = 10; // radius of the disk
const EXTENT = 1.1; // half width of the baked map, in radii
const PITCH = 0.245; // how tightly the arms are wound
const BAR = 0.21; // where the arms leave the bar

export default async function buildGalaxy(kit) {
  const { THREE, env, bake, shader, motes } = kit;
  const scene = new THREE.Scene();
  const res = env.mobile ? 1024 : 2048;

  const map = await bake(/* glsl */ `varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * ${(2 * EXTENT).toFixed(2)};
      vec2 w = vec2(fbm(p * 3.0 + 5.0), fbm(p * 3.0 + 41.0)) - 0.5, w2 = vec2(fbm(p * 12.0 + 15.0), fbm(p * 12.0 + 71.0)) - 0.5;
      float calm = smoothstep(0.12, 0.5, length(p));
      vec2 q = p + w * 0.115 * calm + w2 * 0.030 * (0.3 + calm);
      float r = length(q), l = log(max(r, 0.02) / ${BAR.toFixed(2)}) / ${PITCH.toFixed(3)}, ph = atan(q.y, q.x) + l;
      // Everything below is drawn in coordinates that run along the arms.
      vec3 s = vec3(cos(ph), sin(ph), 0.0);
      float feather = fbm3(s * 4.5 + vec3(0.0, 0.0, l * 1.6)), fine = fbm3(s * 13.0 + vec3(9.0, 4.0, l * 5.0));
      float clump = fbm(q * 24.0 + 3.0), knot = fbm(q * 62.0 + 9.0), grit = fbm(q * 150.0 + 21.0);
      // Dark filaments, thin as hairs, that lie along the arms and fork off them.
      float f1 = 1.0 - abs(2.0 * vnoise3(s * 20.0 + vec3(3.0, 8.0, l * 5.0) + (clump - 0.5) * 3.0) - 1.0), f2 = 1.0 - abs(2.0 * vnoise3(s * 44.0 + vec3(1.0, 2.0, l * 13.0) + (knot - 0.5) * 4.0) - 1.0);
      float hair = pow(f1, 5.0) + 0.6 * pow(f2, 5.0);
      float major = 0.5 + 0.5 * cos(2.0 * ph), minor = 1.0 - major, reach = smoothstep(${(BAR * 0.8).toFixed(3)}, ${(BAR * 1.7).toFixed(3)}, r);
      float ridge = pow(major, 5.0), side = pow(minor, 7.0) * smoothstep(0.26, 0.46, r);
      float spur = smoothstep(0.50, 0.78, feather) * 0.42;
      float arm = ridge + 0.55 * side + spur * (0.4 + major);
      float edge = 1.0 - smoothstep(0.60, 1.04, r + 0.34 * w.x + 0.10 * (feather - 0.5) - 0.10 * ridge);

      float young = arm * reach * exp(-r * 1.15) * edge * (0.20 + 2.3 * clump * clump * (0.35 + fine)) * (0.15 + 1.1 * knot + 0.9 * grit * grit);
      float old = exp(-r * 3.3) * (0.62 + 0.38 * arm) * (0.55 + 0.45 * knot + 0.45 * grit) * edge;
      // Dust gathers along the inner side of every arm and frays outward in feathers.
      float inner = 0.5 + 0.5 * cos(2.0 * (ph + 0.34)), inner2 = 0.5 + 0.5 * cos(2.0 * (ph + 0.34) + 3.14159);
      float lane = pow(inner, 9.0) + 0.55 * pow(inner2, 12.0) * smoothstep(0.28, 0.5, r);
      float dust = lane * (0.10 + 1.0 * fine + 0.9 * hair) + 0.55 * hair * (0.25 + arm) * smoothstep(0.35, 0.60, feather) + 0.60 * smoothstep(0.50, 0.72, fine) * (0.3 + 0.7 * smoothstep(0.35, 0.65, feather)) * (0.35 + arm);
      dust *= smoothstep(${(BAR * 0.75).toFixed(3)}, ${(BAR * 1.35).toFixed(3)}, r) * exp(-r * 0.9) * edge * (0.25 + 1.3 * clump);
      // Two straight lanes run down the bar.
      float across = (q.y - 0.030 * sign(q.x) * smoothstep(0.0, 0.05, abs(q.x))) / 0.011;
      dust += exp(-across * across) * smoothstep(0.03, 0.07, abs(q.x)) * smoothstep(0.26, 0.17, abs(q.x)) * (0.3 + 0.9 * clump);
      float nursery = smoothstep(0.60, 0.76, fbm(q * 52.0 + 27.0)) * smoothstep(0.35, 0.65, clump) * (pow(major, 4.0) + 0.5 * side) * reach * edge * (0.2 + 1.4 * grit);
      gl_FragColor = sqrt(clamp(vec4(young, dust, nursery, old), 0.0, 1.0));
    }`, res, res, { type: THREE.UnsignedByteType, wrap: false, tiles: 12 });

  const spin = { value: 0 }, burst = { value: new THREE.Vector4(0, 0, 99, 0) }; // supernova: x, z in radii, age, strength

  const disk = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    depthTest: false, depthWrite: false,
    uniforms: { tMap: { value: map }, uSpin: spin, uBurst: burst },
    vertexShader: "varying vec3 vRay; void main() { vRay = transpose(mat3(viewMatrix)) * vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0); gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D tMap; uniform vec4 uBurst;
      uniform float uSpin, uTime, uSnow, uRain, uFlash, uNight;
      varying vec3 vRay;
      const int STEPS = ${env.mobile ? 16 : 26};
      const float TALL = 0.19;

      vec3 stars(vec3 rd, float grid, float keep, float px) {
        vec3 f = abs(rd), id = floor(rd / max(f.x, max(f.y, f.z)) * grid + 0.5);
        if (hash13(id + 11.0) > keep) return vec3(0.0);
        float mag = pow(hash13(id + 71.0), 8.0), hue = hash13(id + 29.0);
        float d = length(cross(rd, normalize(id + 0.6 * (vec3(hash13(id + 5.0), hash13(id + 9.0), hash13(id + 3.0)) - 0.5)))) / px;
        return exp(-d * d * 1.5) * (0.10 + 1.9 * mag) * mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.82, 0.62), hue * hue);
      }
      // Another galaxy, far off: a soft tilted ellipse with a bright middle.
      vec3 island(vec3 rd, vec3 at, vec3 axis, float size, float flat_, vec3 tint) {
        vec3 c = normalize(at);
        if (dot(rd, c) < 0.9) return vec3(0.0);
        vec3 u = normalize(axis - c * dot(axis, c)), v = cross(c, u);
        vec2 q = vec2(dot(rd, u), dot(rd, v) / flat_) / size;
        float d = length(q), arms = 0.75 + 0.35 * sin(2.0 * atan(q.y, q.x) + 5.0 * log(d + 0.05));
        return tint * (0.30 * exp(-d * 2.6) * arms + 0.8 * exp(-d * 14.0));
      }

      void main() {
        vec3 rd = normalize(vRay), ro = cameraPosition / ${SIZE.toFixed(1)};
        float px = max(length(fwidth(rd)), 1e-5);
        vec3 sky = vec3(0.0010, 0.0012, 0.0030);
        sky += stars(rd, 70.0, 0.10, px) + stars(rd, 170.0, 0.09, px) * 0.45;
        sky += island(rd, vec3(-0.80, 0.16, -1.0), vec3(1.0, 0.5, 0.0), 0.080, 0.30, vec3(1.0, 0.86, 0.74));
        sky += island(rd, vec3(1.0, 0.22, 0.35), vec3(0.2, 1.0, 0.0), 0.045, 0.50, vec3(0.74, 0.86, 1.0));
        sky += island(rd, vec3(0.5, 0.10, 1.0), vec3(1.0, -0.4, 0.0), 0.055, 0.25, vec3(1.0, 0.84, 0.70));
        sky += island(rd, vec3(-0.1, 0.30, 1.0), vec3(1.0, 0.8, 0.0), 0.030, 0.70, vec3(0.80, 0.88, 1.0));

        vec3 col = vec3(0.0), through = vec3(1.0);
        float ca = cos(uSpin), sa = sin(uSpin), fall = min(rd.y, -1e-4);
        mat2 turn = mat2(ca, -sa, sa, ca);
        vec2 mid = turn * (ro.xz - rd.xz * ro.y / fall) / ${(2 * EXTENT).toFixed(2)};
        vec2 gx = dFdx(mid), gy = dFdy(mid);
        if (rd.y < -0.004) {
          // Close to the arms the map runs out of detail, so break it up further.
          float foot = max(length(gx), length(gy)), grain = mix(0.5, fbm(mid * 420.0), smoothstep(0.0040, 0.0010, foot)), knots = mix(0.5, vnoise(mid * 150.0 + 4.0), smoothstep(0.008, 0.002, foot));
          float lumps = 0.48 + 1.5 * grain * grain + 0.6 * knots * knots, wisps = 0.35 + 1.5 * pow(1.0 - abs(2.0 * mix(grain, knots, 0.4) - 1.0), 3.0) * 1.2;
          // Softens the steps into the film grain.
          float jitter = hash12(gl_FragCoord.xy + 7.0);
          vec3 oldC = mix(vec3(1.0, 0.70, 0.42), vec3(0.72, 0.86, 1.05), uSnow * 0.7), heart = mix(vec3(1.0, 0.74, 0.42), vec3(0.80, 0.90, 1.05), uSnow * 0.7);
          vec3 youngC = mix(vec3(0.36, 0.55, 1.0), vec3(0.42, 0.74, 1.1), uSnow), pinkC = mix(vec3(1.0, 0.20, 0.36), vec3(0.50, 0.60, 1.0), uSnow * 0.8);
          for (int i = 0; i < STEPS; i++) {
            // Steps crowd toward the middle of the disk, where the dust and young stars are.
            float k = 1.0 - 2.0 * (float(i) + jitter) / float(STEPS), y = TALL * k * abs(k) * abs(k);
            float dt = TALL * (3.0 * k * k + 0.0015) * 2.0 / float(STEPS) / -fall, t = (y - ro.y) / fall;
            vec2 p = turn * (ro.xz + rd.xz * t);
            float r = length(p);
            if (r > 1.1) continue;
            vec4 m = textureGrad(tMap, p / ${(2 * EXTENT).toFixed(2)} + 0.5, gx, gy);
            m *= m;
            m.rb *= lumps; m.g *= mix(1.0, wisps, 0.55);
            float h = abs(y), veil = m.g * exp(-pow(y / (0.0030 + 0.0070 * m.g), 2.0));
            vec3 q = vec3(p.x * 0.60, y * 1.9, p.y * 1.25);
            float b = length(q), bulge = exp(-b * 46.0) * 30.0 + exp(-b * 19.0) * 3.4 + exp(-b * 9.5) * 0.10;
            vec3 light = oldC * m.a * m.a * exp(-h / 0.0085) * 19.0;
            light += youngC * m.r * (0.55 + 1.5 * m.r) * exp(-h / 0.0026) * 200.0;
            light += pinkC * m.b * exp(-h / 0.0026) * 105.0;
            light += heart * bulge * 2.6 * (1.0 + 0.5 * uFlash * uRain);
            light += vec3(0.32, 0.13, 0.06) * veil * 1.0;
            float bd = distance(p, uBurst.xy), echo = uBurst.z * 0.022;
            light += vec3(0.75, 0.85, 1.0) * uBurst.w * (m.r + m.g + 0.05) * exp(-h / 0.01) * (60.0 * exp(-bd * 38.0) + 26.0 * exp(-pow((bd - echo) / 0.010, 2.0)));
            col += through * light * dt;
            through *= exp(-veil * vec3(0.66, 0.95, 1.30) * 260.0 * dt);
          }
        }
        // The glow of the heart reaches past the disk.
        vec3 c = -ro; float near = dot(c, rd), miss = length(c - rd * max(near, 0.0));
        col += mix(vec3(1.0, 0.72, 0.44), vec3(0.7, 0.85, 1.1), uSnow * 0.7) * 0.016 * exp(-miss * 9.0);
        col += sky * through;
        gl_FragColor = vec4(col * (1.0 + 0.12 * uNight), 1.0);
      }`,
  }));
  disk.frustumCulled = false;
  disk.renderOrder = -10;
  scene.add(disk);

  /* ---- Single stars --------------------------------------------------------- */
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.9;
  const N = env.mobile ? 16000 : 60000, spot = new Float32Array(N * 3), info = new Float32Array(N * 4), arms = [];
  for (let i = 0; i < N; i++) {
    const kind = rnd();
    let r, th, y, tint, mag = Math.pow(rnd(), 11);
    if (kind < 0.66) {
      // Along an arm: the two great ones, or one of the fainter pair between them.
      r = 0.2 + 0.82 * Math.pow(rnd(), 0.85);
      const main = rnd() < 0.68, l = Math.log(r / BAR) / PITCH;
      th = (rnd() < 0.5 ? 0 : Math.PI) + (main ? 0 : Math.PI / 2) - l + gauss() * (main ? 0.42 : 0.34);
      y = gauss() * 0.010;
      tint = rnd() < 0.10 ? 2 : 0;
      if (main && r > 0.3 && r < 0.8 && arms.length < 60) arms.push([r, th]);
    } else if (kind < 0.95) {
      r = Math.min(-Math.log(1 - rnd()) * 0.17, 0.95);
      th = rnd() * Math.PI * 2;
      y = gauss() * (0.012 + 0.07 * Math.exp(-r * 9));
      tint = 1;
    } else {
      // The halo: old stars well out of the plane. They slide past as we move.
      r = 0.15 + 1.5 * rnd();
      th = rnd() * Math.PI * 2;
      y = gauss() * 0.55;
      tint = rnd() < 0.6 ? 1 : 0;
      mag *= 0.7;
    }
    // The map is warped by noise. A little scatter keeps the stars from drawing cleaner arms than it has.
    spot.set([Math.cos(th) * r * SIZE + gauss() * 0.25, y * SIZE, Math.sin(th) * r * SIZE + gauss() * 0.25], i * 3);
    info.set([mag, tint, rnd(), rnd()], i * 4);
  }
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute("position", new THREE.BufferAttribute(spot, 3));
  cloud.setAttribute("aInfo", new THREE.BufferAttribute(info, 4));
  const wheel = new THREE.Group();
  scene.add(wheel);
  const points = new THREE.Points(cloud, shader({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aInfo; uniform float uPx, uTime, uSnow; varying vec3 vC; varying float vBig;
      void main() {
        vec4 v = modelViewMatrix * vec4(position, 1.0);
        float d = length(v.xyz), size = uPx * (0.0030 + 0.034 * aInfo.x) / d, least = 1.35 * max(uPx / 1100.0, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(size, least, 26.0);
        vec3 c = aInfo.y < 0.5 ? mix(vec3(0.50, 0.68, 1.0), vec3(0.95, 0.97, 1.0), aInfo.z) : aInfo.y < 1.5 ? mix(vec3(1.0, 0.66, 0.38), vec3(1.0, 0.90, 0.74), aInfo.z) : vec3(1.0, 0.36, 0.46);
        c = mix(c, vec3(0.70, 0.86, 1.1), uSnow * 0.7);
        // Stars below the disk are seen through it.
        float under = position.y < 0.0 ? 0.35 : 1.0, twinkle = 1.0 + 0.25 * aInfo.x * sin(uTime * (0.6 + aInfo.w) + aInfo.w * 90.0);
        vC = c * c * (0.10 + 2.0 * aInfo.x) * under * twinkle * min(size / least + 0.35, 1.0) * smoothstep(0.4, 1.6, d);
        vBig = smoothstep(4.0, 12.0, gl_PointSize);
      }`,
    fragmentShader: /* glsl */ `varying vec3 vC; varying float vBig;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(q, q), soft = exp(-r2 * 4.5), crisp = exp(-r2 * 22.0) * 1.6 + exp(-r2 * 5.0) * 0.16 + (exp(-abs(q.x) * 26.0) * exp(-abs(q.y) * 5.0) + exp(-abs(q.y) * 26.0) * exp(-abs(q.x) * 5.0)) * 0.30;
        gl_FragColor = vec4(vC * mix(soft, crisp, vBig) * smoothstep(1.0, 0.7, r2), 1.0);
      }`,
  }));
  points.frustumCulled = false;
  wheel.add(points);

  /* ---- Now and then, a star goes out with a bang ------------------------------ */
  const nova = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uBurst: burst },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform vec4 uBurst; varying vec2 vUv;
      void main() {
        vec2 a = abs(vUv); float r = length(vUv), edge = smoothstep(1.0, 0.3, r);
        float g = 0.010 / (r * r * 22.0 + 0.004) + (exp(-a.x * 120.0) * exp(-a.y * 5.0) + exp(-a.y * 120.0) * exp(-a.x * 5.0)) * 1.2;
        gl_FragColor = vec4(mix(vec3(1.0, 0.82, 0.66), vec3(0.72, 0.84, 1.0), exp(-uBurst.z * 0.5)) * g * edge * uBurst.w, 1.0);
      }`,
  }));
  scene.add(nova);

  const ice = motes({ count: 220, color: 0xcfe4ff, size: 0.05, opacity: 0.5, box: [12, 7, 7], center: [0, 0, -5], drift: [-0.08, -0.05, 0.03] });
  const front = new THREE.Group();
  front.add(ice);
  scene.add(front);

  const look = { bloom: 0.20, threshold: 1.0, exposure: 1.0, contrast: 1.16, saturation: 1.14, vignette: 0.30, grain: 0.010, edge: 0.16 };
  let opened = 0, seen = -9, next = 9, orbit = 0.4;

  return {
    scene, look, pixels: 1.6e6, fov: 48, maxHFov: 100,
    update(e, cam) {
      const t = e.t, portrait = e.aspect < 0.9, f = burst.value;
      if (t - seen > 1) opened = t;
      seen = t;
      // Out over the whole wheel, then down along the arms toward the heart, and back out.
      const age = t - opened, out = 0.5 + 0.5 * Math.cos((age * Math.PI * 2) / 130), k = out * out * (3 - 2 * out);
      spin.value += e.dt * 0.011 * (1 + e.breeze * 1.6);
      wheel.rotation.y = -spin.value;
      orbit += e.dt * 0.006;
      const dist = THREE.MathUtils.lerp(8.6, portrait ? 19 : 15.0, k), el = THREE.MathUtils.lerp(0.30, 0.50, k) + e.my * 0.05 + 0.01 * Math.sin(t * 0.07), az = orbit + e.mx * 0.10;
      cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist);
      cam.lookAt(Math.sin(az) * 1.2, -0.4, Math.cos(az) * 1.2);
      cam.rotateZ(-0.14 - 0.10 * (1 - k) + 0.02 * Math.sin(t * 0.05));

      f.z += e.dt;
      next -= e.dt * (1 + e.rain * 3);
      if (next < 0) {
        const [r, a] = arms[Math.floor(Math.random() * arms.length)];
        f.set(Math.cos(a) * r, Math.sin(a) * r, 0, 0);
        next = 16 + Math.random() * 14;
      }
      f.w = Math.min(f.z / 0.35, 1) * Math.exp(-Math.max(f.z - 0.35, 0) * 0.34);
      if (f.z > 60) f.w = 0;
      nova.visible = f.w > 0.004;
      nova.position.set(f.x * SIZE, 0.06, f.y * SIZE).applyEuler(wheel.rotation);
      nova.quaternion.copy(cam.quaternion);
      nova.scale.setScalar(2.6 * (0.5 + 0.5 * f.w));

      front.position.copy(cam.position);
      front.quaternion.copy(cam.quaternion);
      ice.visible = e.snow > 0.02;
      ice.material.uniforms.uOpacity.value = 0.5 * e.snow;
    },
  };
}
