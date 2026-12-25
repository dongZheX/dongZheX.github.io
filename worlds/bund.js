/**
 * The Bund at night. An 8K photograph (Poly Haven, CC0) projected onto ground and distance,
 * with a running light show, searchlights, and a wet deck that mirrors the skyline.
 */
export default async function buildBund(kit) {
  const { THREE, texture, shader, panoPatch, motes, precipitation } = kit;
  const photo = await texture("assets/env/bund_hd.webp");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060f);

  const view = new THREE.Mesh(
    panoPatch({ u0: 3694 / 8192, u1: 6382 / 8192, v0: 1 - 2683 / 4096, v1: 1 - 1147 / 4096, centerU: 0.615, radius: 110, groundH: 7 }),
    shader({
      side: THREE.DoubleSide,
      uniforms: { tMap: { value: photo } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap;
        uniform float uTime, uRain, uSnow, uBreeze, uFlash, uNight;
        varying vec2 vUv;
        const float HORIZON = 0.4135, LINE = 0.405;

        vec3 hue(vec3 c, float a) {
          const vec3 k = vec3(0.57735);
          return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a));
        }
        float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        // The source is a flattened HDR; put the light back into the lights.
        vec3 relight(vec3 c) {
          float hi = max(c.r, max(c.g, c.b));
          return c * mix(0.20, 1.30, smoothstep(0.10, 0.80, hi));
        }
        vec2 rings(vec2 p, float t) {
          vec2 sum = vec2(0.0);
          for (int i = 0; i < 2; i++) {
            vec2 g = p * (1.0 + float(i) * 0.7) + float(i) * 7.3, id = floor(g), f = fract(g) - 0.5;
            float h = hash12(id + float(i) * 31.0), k = fract(t * (0.8 + h * 0.5) + h);
            vec2 o = f - (vec2(hash12(id + 3.1), hash12(id + 8.7)) - 0.5) * 0.4;
            float r = length(o);
            sum += normalize(o + 1e-4) * sin((r - k * 0.45) * 60.0) * smoothstep(0.07, 0.0, abs(r - k * 0.45)) * (1.0 - k);
          }
          return sum;
        }

        void main() {
          vec2 p = vUv;
          vec3 src = texture2D(tMap, p).rgb;
          // Haze and halos carry sensor noise. Keep the texel only where there is real detail.
          vec3 soft = textureLod(tMap, p, 2.6).rgb, haze = textureLod(tMap, p, 4.2).rgb;
          float detail = smoothstep(0.012, 0.075, abs(luma(src) - luma(soft)));
          src = mix(src, soft, (1.0 - detail) * smoothstep(0.45, 0.48, p.y));
          float hi = max(src.r, max(src.g, src.b)), lo = min(src.r, min(src.g, src.b)), sat = hi - lo;
          float sky = smoothstep(0.44, 0.47, p.y);
          float bright = smoothstep(0.30, 0.75, hi);

          // Facade lights: colours cycle gently, windows switch, and bands climb the two towers.
          float led = bright * smoothstep(0.18, 0.5, sat) * sky;
          vec3 c = mix(src, max(hue(src, sin(uTime * 0.22 + p.x * 26.0) * 0.55), 0.0), led);
          float id = hash12(floor(p * vec2(896.0, 512.0)));
          c *= 1.0 + bright * sky * detail * 0.45 * sin(uTime * (0.5 + id * 2.2) + id * 50.0) * step(0.5, id);
          float pearl = smoothstep(0.022, 0.010, abs(p.x - 0.4165)) * smoothstep(0.45, 0.47, p.y);
          float tower = smoothstep(0.022, 0.012, abs(p.x - 0.6415)) * smoothstep(0.45, 0.47, p.y);
          float climb = pearl * exp(-pow((fract(uTime * 0.11) * 1.5 - 0.2 - (p.y - 0.46) / 0.36) * 7.0, 2.0))
                      + tower * exp(-pow((fract(uTime * 0.085 + 0.4) * 1.5 - 0.2 - (p.y - 0.46) / 0.28) * 7.0, 2.0));
          c += c * climb * bright * 1.5;

          vec3 col = relight(c);
          // Open sky: deep, a little violet near the city.
          col *= mix(0.78, 1.0, max(detail, 1.0 - sky));
          float empty = sky * (1.0 - smoothstep(0.02, 0.10, abs(luma(src) - luma(haze)))) * smoothstep(0.34, 0.16, max(haze.r, max(haze.g, haze.b)));
          col = mix(col, haze * mix(vec3(0.30, 0.40, 0.72), vec3(0.42, 0.42, 0.80), smoothstep(0.85, 0.46, p.y)), empty);

          // Deck: long broken reflections of the skyline, sharper when it is wet.
          float ground = smoothstep(0.350, 0.290, p.y);
          if (ground > 0.0) {
            float pitch = (HORIZON - p.y) * 0.375 * 3.14159;
            float dist = 1.0 / tan(max(pitch, 0.02));
            vec2 w = vec2((p.x - 0.5) * 2.06 * dist, dist) * 3.0;
            vec2 n = (vec2(vnoise(w * vec2(3.0, 14.0)), vnoise(w * vec2(3.0, 14.0) + 9.0)) - 0.5) * 0.010;
            n += rings(w * 1.6, uTime) * 0.010 * uRain * smoothstep(8.0, 2.0, dist);
            float rough = mix(3.6, 1.6, uRain);
            vec3 refl = vec3(0.0);
            for (int i = 0; i < 5; i++) {
              float k = float(i) / 4.0 - 0.5;
              vec2 m = vec2(p.x, LINE + (LINE - p.y) * 1.02 + 0.03) + n + vec2(0.0, k * 0.09 * (1.2 - uRain * 0.6));
              refl += relight(texture2D(tMap, m, rough).rgb);
            }
            refl /= 5.0;
            float plank = 0.55 + 0.45 * vnoise(w * vec2(0.8, 9.0));
            float fres = mix(0.16, 0.85, smoothstep(0.0, 0.34, p.y));
            col = mix(col, col * (0.62 - 0.12 * uRain), ground * 0.8);
            col += refl * fres * mix(plank * 0.42, 0.92, uRain) * ground;
          }

          // Searchlights standing on the far bank.
          if (p.y > 0.455) {
          vec3 bc = vec3(0.0);
          for (int i = 0; i < 5; i++) {
            float f = float(i);
            vec2 o = p - vec2(0.30 + f * 0.105, 0.455);
            o.x *= 1.75;
            float an = sin(uTime * (0.10 + f * 0.017) + f * 2.1) * 0.62;
            vec2 dir = vec2(sin(an), cos(an));
            float al = dot(o, dir), pe = abs(dot(o, vec2(dir.y, -dir.x)));
            float b = smoothstep(0.004 + al * 0.030, 0.0, pe) * exp(-al * 4.4) * step(0.0, al);
            bc += b * mix(vec3(0.35, 0.70, 1.0), vec3(0.95, 0.40, 0.95), fract(f * 0.4));
          }
          col += bc * 0.13 * smoothstep(0.455, 0.50, p.y) * (1.0 - bright * 0.9) * (0.6 + 0.8 * fbm(p * vec2(9.0, 7.0) - vec2(uTime * 0.03, 0.0)));
          }

          // City glow in the river haze.
          col += mix(vec3(0.22, 0.12, 0.40), vec3(0.10, 0.20, 0.44), smoothstep(0.3, 0.8, p.x)) * exp(-abs(p.y - 0.452) * 20.0) * (0.10 + 0.12 * uRain);

          col *= 1.0 - 0.22 * uNight * (1.0 - bright);
          if (uRain > 0.001) col = mix(col, col * vec3(0.80, 0.90, 1.08) + vec3(0.30, 0.38, 0.62) * uFlash * smoothstep(0.42, 0.8, p.y) * (0.3 + fbm(p * 6.0)), uRain);
          col = mix(col, col * vec3(0.90, 0.98, 1.12) + vec3(0.030, 0.040, 0.062) * (1.0 + 0.8 * ground), uSnow);
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  scene.add(view);

  const dust = motes({ count: 80, color: 0x9fc6ff, size: 0.16, opacity: 0.34, box: [40, 24, 18], center: [0, 2, -16], drift: [0.18, 0.06, 0] });
  const bokeh = motes({ count: 20, color: 0x66b8ff, size: 1.3, opacity: 0.10, box: [32, 12, 8], center: [0, -2.5, -14], drift: [0.12, 0.02, 0], ring: 1, twinkle: 0.4 });
  const wet = precipitation({ tint: 0xbfd4ff });
  scene.add(dust, bokeh, wet);

  const look = { bloom: 0.26, threshold: 0.85, exposure: 1.0, contrast: 1.12, saturation: 1.10, vignette: 0.40, grain: 0.012 };
  return {
    scene, look, fov: 46, maxHFov: 90,
    update(e, cam) {
      wet.userData.update();
      cam.position.set(e.mx * 1.5, -e.my * 0.7 + Math.sin(e.t * 0.3) * 0.05, 0);
      cam.lookAt(e.mx * 15 + Math.sin(e.t * 0.08) * 2.4, 8.5 - e.my * 7, -100);
    },
  };
}
