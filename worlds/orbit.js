/**
 * Orbit: one day in low Earth orbit, two minutes long. Out of the dark, with only cities and
 * aurora below, the sun breaks over the edge of the world and floods the clouds, climbs, and goes
 * down again on the other side. NASA Blue Marble and Black Marble surfaces, a drifting cloud deck
 * with shadows, a layered atmosphere with airglow, and a space station.
 */
export default async function buildOrbit(kit) {
  const { THREE, env, texture, bake, shader, roundedBox, tune } = kit;
  const hd = env.mobile ? "" : "_4k";
  const [day, lights, spec, normal, clouds] = await Promise.all([
    texture(`assets/env/earth_day${hd}.webp`, { wrap: true }),
    texture(`assets/env/earth_lights${hd}.webp`, { wrap: true }),
    texture("assets/env/earth_spec.webp", { color: false, wrap: true }),
    texture("assets/env/earth_normal.webp", { color: false, wrap: true }),
    texture("assets/env/earth_clouds.webp", { color: false, wrap: true }),
  ]);

  const scene = new THREE.Scene();
  const R = 26;
  const center = new THREE.Vector3(0, -26.4, -16);
  const sunDir = new THREE.Vector3(0.80, 0.115, -0.59).normalize();
  const common = {
    uSun: { value: sunDir }, uCenter: { value: center }, uR: { value: R },
  };

  /* ---- Sky: baked nebula plus individually coloured stars ---------------- */
  const sky = await bake(/* glsl */ `varying vec2 vUv;
    void main() {
      float th = vUv.x * 6.28318, ph = (vUv.y - 0.5) * 3.14159;
      vec3 d = vec3(cos(ph) * cos(th), sin(ph), cos(ph) * sin(th));
      vec3 n = normalize(vec3(0.34, 0.78, 0.52));
      float b = dot(d, n);
      float warp = fbm3(d * 3.0) - 0.5;
      float band = exp(-pow((b + warp * 0.16) * 4.6, 2.0));
      float dust = smoothstep(0.42, 0.72, fbm3(d * 7.5 + 4.0)) * exp(-pow((b + warp * 0.2) * 9.0, 2.0));
      float fine = fbm3(d * 22.0 + 9.0);
      vec3 col = band * (0.35 + 0.9 * fine) * mix(vec3(0.10, 0.13, 0.22), vec3(0.24, 0.17, 0.14), smoothstep(0.3, 0.8, fbm3(d * 2.2 + 2.0)));
      col *= 1.0 - 0.85 * dust;
      col += vec3(0.02, 0.025, 0.07) * pow(fbm3(d * 2.6 + 20.0), 3.0);
      gl_FragColor = vec4(col * 0.40, 1.0);
    }`, 2048, 1024);
  // 1 while the sun is behind the Earth: eyes adapt, and the sky fills with stars.
  const dark = { value: 1 };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { tSky: { value: sky }, uDark: dark },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform sampler2D tSky; uniform float uDark; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tSky, vUv).rgb * (1.0 + 1.6 * uDark), 1.0); }",
  }));
  scene.add(dome);

  const N = env.mobile ? 4000 : 11000;
  const sp = new Float32Array(N * 3), sc = new Float32Array(N * 3), ss = new Float32Array(N);
  const band = new THREE.Vector3(0.34, 0.78, 0.52).normalize(), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    v.randomDirection();
    if (i % 3 === 0) v.addScaledVector(band, -v.dot(band) * (0.75 + Math.random() * 0.2)).normalize();
    v.multiplyScalar(380).toArray(sp, i * 3);
    const mag = Math.pow(Math.random(), 7);
    const temp = Math.random();
    c.setRGB(1, 1, 1).lerp(new THREE.Color(temp < 0.5 ? 0x9fc4ff : 0xffc694), Math.abs(temp - 0.5) * 1.5).multiplyScalar(0.16 + Math.random() * 0.5 + mag * 5);
    c.toArray(sc, i * 3);
    ss[i] = 0.95 + mag * 2.4;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  starGeo.setAttribute("aSize", new THREE.BufferAttribute(ss, 1));
  const stars = new THREE.Points(starGeo, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { uDark: dark },
    vertexShader: /* glsl */ `attribute float aSize; uniform float uPx, uDark; varying vec3 vC;
      void main() { vC = color * (0.75 + 0.75 * uDark); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * 2.4 * max(uPx / 1900.0, 0.6); }`,
    fragmentShader: /* glsl */ `varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * exp(-r * r * 5.0) * step(r, 1.0), 1.0); }`,
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  /* ---- Earth ------------------------------------------------------------ */
  const planet = new THREE.Group();
  planet.position.copy(center);
  const spin = new THREE.Group();
  planet.add(spin);
  scene.add(planet);
  // The satellite cloud map is small for a view this close. Resample it smoothly, bend it
  // along turbulent flow, erode the edges into billows, and add streets of fair-weather cumulus.
  const cover = await bake(/* glsl */ `varying vec2 vUv; uniform sampler2D tSrc;
    float smoothCover(vec2 uv) {
      const vec2 S = vec2(1024.0, 512.0);
      vec2 p = uv * S - 0.5, f = fract(p), i = p - f;
      vec2 f2 = f * f, f3 = f2 * f;
      vec2 w0 = f2 - 0.5 * (f3 + f), w1 = 1.5 * f3 - 2.5 * f2 + 1.0, w3 = 0.5 * (f3 - f2), w2 = 1.0 - w0 - w1 - w3;
      vec2 s = w1 + w2, m = (i + 0.5 + w2 / s) / S, l = (i - 0.5) / S, h = (i + 2.5) / S;
      float c = texture2D(tSrc, m).a * s.x * s.y + texture2D(tSrc, vec2(l.x, m.y)).a * w0.x * s.y + texture2D(tSrc, vec2(h.x, m.y)).a * w3.x * s.y
              + texture2D(tSrc, vec2(m.x, l.y)).a * s.x * w0.y + texture2D(tSrc, vec2(m.x, h.y)).a * s.x * w3.y;
      return clamp(c / (s.x * s.y + (w0.x + w3.x) * s.y + s.x * (w0.y + w3.y)), 0.0, 1.0);
    }
    float billow(vec3 p) {
      float a = 0.5, s = 0.0;
      for (int i = 0; i < 5; i++) { float n = abs(vnoise3(p) * 2.0 - 1.0); s += a * n; p = p.yzx * 2.07 + 7.3; a *= 0.55; }
      return s / 1.06;
    }
    void main() {
      float ph = vUv.x * 6.283185, th = (1.0 - vUv.y) * 3.141593;
      vec3 p = vec3(-cos(ph) * sin(th), cos(th), sin(ph) * sin(th));
      vec3 w = vec3(fbm3(p * 16.0), fbm3(p * 16.0 + 31.0), fbm3(p * 16.0 + 67.0)) - 0.5;
      vec3 w2 = vec3(fbm3(p * 58.0 + w * 3.0), fbm3(p * 58.0 + 23.0 + w * 3.0), 0.5) - 0.5;
      vec2 shift = w.xy * 0.010 + w2.xy * 0.0042;
      shift.x /= max(sin(th), 0.25);
      float c = smoothCover(vUv + shift);
      vec3 q = p + w * 0.10 + w2 * 0.016;
      float street = smoothstep(0.52, 0.80, fbm3(q * vec3(17.0, 36.0, 17.0))) * smoothstep(0.40, 0.64, fbm3(p * 5.0 + 3.0));
      c = max(c, 0.40 * street);
      float puff = billow(q * 62.0) * 0.6 + billow(q * 190.0) * 0.4;
      float thin = smoothstep(0.02, 0.30, c) * (1.0 - 0.55 * smoothstep(0.55, 1.0, c));
      c = smoothstep(0.08, 0.80, c + (puff - 0.42) * 0.95 * thin);
      gl_FragColor = vec4(vec3(c), c);
    }`, env.mobile ? 2048 : 4096, env.mobile ? 1024 : 2048, { uniforms: { tSrc: { value: clouds } }, type: THREE.UnsignedByteType, tiles: 8 });
  const earthU = {
    ...common, tDay: { value: day }, tLights: { value: lights }, tSpec: { value: spec }, tNorm: { value: normal }, tClouds: { value: cover },
    uCloudShift: { value: 0 },
  };
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 110), shader({
    uniforms: earthU,
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN, vT, vW, vO;
      void main() {
        vUv = uv; vO = normalize(position);
        vN = normalize(mat3(modelMatrix) * normal);
        vT = normalize(mat3(modelMatrix) * cross(vec3(1e-4, 1.0, 0.0), normal));
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDay, tLights, tSpec, tNorm, tClouds; uniform vec3 uSun; uniform float uCloudShift, uNight;
      varying vec2 vUv; varying vec3 vN, vT, vW, vO;
      void main() {
        vec3 n0 = normalize(vN), t = normalize(vT), b = cross(n0, t), v = normalize(cameraPosition - vW);
        vec3 nm = texture2D(tNorm, vUv).xyz * 2.0 - 1.0;
        float water = texture2D(tSpec, vUv).r;
        vec3 n = normalize(n0 + (t * nm.x + b * nm.y) * 1.5 * (1.0 - water));
        float ndl0 = dot(n0, uSun), ndl = dot(n, uSun);

        // Cloud shadows fall away from the sun, longer when it is low.
        vec2 sh = vec2(dot(uSun, t), dot(uSun, b)) * 0.0028 / max(ndl0 + 0.16, 0.16);
        float shade = 1.0 - 0.62 * texture2D(tClouds, vUv + vec2(uCloudShift, 0.0) + sh, 1.0).a;

        // Sunlight reddens through the longer air path near the terminator.
        vec3 sunCol = mix(vec3(1.30, 0.50, 0.20), vec3(1.0, 0.97, 0.92), smoothstep(-0.04, 0.17, ndl0));
        float lit = smoothstep(-0.05, 0.20, ndl0) * max(ndl, 0.0) + 0.05 * smoothstep(-0.16, 0.06, ndl0);

        vec3 alb = texture2D(tDay, vUv).rgb;
        alb = mix(alb, alb * vec3(0.75, 0.95, 1.2) + vec3(0.002, 0.010, 0.022), water);
        vec3 col = alb * sunCol * lit * shade * 2.5;

        // Sunglint: slicks and currents change the roughness, so the glint has texture.
        float slick = fbm3(vO * vec3(24.0, 52.0, 24.0) + 2.4 * fbm3(vO * 11.0));
        float nh = max(dot(n0, normalize(uSun + v)), 0.0);
        float glint = pow(nh, mix(420.0, 150.0, slick)) * 0.55 + pow(nh, 44.0) * 0.16 * smoothstep(0.25, 0.75, slick);
        col += sunCol * glint * water * shade * smoothstep(-0.02, 0.14, ndl0);

        // City lights: warm, slightly shimmering through the air, dimmed under cloud.
        float dark = 1.0 - smoothstep(-0.14, 0.05, ndl0);
        vec3 l = texture2D(tLights, vUv).rgb;
        float e = max(l.r - 0.055, 0.0) * 1.35 + max(l.g - 0.08, 0.0) * 0.35;
        e = pow(e, 1.12) * (1.0 - 0.72 * texture2D(tClouds, vUv + vec2(uCloudShift, 0.0), 1.0).a);
        col += mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.86, 0.62), smoothstep(0.15, 0.9, e)) * e * dark * (2.1 + 0.9 * uNight);
        col += alb * vec3(0.05, 0.08, 0.15) * dark * 0.5;

        // Aerial perspective builds up toward the limb.
        float fres = pow(1.0 - max(dot(n0, v), 0.0), 4.6);
        float dayA = smoothstep(-0.14, 0.34, ndl0);
        vec3 air = mix(vec3(0.95, 0.36, 0.14), vec3(0.16, 0.42, 0.95), smoothstep(-0.05, 0.16, ndl0));
        col = mix(col, air * 0.95, clamp(fres * dayA, 0.0, 0.85));
        col += vec3(0.010, 0.030, 0.075) * dayA;
        col += vec3(0.02, 0.05, 0.10) * fres;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  spin.add(earth);

  const deck = new THREE.Mesh(new THREE.SphereGeometry(R * 1.0045, 128, 90), shader({
    transparent: true, depthWrite: false, uniforms: earthU,
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN, vT, vW, vO;
      void main() {
        vUv = uv; vO = normalize(position); vN = normalize(mat3(modelMatrix) * normal);
        vT = normalize(mat3(modelMatrix) * cross(vec3(1e-4, 1.0, 0.0), normal));
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tClouds; uniform vec3 uSun; uniform float uCloudShift, uRain, uFlash, uTime;
      varying vec2 vUv; varying vec3 vN, vT, vW, vO;
      void main() {
        vec3 n = normalize(vN), t = normalize(vT), b = cross(n, t), v = normalize(cameraPosition - vW);
        vec2 uv = vUv + vec2(uCloudShift, 0.0);
        float c = texture2D(tClouds, uv).a;
        if (c < 0.004) discard;
        // Self shadowing: compare with the cover a little closer to the sun.
        vec2 toSun = vec2(dot(uSun, t), dot(uSun, b)) * 0.0016;
        float ahead = texture2D(tClouds, uv + toSun).a, here = texture2D(tClouds, uv).a;
        float relief = clamp(1.0 + (here - ahead) * 1.7, 0.42, 1.45);
        float ndl = dot(n, uSun);
        vec3 sunCol = mix(vec3(1.5, 0.48, 0.18), vec3(1.0, 0.98, 0.95), smoothstep(-0.02, 0.18, ndl));
        float lit = smoothstep(-0.09, 0.30, ndl);
        vec3 col = sunCol * lit * relief * 0.92 + vec3(0.010, 0.016, 0.032);
        // Thunderheads flickering on the night side.
        vec3 cell = floor(vO * 9.0);
        float strike = step(0.992 - uRain * 0.05, hash13(cell + floor(uTime * 7.0))) * smoothstep(0.55, 0.9, c);
        col += vec3(0.75, 0.82, 1.0) * strike * (1.0 - lit) * (0.5 + uRain) * smoothstep(0.62, 0.1, length(fract(vO * 9.0) - 0.5));
        float fres = pow(1.0 - max(dot(n, v), 0.0), 4.2);
        col = mix(col, mix(vec3(1.1, 0.42, 0.16), vec3(0.32, 0.60, 1.05), smoothstep(-0.02, 0.16, ndl)) * lit, fres * 0.75);
        gl_FragColor = vec4(col, c * mix(0.34, 0.92, lit));
      }`,
  }));
  spin.add(deck);

  /* ---- Atmosphere: height above the limb, computed along each view ray ---- */
  const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 96, 64), shader({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: common,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uCenter; uniform float uR; varying vec3 vW;
      void main() {
        vec3 d = normalize(vW - cameraPosition), oc = uCenter - cameraPosition;
        float tca = dot(oc, d);
        vec3 p = cameraPosition + d * tca - uCenter;
        float alt = length(p) - uR;
        if (alt < -0.05) discard;
        float s = dot(p / (alt + uR), uSun);
        float a = max(alt, 0.0);
        float dayA = smoothstep(-0.20, 0.24, s), dusk = smoothstep(-0.26, -0.02, s) * (1.0 - smoothstep(-0.02, 0.18, s));
        vec3 col = mix(vec3(0.62, 0.86, 1.0), vec3(1.0, 0.62, 0.34), dusk) * exp(-a / 0.07) * dayA * 1.15;
        col += vec3(0.10, 0.36, 1.0) * exp(-a / 0.30) * dayA * (1.0 - 0.7 * dusk) * 0.95;
        col += vec3(1.0, 0.40, 0.12) * exp(-a / 0.12) * dusk * 1.3;
        col += vec3(0.55, 0.20, 0.45) * exp(-a / 0.55) * dusk * 0.28;
        // Airglow, the thin green line above the night side.
        float line = exp(-pow((a - 0.46) / 0.055, 2.0)) + 0.35 * exp(-pow((a - 0.40) / 0.16, 2.0));
        col += vec3(0.22, 0.62, 0.30) * line * (1.0 - dayA) * 0.16;
        col += vec3(0.04, 0.09, 0.20) * exp(-a / 0.3) * (1.0 - dayA) * 0.7;
        // Forward scattering around the sun.
        float g = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.72, 0.42) * pow(g, 40.0) * exp(-a / 0.5) * 1.6;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  planet.add(air);

  /* ---- Aurora ------------------------------------------------------------ */
  const curtain = new THREE.PlaneGeometry(1, 1, 220, 1);
  const cp = curtain.attributes.position, cu = curtain.attributes.uv;
  for (let i = 0; i < cp.count; i++) {
    const x = cu.getX(i), y = cu.getY(i);
    const a = Math.PI + 0.10 + x * 1.35, tilt = 0.30 + x * 0.34 + 0.030 * Math.sin(x * 11) + 0.012 * Math.sin(x * 23 + 1);
    v.set(Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt)).multiplyScalar(R + 0.10 + y * 2.1);
    cp.setXYZ(i, v.x, v.y, v.z);
  }
  const aurora = new THREE.Mesh(curtain, shader({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uDark: dark },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform float uTime, uBreeze, uNight, uDark; varying vec2 vUv;
      void main() {
        float x = vUv.x * 26.0;
        float rays = pow(vnoise(vec2(x * 7.0 + uTime * 0.55, uTime * 0.25)), 1.6) * 0.75 + 0.25;
        float body = smoothstep(0.28, 0.78, fbm(vec2(x * 0.42 - uTime * 0.05, uTime * 0.07)));
        float top = 0.35 + 0.65 * vnoise(vec2(x * 1.7, uTime * 0.2));
        float y = vUv.y / top;
        float f = smoothstep(0.0, 0.16, y) * exp(-y * 3.4) * 1.25 * rays * body;
        vec3 col = mix(vec3(0.10, 0.95, 0.42), vec3(0.50, 0.14, 0.85), smoothstep(0.18, 0.75, y));
        float ends = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        gl_FragColor = vec4(col * f * ends * (0.35 + 1.25 * uDark + uBreeze * 1.6), 1.0);
      }`,
  }));
  aurora.frustumCulled = false;
  planet.add(aurora);

  /* ---- Sun ---------------------------------------------------------------- */
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uTime;
      void main() {
        float r = length(vUv);
        float disc = smoothstep(0.034, 0.022, r) * 30.0;
        float glow = 0.055 / (r * r * 18.0 + 0.02) * smoothstep(1.0, 0.1, r);
        float a = atan(vUv.y, vUv.x);
        float rays = pow(abs(cos(a * 3.0)), 90.0) * exp(-r * 5.5) * 0.16 + pow(abs(sin(a * 3.0)), 220.0) * exp(-r * 8.0) * 0.08;
        float streak = exp(-abs(vUv.y) * 130.0) * exp(-abs(vUv.x) * 3.6) * 0.7;
        gl_FragColor = vec4(vec3(1.0, 0.90, 0.74) * (disc + glow + rays) + vec3(0.45, 0.68, 1.0) * streak, 1.0);
      }`,
  }));
  scene.add(sun);
  // Glare is in the lens, so it spills over the edge of the Earth as well.
  const glare = new THREE.Mesh(sun.geometry, shader({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uSeen: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uSeen;
      void main() {
        float r = length(vUv), a = atan(vUv.y, vUv.x), edge = smoothstep(1.0, 0.15, r);
        float spikes = pow(abs(cos(a * 4.0 + 0.3)), 60.0) * exp(-r * 4.0) * 0.55 + pow(abs(cos(a * 9.0 + 1.1)), 24.0) * exp(-r * 7.0) * 0.30;
        float g = 0.030 / (r * r * 10.0 + 0.03) + spikes + exp(-abs(vUv.y) * 70.0) * exp(-abs(vUv.x) * 2.4) * 0.55;
        gl_FragColor = vec4(mix(vec3(1.0, 0.60, 0.30), vec3(1.0, 0.90, 0.76), exp(-r * 5.0)) * g * edge * uSeen, 1.0);
      }`,
  }));
  glare.renderOrder = 9;
  scene.add(glare);

  /* ---- Space station ----------------------------------------------------- */
  // Metals need something to reflect: black space, a blue-white Earth below and one hard sun.
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uSun: { value: sunDir } },
    vertexShader: "varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uSun; varying vec3 vD; void main() { vec3 d = normalize(vD);
      vec3 c = mix(vec3(0.006, 0.008, 0.016), vec3(0.16, 0.30, 0.52), smoothstep(-0.05, -0.55, d.y));
      c += vec3(1.0, 0.55, 0.3) * exp(-abs(d.y + 0.08) * 16.0) * max(dot(d, uSun), 0.0);
      c += vec3(1.0, 0.93, 0.82) * pow(max(dot(d, uSun), 0.0), 220.0) * 60.0; gl_FragColor = vec4(c, 1.0); }`,
  })));
  const pmrem = new THREE.PMREMGenerator(kit.renderer);
  scene.environment = pmrem.fromScene(envScene, 0, 0.1, 40).texture;
  pmrem.dispose();

  const grid = (bg, lineCol, cols, rows) => {
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 512;
    const x = cv.getContext("2d");
    x.fillStyle = bg; x.fillRect(0, 0, 128, 512);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      x.fillStyle = `rgba(${60 + Math.random() * 50}, ${90 + Math.random() * 50}, 190, ${Math.random() * 0.22})`;
      x.fillRect((i * 128) / cols, (j * 512) / rows, 128 / cols, 512 / rows);
    }
    x.strokeStyle = lineCol; x.lineWidth = 2;
    for (let i = 0; i <= cols; i++) { x.beginPath(); x.moveTo((i * 128) / cols, 0); x.lineTo((i * 128) / cols, 512); x.stroke(); }
    for (let j = 0; j <= rows; j++) { x.beginPath(); x.moveTo(0, (j * 512) / rows); x.lineTo(128, (j * 512) / rows); x.stroke(); }
    return tune(new THREE.CanvasTexture(cv));
  };
  const white = new THREE.MeshStandardMaterial({ color: 0xe9ebee, metalness: 0.25, roughness: 0.42 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bfc8, metalness: 0.95, roughness: 0.3 });
  const foil = new THREE.MeshStandardMaterial({ color: 0xc99a45, metalness: 0.9, roughness: 0.42 });
  const cells = new THREE.MeshStandardMaterial({ map: grid("#1a2850", "rgba(214, 170, 96, 0.75)", 4, 20), metalness: 0.55, roughness: 0.3, side: THREE.DoubleSide, emissive: 0x2a1604, emissiveIntensity: 0.5 });
  const radiator = new THREE.MeshStandardMaterial({ map: grid("#f0f1f3", "rgba(150, 156, 166, 0.8)", 2, 9), metalness: 0.1, roughness: 0.55, side: THREE.DoubleSide });
  const iss = new THREE.Group();
  const put = (geo, mat, x, y, z, rot) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); iss.add(m); return m; };
  const HALF = Math.PI / 2;

  // Truss: four longerons with diagonal bracing.
  const longeron = new THREE.BoxGeometry(6.2, 0.018, 0.018);
  for (const y of [-0.07, 0.07]) for (const z of [-0.07, 0.07]) put(longeron, metal, 0, y, z);
  const brace = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.01, 0.01), metal, 120);
  const o = new THREE.Object3D();
  for (let i = 0; i < 120; i++) {
    const bay = Math.floor(i / 4), side = i % 4;
    o.position.set(-3.0 + bay * 0.206, side === 0 ? 0.07 : side === 1 ? -0.07 : 0, side === 2 ? 0.07 : side === 3 ? -0.07 : 0);
    o.rotation.set(side < 2 ? HALF : 0, 0, bay % 2 ? 0.78 : -0.78);
    o.updateMatrix();
    brace.setMatrixAt(i, o.matrix);
  }
  iss.add(brace);
  // Pressurised modules.
  const module = (r, len, x, y, z, rot, mat = white) => {
    put(new THREE.CylinderGeometry(r, r, len, 28), mat, x, y, z, rot);
    for (const s of [-1, 1]) {
      const cap = new THREE.CylinderGeometry(r * 0.62, r, 0.07, 28);
      if (s < 0) cap.rotateX(Math.PI);
      const e = new THREE.Vector3(0, s * (len / 2 + 0.035), 0).applyEuler(new THREE.Euler(...rot));
      put(cap, metal, x + e.x, y + e.y, z + e.z, rot);
    }
    for (const f of [-0.3, 0.02, 0.33]) {
      const e = new THREE.Vector3(0, f * len, 0).applyEuler(new THREE.Euler(...rot));
      put(new THREE.TorusGeometry(r * 1.005, 0.008, 6, 32), metal, x + e.x, y + e.y, z + e.z, [rot[0] + HALF, rot[1], rot[2]]);
    }
  };
  module(0.17, 0.95, 0, -0.26, 0.1, [HALF, 0, 0]);
  module(0.165, 0.7, 0, -0.26, 0.98, [HALF, 0, 0]);
  module(0.15, 0.85, 0, -0.27, -0.86, [HALF, 0, 0], foil);
  module(0.16, 0.72, 0.56, -0.26, 1.0, [0, 0, HALF]);
  module(0.16, 0.86, -0.62, -0.26, 1.0, [0, 0, HALF]);
  module(0.12, 0.42, 0, -0.56, 0.4, [0, 0, 0]);
  put(new THREE.SphereGeometry(0.1, 20, 12), metal, 0, -0.82, 0.4);
  put(new THREE.CylinderGeometry(0.1, 0.13, 0.3, 20), white, 0, -0.27, -1.5, [HALF, 0, 0]);
  // Eight solar wings in pairs, each a mast between two blankets.
  const blanket = new THREE.PlaneGeometry(0.3, 2.15);
  const wings = [];
  for (const x of [-2.86, -2.12, 2.12, 2.86]) {
    const rotor = new THREE.Group();
    rotor.position.x = x;
    for (const s of [-1, 1]) {
      for (const dx of [-0.17, 0.17]) { const m = new THREE.Mesh(blanket, cells); m.position.set(dx, s * 1.28, 0); rotor.add(m); }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 2.3, 6), metal); mast.position.set(0, s * 1.22, 0); rotor.add(mast);
      for (const end of [0.2, 2.37]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 0.03), metal); bar.position.set(0, s * end, 0); rotor.add(bar); }
    }
    iss.add(rotor);
    wings.push(rotor);
  }
  for (const x of [-0.95, 0.95]) for (let i = 0; i < 3; i++) put(new THREE.PlaneGeometry(0.2, 0.92), radiator, x + (i - 1) * 0.215, -0.1, -0.62, [HALF - 0.12, 0, 0]);
  for (const [x, y, z] of [[-3.1, 0.12, 0], [3.1, 0.12, 0]]) put(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: x < 0 ? 0xff3322 : 0x33ff66 }), x, y, z);
  const beacons = iss.children.slice(-2);
  scene.add(iss);

  const sunLight = new THREE.DirectionalLight(0xfff2de, 3.4);
  scene.add(sunLight, sunLight.target);
  const earthshine = new THREE.HemisphereLight(0x0a1020, 0x4a74b8, 0.7);
  scene.add(earthshine);

  /* ---- Meteors, when it would be raining --------------------------------- */
  const M = 7, trail = new THREE.InstancedBufferGeometry();
  trail.setAttribute("position", new THREE.Float32BufferAttribute([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0], 3));
  trail.setIndex([0, 1, 2, 0, 2, 3]);
  trail.setAttribute("aId", new THREE.InstancedBufferAttribute(Float32Array.from({ length: M }, (_, i) => i), 1));
  trail.instanceCount = M;
  const meteors = new THREE.Mesh(trail, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute float aId; uniform float uTime; varying vec2 vP; varying float vA;
      void main() {
        float per = 2.6 + aId * 0.83, cyc = uTime / per + aId * 0.37, n = floor(cyc), f = fract(cyc);
        vec2 r = vec2(hash12(vec2(n, aId)), hash12(vec2(aId + 7.0, n)));
        vec3 a = vec3(mix(-60.0, 70.0, r.x), mix(16.0, 46.0, r.y), -100.0);
        vec3 dir = normalize(vec3(-0.8, -0.42 - r.x * 0.2, 0.0));
        float k = f / 0.30, len = 15.0 * smoothstep(0.0, 0.4, k);
        vP = position.xy; vA = step(k, 1.0) * sin(clamp(k, 0.0, 1.0) * 3.14159);
        vec3 p = a + dir * (k * 46.0 - (1.0 - position.x) * len) + vec3(-dir.y, dir.x, 0.0) * position.y * 0.34;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `uniform float uRain; varying vec2 vP; varying float vA;
      void main() { float w = 1.0 - abs(vP.y) * 2.0; gl_FragColor = vec4(mix(vec3(0.3, 0.6, 1.0), vec3(1.0, 0.95, 0.85), pow(vP.x, 6.0)) * pow(vP.x, 2.6) * w * vA * uRain * 3.0, 1.0); }`,
  }));
  meteors.frustumCulled = false;
  scene.add(meteors);

  const look = { bloom: 0.42, threshold: 0.9, exposure: 1.0, contrast: 1.04, saturation: 1.06, vignette: 0.22, grain: 0.008 };

  // Turn the globe so East Asia sits under the camera with north pointing away.
  const place = (lat, lon) => {
    const th = THREE.MathUtils.degToRad(90 - lat), ph = THREE.MathUtils.degToRad(lon + 180);
    const n = new THREE.Vector3(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
    const east = new THREE.Vector3(0, 1, 0).cross(n).normalize(), north = n.clone().cross(east);
    const local = new THREE.Matrix4().makeBasis(east, north, n);
    const up = new THREE.Vector3(0, 0.97, 0.243), away = new THREE.Vector3(0, 0.243, -0.97);
    return new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), away, up).multiply(local.transpose());
  };
  spin.quaternion.setFromRotationMatrix(place(40, 116));

  // The sun comes up on the right and goes down on the left, in the strips of sky that the cards
  // leave free, and stands high to the east in between. Heights are measured from the limb.
  const high = new THREE.Vector3(0.86, 0.30, -0.42).normalize(), low = new THREE.Vector3(), set = new THREE.Vector3(), eve = new THREE.Vector3();
  let limbYaw = 0.5, limbEl = -0.1, opened = 0, seen = -9;
  const toward = (out, yaw, el) => out.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el));
  const DAY = 118, { smoothstep: ease, lerp } = THREE.MathUtils;
  function resize() {
    const vw = window.innerWidth, margin = vw > 1204 ? (vw - 1204) / 2 : vw * 0.3;
    const nx = 1 - margin / vw, half = Math.tan(THREE.MathUtils.degToRad(23));
    const yaw = Math.atan(nx * half * env.aspect);
    // Elevation of the limb seen in that direction, plus a touch.
    const toC = center.clone().sub(new THREE.Vector3(0, 2.2, 16)), D = toC.length(), limb = Math.asin(R / D);
    low.set(Math.sin(yaw), 0, -Math.cos(yaw));
    toC.normalize();
    let lo = -0.9, hi = 0.2;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2, d = new THREE.Vector3(low.x * Math.cos(m), Math.sin(m), low.z * Math.cos(m));
      if (d.angleTo(toC) > limb) hi = m; else lo = m;
    }
    limbYaw = yaw;
    limbEl = hi;
  }
  resize();

  return {
    scene, look, fov: 46, maxHFov: 110, resize,
    update(e, cam) {
      const t = e.t;
      earth.rotation.y = deck.rotation.y = t * 0.0035;
      // It opens a few seconds before sunrise.
      if (t - seen > 1) opened = t;
      seen = t;
      const s = (t - opened + 5) % DAY, up = s < 15 ? lerp(-0.30, 0.006, 1 - (1 - s / 15) ** 2) : 0.006 + 0.0022 * (s - 15) ** 1.35;
      const down = s < 103 ? 0.004 + 0.0030 * (103 - s) ** 1.3 : lerp(0.004, -0.30, ((s - 103) / 15) ** 2);
      toward(low, limbYaw, limbEl + Math.min(up, 0.3));
      toward(set, -limbYaw, limbEl + Math.min(down, 0.3));
      sunDir.copy(low).lerp(high, ease(s, 18, 50)).lerp(set, ease(s, 66, 96)).normalize();
      // At night it only ever glows behind the edge, and now and then looks over it.
      if (e.night > 0.001) sunDir.lerp(toward(eve, limbYaw, limbEl - 0.045 + 0.056 * Math.sin(t * 0.06)), ease(e.night, 0, 1)).normalize();
      const height = Math.asin(sunDir.y) - limbEl, burst = Math.exp(-(((height - 0.006) / 0.022) ** 2));
      dark.value = 1 - ease(height, -0.05, 0.10);
      look.exposure = 1 + 0.22 * dark.value;
      sunLight.position.copy(sunDir).multiplyScalar(50);
      earthU.uCloudShift.value = 0.30 - t * 0.00035;
      meteors.visible = e.rain > 0.02;

      const portrait = e.aspect < 0.9;
      cam.position.set(e.mx * 1.7, 2.2 - e.my * 0.9, 16);
      cam.lookAt(e.mx * 0.6, -1.5 - e.my * 0.4, -18);
      cam.rotateZ(0.035 * Math.sin(t * 0.04));

      sun.position.copy(cam.position).addScaledVector(sunDir, 300);
      sun.quaternion.copy(cam.quaternion);
      sun.scale.setScalar(190 * (1 + 0.5 * burst));
      glare.position.copy(sun.position);
      glare.quaternion.copy(cam.quaternion);
      glare.scale.setScalar(300 * (0.7 + 0.8 * burst));
      glare.material.uniforms.uSeen.value = ease(height, -0.008, 0.010) * (0.16 + 0.84 * burst);
      glare.visible = glare.material.uniforms.uSeen.value > 0.002;
      dome.position.copy(cam.position);
      stars.position.copy(cam.position);

      // One slow pass across the sky, then around again.
      const u = ((t + 38) / 150) % 1, w = portrait ? 6 : Math.min(17, 9.5 * e.aspect);
      iss.position.set(THREE.MathUtils.lerp(-w, w, u), 4.7 + Math.sin(u * Math.PI) * 1.5, -9);
      iss.rotation.set(0.62, -0.5 + u * 0.5, 0.16 - u * 0.3);
      iss.scale.setScalar(portrait ? 0.8 : 1.05);
      for (const r of wings) r.rotation.x = 0.55 + t * 0.01;
      const on = t % 1.6 < 0.12 ? 6 : 0.25;
      beacons[0].material.color.setRGB(on, on * 0.16, on * 0.1);
      beacons[1].material.color.setRGB(on * 0.12, on, on * 0.3);
    },
  };
}
