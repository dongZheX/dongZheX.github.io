/**
 * Kyoto: the garden of Ninomaru at low sun. An 8K photograph (Poly Haven, CC0) with light
 * shafts traced through the real gaps in the canopy, foliage that moves with the wind,
 * falling maple leaves, and fireflies after dark.
 */
export default async function buildKyoto(kit) {
  const { THREE, env, texture, shader, panoPatch, motes, precipitation } = kit;
  const photo = await texture("assets/env/kyoto_hd.webp");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10160f);

  const view = new THREE.Mesh(
    panoPatch({ u0: 3407 / 8192, u1: 6095 / 8192, v0: 1 - 2683 / 4096, v1: 1 - 1147 / 4096, centerU: 0.58, radius: 70, groundH: 6 }),
    shader({
      side: THREE.DoubleSide,
      uniforms: { tMap: { value: photo }, uTaps: { value: env.mobile ? 9 : 13 } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap;
        uniform float uTime, uRain, uSnow, uBreeze, uFlash, uNight, uWind, uTaps;
        varying vec2 vUv;
        const vec2 SUN = vec2(0.562, 0.694), MOON = vec2(0.462, 0.735);
        // Feet of the posts along the path (xy) and their apparent size (z).
        const vec3 LAMPS[7] = vec3[7](
          vec3(0.1560, 0.2800, 1.00), vec3(0.2235, 0.2702, 1.00), vec3(0.2815, 0.2897, 0.80), vec3(0.3215, 0.3040, 0.66),
          vec3(0.3512, 0.3177, 0.54), vec3(0.3768, 0.3268, 0.46), vec3(0.3840, 0.2311, 1.05));
        float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

        void main() {
          vec2 p = vUv;
          // Only leaves move: find them from a blurred copy so trunks and rocks stay put.
          vec3 soft = textureLod(tMap, p, 4.0).rgb;
          float leaf = smoothstep(0.03, 0.20, soft.g - soft.b) * smoothstep(0.36, 0.50, p.y);
          float wind = 0.45 + uBreeze * 1.9 + uRain * 0.7;
          vec2 big = vec2(sin(uTime * 0.9 + p.x * 22.0 + p.y * 9.0), cos(uTime * 0.7 + p.x * 17.0)) * vec2(0.0011, 0.0005);
          vec2 fine = vec2(vnoise(p * vec2(150.0, 96.0) + vec2(uTime * 1.5, uTime * 0.6)), vnoise(p * vec2(150.0, 96.0) + vec2(7.0, -uTime * 1.2))) - 0.5;
          vec3 col = texture2D(tMap, p + (big + fine * 0.0022) * leaf * wind).rgb;

          float hi = max(col.r, max(col.g, col.b));
          float open = smoothstep(0.55, 0.95, luma(soft));
          float gapSky = smoothstep(0.42, 0.86, luma(col)) * smoothstep(0.46, 0.54, p.y);
          vec3 albedo = col;

          // Give the low sun its strength back, and let it warm the leaves around it.
          vec2 q = (p - SUN) * vec2(1.75, 1.0);
          float d2 = dot(q, q);
          float sunny = (1.0 - uRain * 0.92) * (1.0 - uSnow * 0.55) * (1.0 - uNight);
          // The photo clips to white between the branches: grade that sky from gold to pale blue.
          vec3 skyTint = mix(vec3(0.50, 0.60, 0.66), vec3(0.98, 0.70, 0.36), exp(-d2 * 3.6));
          col = mix(col, col * skyTint, smoothstep(0.45, 0.95, luma(col)) * (1.0 - uSnow) * (1.0 - uRain));
          col *= 1.0 + sunny * (exp(-d2 * 16.0) * 0.30 + (exp(-d2 * 1500.0) * 3.0 + exp(-d2 * 160.0) * 0.35) * smoothstep(0.4, 0.8, hi));
          col = mix(col * vec3(0.90, 0.95, 0.96), col * vec3(1.10, 1.02, 0.82), exp(-d2 * 3.0) * sunny);

          // Shafts: march toward the sun and gather only the light the canopy lets through.
          float jitter = hash12(gl_FragCoord.xy + fract(uTime) * 61.0), shaft = 0.0, wsum = 0.0;
          vec2 stepv = (mix(SUN, MOON, uNight) - p) * 0.78 / uTaps;
          for (float i = 0.0; i < 13.0; i++) {
            if (i >= uTaps) break;
            float k = (i + jitter) / uTaps, w = 1.0 - k * 0.55;
            vec3 s = textureLod(tMap, p + stepv * (i + jitter), 3.0).rgb;
            shaft += smoothstep(0.62, 1.0, luma(s)) * w;
            wsum += w;
          }
          shaft = pow(shaft / wsum, 1.5) * exp(-length(q) * 2.3);
          col += vec3(1.0, 0.80, 0.46) * shaft * 0.52 * sunny;
          // Light haze between the trees.
          col += vec3(1.0, 0.86, 0.58) * exp(-abs(p.y - 0.47) * 9.0) * exp(-abs(q.x) * 1.6) * 0.055 * sunny * (0.7 + 0.6 * fbm(p * vec2(6.0, 9.0) - vec2(uWind * 0.05, 0.0)));

          // Rain: flat light, deep wet greens, a sheen on the stones.
          float ground = smoothstep(0.40, 0.30, p.y);
          if (uRain > 0.001) {
          vec3 wet = mix(vec3(luma(col)), col, 1.08) * vec3(0.40, 0.48, 0.50);
          wet += pow(max(luma(col) - 0.10, 0.0), 1.5) * vec3(0.55, 0.64, 0.72) * ground * 0.9;
          wet = mix(wet, vec3(0.30, 0.36, 0.38), 0.16 * smoothstep(0.30, 0.46, p.y) + 0.22 * open);
          col = mix(col, wet + vec3(0.3, 0.36, 0.45) * uFlash * open, uRain);
          }

          // Snow settles on whatever faces up, which in this photo is what the sky lights.
          if (uSnow > 0.001) {
          float cover = smoothstep(0.38, 0.60, fbm(p * vec2(46.0, 30.0)) * 0.6 + luma(col) * 0.85) * (0.35 + 0.60 * ground);
          vec3 winter = mix(vec3(luma(col)), col, 0.42) * vec3(0.82, 0.93, 1.06);
          winter = mix(winter, vec3(0.80, 0.87, 0.95) * (0.42 + 0.6 * luma(soft) + 0.25), cover * 0.72);
          col = mix(col, winter * mix(vec3(1.0), vec3(0.66, 0.72, 0.80), gapSky), uSnow);
          }

          // Night: moonlight through the same gap in the trees.
          float l = luma(col);
          if (uNight > 0.001) {
            vec2 m = (p - MOON) * vec2(1.75, 1.0);
            float md = length(m), moonlit = exp(-md * 3.2);
            vec3 dark = mix(vec3(l), albedo, 0.42) * vec3(0.040, 0.075, 0.150) * (0.55 + 1.1 * moonlit);
            vec3 heaven = mix(vec3(0.010, 0.022, 0.066), vec3(0.070, 0.125, 0.265), exp(-md * 4.6)) + vec3(0.30, 0.42, 0.66) * exp(-md * 26.0);
            float disc = smoothstep(0.0172, 0.0160, md);
            float mare = 0.72 + 0.42 * smoothstep(0.35, 0.7, fbm(m * 95.0 + 4.0));
            heaven = mix(heaven, vec3(1.45, 1.38, 1.18) * mare * (1.0 - 0.35 * pow(md / 0.0172, 4.0)), disc);
            vec3 night = mix(dark, heaven, gapSky);
            night += vec3(0.20, 0.32, 0.60) * shaft * 0.30;

            // Path lamps: the daylight photo is the albedo, so stones and moss pick up the light.
            float pool = 0.0, core = 0.0;
            for (int i = 0; i < 7; i++) {
              vec3 L = LAMPS[i];
              vec2 g = (p - L.xy) * vec2(1.75, 1.0) / L.z;
              float flick = 0.90 + 0.10 * vnoise(vec2(uTime * 2.2 + float(i) * 9.0, float(i)));
              pool += (exp(-dot(g * vec2(11.0, 26.0), g * vec2(11.0, 26.0))) + 0.16 * exp(-dot(g, g) * 90.0)) * flick;
              vec2 h = g - vec2(0.008, 0.014);
              core += (smoothstep(0.0068, 0.0044, length(h * vec2(1.0, 0.72))) * 2.4 + exp(-dot(h, h) * 5200.0) * 0.35) * flick;
            }
            night += albedo * vec3(1.00, 0.52, 0.18) * pool * 0.95 + vec3(1.0, 0.62, 0.26) * core;
            // Someone is still up in the tea house.
            vec2 house = (p - vec2(0.2225, 0.4325)) * vec2(1.75, 1.0);
            night += albedo * vec3(1.0, 0.56, 0.20) * (exp(-dot(house, house) * 1500.0) * 2.2 + exp(-dot(house, house) * 150.0) * 0.30);
            col = mix(col, night, uNight);
          }

          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  scene.add(view);

  /* ---- Maple leaves -------------------------------------------------------- */
  const outline = [[0, -0.55], [0.03, -0.16], [0.30, -0.30], [0.26, -0.13], [0.62, -0.06], [0.45, 0.06], [0.70, 0.30], [0.42, 0.25], [0.40, 0.40], [0.19, 0.24], [0.17, 0.52], [0, 0.82]];
  const shape = new THREE.Shape();
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  [...outline].reverse().slice(1).forEach(([x, y]) => shape.lineTo(-x, y));
  const flat = new THREE.ShapeGeometry(shape);
  const leafGeo = new THREE.InstancedBufferGeometry();
  leafGeo.index = flat.index;
  leafGeo.setAttribute("position", flat.attributes.position);
  const L = env.mobile ? 60 : 150, seed = new Float32Array(L * 4), seed2 = new Float32Array(L * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  for (let i = 0; i < seed2.length; i++) seed2[i] = Math.random();
  leafGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  leafGeo.setAttribute("aSeed2", new THREE.InstancedBufferAttribute(seed2, 3));
  leafGeo.instanceCount = L;
  const leaves = new THREE.Mesh(leafGeo, shader({
    side: THREE.DoubleSide, transparent: true,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; attribute vec3 aSeed2;
      uniform float uTime, uWind, uBreeze, uRain, uSnow;
      varying float vLit; varying vec3 vCol; varying vec2 vP; varying float vA;
      mat3 rot(vec3 a, float t) { float c = cos(t), s = sin(t), o = 1.0 - c; a = normalize(a);
        return mat3(o*a.x*a.x+c, o*a.x*a.y-a.z*s, o*a.z*a.x+a.y*s, o*a.x*a.y+a.z*s, o*a.y*a.y+c, o*a.y*a.z-a.x*s, o*a.z*a.x-a.y*s, o*a.y*a.z+a.x*s, o*a.z*a.z+c); }
      void main() {
        vec3 box = vec3(30.0, 19.0, 15.0);
        float t = uTime, fall = 0.55 + aSeed.w * 0.6;
        vec3 p = aSeed.xyz * box;
        p.y -= fall * t;
        p.x += uWind * (1.4 + aSeed.w) + sin(t * (0.7 + aSeed.x * 0.5) + aSeed.y * 30.0) * 1.1;
        p.z += cos(t * (0.6 + aSeed.y * 0.4) + aSeed.x * 30.0) * 0.8;
        vec3 w = mod(p, box) / box;
        vA = smoothstep(0.0, 0.08, w.y) * smoothstep(1.0, 0.92, w.y) * smoothstep(0.0, 0.06, w.x) * smoothstep(1.0, 0.94, w.x);
        float amount = 0.20 + uBreeze * 0.8 - uSnow * 0.1;
        vA *= step(aSeed2.z, amount);
        vec3 c = (w - 0.5) * box + vec3(0.0, 1.0, -13.0);
        vec3 v = position * (0.15 + 0.13 * aSeed2.x);
        v.z += dot(position.xy, position.xy) * 0.045;
        mat3 m = rot(vec3(aSeed.xy - 0.5, 0.4), t * (0.9 + aSeed.z * 1.4) + aSeed.w * 6.28) * rot(vec3(1.0, aSeed.y - 0.5, 0.0), t * (0.7 + aSeed.x) + aSeed.z * 6.28);
        v = m * v;
        vec3 n = m * vec3(0.0, 0.0, 1.0);
        vLit = abs(dot(n, normalize(vec3(0.22, 0.42, -1.0))));
        vCol = mix(vec3(0.95, 0.28, 0.06), vec3(1.0, 0.66, 0.12), aSeed2.x);
        vCol = mix(vCol, vec3(0.52, 0.72, 0.14), step(0.62, aSeed2.y));
        vP = position.xy;
        gl_Position = projectionMatrix * viewMatrix * vec4(c + v, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight, uRain, uSnow; varying float vLit; varying vec3 vCol; varying vec2 vP; varying float vA;
      void main() {
        if (vA < 0.01) discard;
        // Backlit leaf: light comes through, the veins stay darker.
        float an = atan(vP.x, vP.y + 0.16), vein = min(abs(an), min(abs(abs(an) - 0.95), abs(abs(an) - 1.75)));
        float r = length(vP + vec2(0.0, 0.16));
        vec3 c = vCol * (0.14 + 0.95 * vLit) * mix(0.66, 1.0, smoothstep(0.0, 0.028, vein * r));
        c *= mix(1.0, 0.45, uRain) * mix(1.0, 0.75, uSnow);
        c = mix(c, c * vec3(0.14, 0.20, 0.42), uNight);
        gl_FragColor = vec4(c, vA);
      }`,
  }));
  leaves.frustumCulled = false;
  scene.add(leaves);

  const pollen = motes({ count: 150, color: 0xffe3a4, size: 0.13, opacity: 0.62, box: [32, 20, 18], center: [1, 2, -14], drift: [0.10, 0.04, 0], wander: 0.9 });
  const fireflies = motes({ count: 46, color: 0xd4ff6a, size: 0.34, opacity: 1.5, box: [30, 9, 16], center: [0, -1.6, -14], drift: [0.05, 0.02, 0], wander: 1.6, twinkle: 0.98 });
  const wet = precipitation({ tint: 0xdfe9ec });
  scene.add(pollen, fireflies, wet);

  const look = { bloom: 0.20, threshold: 0.95, exposure: 0.90, contrast: 1.10, saturation: 1.08, vignette: 0.34, grain: 0.009 };
  return {
    scene, look, fov: 48, maxHFov: 90,
    update(e, cam) {
      wet.userData.update();
      pollen.material.uniforms.uOpacity.value = 0.62 * (1 - e.night) * (1 - e.rain) * (1 - e.snow);
      fireflies.visible = e.night > 0.05;
      fireflies.material.uniforms.uOpacity.value = 1.5 * e.night * (1 - e.rain * 0.8) * (1 - e.snow);
      cam.position.set(e.mx * 1.5, -e.my * 0.7, 0);
      cam.lookAt(e.mx * 14 + Math.sin(e.t * 0.06) * 2, 10.5 - e.my * 6.5, -100);
    },
  };
}
