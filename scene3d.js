/**
 * 3D backdrop engine.
 *
 * Every world renders into a linear HDR target and then goes through one shared
 * finishing pass (bloom, exposure, grading, vignette, dithering, sRGB). Worlds live
 * in ./worlds/*.js and are imported on first visit, so the first paint only pays
 * for the scene that is on screen.
 */

import * as THREE from "three";

const VERSION = new URL(import.meta.url).search;
const WORLD_FILES = Object.fromEntries(["gargantua", "kunpeng", "galaxy", "star", "jupiter", "tornado", "mecha", "orbit", "gta6", "board"].map((name) => [name, name]));

/* --------------------------------------------------------------------------
   Shared GLSL
   -------------------------------------------------------------------------- */
const GLSL_NOISE = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x),
               mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
  }
  float vnoise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x),
          mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x),
          mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; }
    return s / 0.9375;
  }
  float fbm3(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * vnoise3(p); p = p * 2.03 + 11.7; a *= 0.5; }
    return s / 0.9375;
  }
`;

const FSQ_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/* --------------------------------------------------------------------------
   HDR post pipeline
   -------------------------------------------------------------------------- */
class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(geo);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);

    const mat = (fragmentShader, uniforms, extra = {}) =>
      new THREE.ShaderMaterial({
        vertexShader: FSQ_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra,
      });

    // 13-tap downsample. The first level also applies the soft bloom threshold.
    this.down = mat(/* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; uniform float uThreshold;
      varying vec2 vUv;
      vec3 s(vec2 o) { return min(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(24.0)); }
      void main() {
        vec3 c = s(vec2(0)) * 0.125;
        c += (s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * 0.125;
        c += (s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, -2)) + s(vec2(0, 2))) * 0.0625;
        c += (s(vec2(-2, -2)) + s(vec2(2, -2)) + s(vec2(-2, 2)) + s(vec2(2, 2))) * 0.03125;
        if (uFirst > 0.5) {
          float l = max(c.r, max(c.g, c.b));
          float k = clamp(l - uThreshold + 0.25, 0.0, 0.5);
          c *= max(k * k * 2.0, l - uThreshold) / max(l, 1e-4);
        }
        gl_FragColor = vec4(c, 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uThreshold: { value: 0.8 } });

    this.up = mat(/* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel;
      varying vec2 vUv;
      vec3 s(vec2 o) { return texture2D(tSrc, vUv + o * uTexel).rgb; }
      void main() {
        vec3 c = s(vec2(0)) * 4.0;
        c += (s(vec2(-1, 0)) + s(vec2(1, 0)) + s(vec2(0, -1)) + s(vec2(0, 1))) * 2.0;
        c += s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1));
        gl_FragColor = vec4(c / 16.0, 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });

    // The last touches happen at the size of the screen: the dissolve between worlds, and grain.
    const FINISH = /* glsl */ `
      uniform sampler2D tSnap; uniform float uGrain, uFade, uTime, uAspect;
      varying vec2 vUv;
      ${GLSL_NOISE}
      float rim() { return length((vUv - 0.5) * vec2(min(uAspect, 1.7) / 1.3, 1.0)); }
      vec2 arriving() { return (vUv - 0.5) * (1.0 - 0.035 * (1.0 - uFade) * (1.0 - uFade)) + 0.5; }
      vec4 finish(vec3 c) {
        if (uFade < 1.0) {
          vec3 old = texture2D(tSnap, (vUv - 0.5) * (1.0 - 0.05 * uFade) + 0.5).rgb;
          float k = smoothstep(0.0, 1.0, uFade * 1.7 - 0.7 * rim() - 0.12 * fbm(vUv * vec2(uAspect, 1.0) * 5.0));
          c = mix(old, c, k);
        }
        float n = hash12(gl_FragCoord.xy + fract(uTime) * 317.0) + hash12(gl_FragCoord.yx + fract(uTime * 1.37) * 211.0) - 1.0;
        return vec4(c + n * (0.0035 + uGrain * (1.0 - 0.6 * dot(c, vec3(0.333)))), 1.0);
      }`;

    const develop = /* glsl */ `
      precision highp float;
      uniform sampler2D tScene, tBloom;
      uniform float uBloom, uExposure, uContrast, uSat, uVignette;
      uniform vec3 uTint; uniform vec2 uTexel;
      ${FINISH}
      float edgeLuma(vec3 c) { float l = dot(c, vec3(0.299, 0.587, 0.114)); return sqrt(l / (1.0 + l)); }
      // Edge smoothing in one pass (after FXAA). Multisampling an HDR buffer at Retina size costs
      // more than everything else in the frame put together.
      vec3 smoothScene(vec2 uv) {
        vec3 m = texture2D(tScene, uv).rgb;
        float lm = edgeLuma(m);
        float nw = edgeLuma(texture2D(tScene, uv + vec2(-0.5, 0.5) * uTexel).rgb), ne = edgeLuma(texture2D(tScene, uv + vec2(0.5, 0.5) * uTexel).rgb);
        float sw = edgeLuma(texture2D(tScene, uv + vec2(-0.5, -0.5) * uTexel).rgb), se = edgeLuma(texture2D(tScene, uv + vec2(0.5, -0.5) * uTexel).rgb);
        float lo = min(lm, min(min(nw, ne), min(sw, se))), hi = max(lm, max(max(nw, ne), max(sw, se)));
        if (hi - lo < max(0.045, hi * 0.11)) return m;
        vec2 dir = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
        float reduce = max((nw + ne + sw + se) * 0.03125, 0.0078);
        dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), -8.0, 8.0) * uTexel;
        vec3 a = 0.5 * (texture2D(tScene, uv - dir / 6.0).rgb + texture2D(tScene, uv + dir / 6.0).rgb);
        vec3 b = a * 0.5 + 0.25 * (texture2D(tScene, uv - dir * 0.5).rgb + texture2D(tScene, uv + dir * 0.5).rgb);
        float lb = edgeLuma(b);
        return lb < lo || lb > hi ? a : b;
      }
      // Rolls highlights off while leaving everything below the shoulder untouched,
      // so photographic textures keep their original colour.
      vec3 shoulder(vec3 c) {
        const float S = 0.72;
        float p = max(c.r, max(c.g, c.b));
        if (p < S) return c;
        float d = 1.0 - S;
        float np = 1.0 - d * d / (p + d - S);
        c *= np / p;
        return mix(c, vec3(np), 1.0 - 1.0 / (0.14 * (p - np) + 1.0));
      }
      vec3 toSRGB(vec3 c) {
        c = clamp(c, 0.0, 1.0);
        return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      }
      void main() {
        #ifdef ENLARGED
          vec2 uv = vUv;
        #else
          vec2 uv = arriving();
        #endif
        vec3 c = smoothScene(uv) + texture2D(tBloom, uv).rgb * uBloom;
        c *= uExposure * uTint;
        float l = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5);
        c = mix(vec3(l), c, uSat);
        c = max(c, 0.0) * pow(l / 0.18, uContrast - 1.0);
        c *= 1.0 - uVignette * smoothstep(0.28, 0.98, rim());
        c = toSRGB(shoulder(c));
        #ifdef ENLARGED
          // Dithered, so the eight bits it is stored in cannot band.
          gl_FragColor = vec4(c + (hash12(gl_FragCoord.xy + 0.5) - 0.5) / 255.0, 1.0);
        #else
          gl_FragColor = finish(c);
        #endif
      }`;
    const looks = {
      tScene: { value: null }, tBloom: { value: null }, tSnap: { value: null },
      uBloom: { value: 0 }, uExposure: { value: 1 }, uContrast: { value: 1 }, uSat: { value: 1 },
      uVignette: { value: 0.3 }, uGrain: { value: 0 }, uFade: { value: 1 }, uTime: { value: 0 }, uAspect: { value: 1 },
      uTint: { value: new THREE.Color(1, 1, 1) }, uTexel: { value: new THREE.Vector2() },
    };
    this.final = mat(develop, looks);
    this.develop = mat(develop, looks, { defines: { ENLARGED: 1 } });

    /* A 4K screen has four times the pixels a world is drawn with. Leaving the browser to stretch
       the picture blurs it, so it is enlarged here. Edges take twelve samples weighted along the
       edge (the method of AMD's FidelityFX EASU) and some sharpening, soft texture a sharp cubic
       filter at half the price, and open sky or shadow neither. */
    this.enlarge = mat(/* glsl */ `
      precision highp float;
      uniform sampler2D tFlat; uniform vec2 uFlat; uniform float uEdge;
      ${FINISH}
      float luma(vec3 c) { return dot(c, vec3(0.5, 1.0, 0.5)); }
      // The direction of the edge through one of the four middle samples, and how clear it is.
      void lean(inout vec2 dir, inout float len, float w, float up, float left, float mid, float right, float down) {
        vec2 d = vec2(right - left, down - up);
        vec2 most = max(max(abs(vec2(right, down) - mid), abs(mid - vec2(left, up))), 1e-4);
        vec2 l = clamp(abs(d) / most, 0.0, 1.0);
        dir += d * w; len += dot(l, l) * w;
      }
      vec3 cubic(vec2 o, vec2 f, vec2 d) {
        const float K = 0.85;
        vec2 f2 = f * f, f3 = f2 * f, w0 = K * (2.0 * f2 - f3 - f), w3 = K * (f3 - f2), w2 = (3.0 - 2.0 * K) * f2 - (2.0 - K) * f3 + K * f;
        vec2 w = 1.0 - w0 - w3, m = o + d * w2 / w, a = o - d, b = o + 2.0 * d;
        float mid = w.x * w.y, n = w.x * w0.y, s = w.x * w3.y, l = w0.x * w.y, r = w3.x * w.y;
        return (texture2D(tFlat, m).rgb * mid + texture2D(tFlat, vec2(m.x, a.y)).rgb * n + texture2D(tFlat, vec2(m.x, b.y)).rgb * s
          + texture2D(tFlat, vec2(a.x, m.y)).rgb * l + texture2D(tFlat, vec2(b.x, m.y)).rgb * r) / (mid + n + s + l + r);
      }
      vec3 enlarged(vec2 uv) {
        vec2 p = uv * uFlat - 0.5, o = floor(p), f = p - o, d = 1.0 / uFlat; o = (o + 0.5) * d;
        #define AT(X, Y) texture2D(tFlat, o + d * vec2(X, Y)).rgb
        vec3 c1 = AT(0.0, 0.0), c2 = AT(1.0, 0.0), c3 = AT(0.0, 1.0), c4 = AT(1.0, 1.0);
        vec3 lo = min(min(c1, c2), min(c3, c4)), hi = max(max(c1, c2), max(c3, c4)), room = (hi - lo) * 0.12;
        float jump = max(hi.r - lo.r, max(hi.g - lo.g, hi.b - lo.b));
        if (jump < 0.012) return mix(mix(c1, c2, f.x), mix(c3, c4, f.x), f.y);
        lo = max(lo - room, 0.0); hi = min(hi + room, 1.0);
        if (jump < uEdge) return clamp(cubic(o, f, d), lo, hi);
        vec3 a1 = AT(0.0, -1.0), a2 = AT(1.0, -1.0), b1 = AT(0.0, 2.0), b2 = AT(1.0, 2.0);
        vec3 l1 = AT(-1.0, 0.0), l2 = AT(-1.0, 1.0), r1 = AT(2.0, 0.0), r2 = AT(2.0, 1.0);
        float C1 = luma(c1), C2 = luma(c2), C3 = luma(c3), C4 = luma(c4);
        vec2 dir = vec2(0.0); float len = 0.0;
        lean(dir, len, (1.0 - f.x) * (1.0 - f.y), luma(a1), luma(l1), C1, C2, C3);
        lean(dir, len, f.x * (1.0 - f.y), luma(a2), C1, C2, luma(r1), C4);
        lean(dir, len, (1.0 - f.x) * f.y, C1, luma(l2), C3, C4, luma(b1));
        lean(dir, len, f.x * f.y, C2, C3, C4, luma(r2), luma(b2));
        float d2 = dot(dir, dir);
        dir = d2 < 3e-5 ? vec2(1.0, 0.0) : dir * inversesqrt(d2);
        len *= 0.5; len *= len;
        vec2 size = vec2(1.0 + (1.0 / max(abs(dir.x), abs(dir.y)) - 1.0) * len, 1.0 - 0.5 * len);
        float lobe = 0.5 - 0.29 * len, far = 1.0 / lobe;
        vec3 sum = vec3(0.0), soft = vec3(0.0); float ws = 0.0, wb = 0.0;
        #define TAP(S, X, Y) { vec2 q = vec2(X, Y) - f; float n = dot(q, q); q = vec2(dot(q, dir), dot(q, vec2(-dir.y, dir.x))) * size; \
          float e = min(dot(q, q), far), u = 0.4 * e - 1.0, v = lobe * e - 1.0, w = (1.5625 * u * u - 0.5625) * v * v, g = max(1.0 - 0.2 * n, 0.0); \
          g *= g; sum += S * w; ws += w; soft += S * g; wb += g; }
        TAP(a1, 0.0, -1.0) TAP(a2, 1.0, -1.0) TAP(l1, -1.0, 0.0) TAP(c1, 0.0, 0.0) TAP(c2, 1.0, 0.0) TAP(r1, 2.0, 0.0)
        TAP(l2, -1.0, 1.0) TAP(c3, 0.0, 1.0) TAP(c4, 1.0, 1.0) TAP(r2, 2.0, 1.0) TAP(b1, 0.0, 2.0) TAP(b2, 1.0, 2.0)
        vec3 c = clamp(sum / ws, lo, hi);
        return clamp(c + (c - soft / wb) * 0.7, lo, hi);
      }
      void main() { gl_FragColor = finish(enlarged(arriving())); }`, {
      tFlat: { value: null }, uFlat: { value: new THREE.Vector2() }, uEdge: { value: 0.05 },
      tSnap: looks.tSnap, uGrain: looks.uGrain, uFade: looks.uFade, uTime: looks.uTime, uAspect: looks.uAspect,
    });

    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
    this.mips = [];
  }

  /* Worlds are drawn at w × h. The screen may have more pixels than that. */
  resize(w, h, bloom, screenW, screenH) {
    this.dispose();
    const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.scene = new THREE.WebGLRenderTarget(w, h, { ...opts, depthBuffer: true });
    this.mips = [];
    if (bloom) {
      let mw = w >> 1, mh = h >> 1;
      for (let i = 0; i < 6 && Math.min(mw, mh) > 8; i++, mw >>= 1, mh >>= 1) {
        this.mips.push(new THREE.WebGLRenderTarget(mw, mh, { ...opts, depthBuffer: false }));
      }
    }
    this.flat = screenW > w ? new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }) : null;
    this.w = w;
    this.h = h;
    this.screenW = screenW;
    this.screenH = screenH;
  }

  dispose() {
    this.scene?.dispose();
    this.flat?.dispose();
    this.mips.forEach((m) => m.dispose());
  }

  /* Link the passes before their first use. The last one is drawn both to the screen and into
     the dissolve snapshot, which need separate programs. */
  warmUp(compile) {
    const link = (material, target) => {
      const scene = new THREE.Scene();
      scene.add(new THREE.Mesh(this.quad.geometry, material));
      return compile(scene, this.cam, target);
    };
    const last = this.flat ? this.enlarge : this.final;
    return Promise.all([
      link(this.down, this.mips[0] ?? this.scene), link(this.up, this.mips[0] ?? this.scene),
      this.flat && link(this.develop, this.flat), link(last, this.scene), link(last, null),
    ]);
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.cam);
  }

  /* Freeze the picture that is on screen so the next world can dissolve out of it. */
  capture(look, aspect) {
    if (!this.snap || this.snap.width !== this.screenW || this.snap.height !== this.screenH) {
      this.snap?.dispose();
      this.snap = new THREE.WebGLRenderTarget(this.screenW, this.screenH, { depthBuffer: false });
    }
    const other = this.final.uniforms.tSnap.value === this.snap.texture;
    if (other) this.final.uniforms.tSnap.value = this.black;
    this.compose(look, 1, 0, aspect, this.snap);
    this.final.uniforms.tSnap.value = this.snap.texture;
  }

  releaseSnap() {
    this.final.uniforms.tSnap.value = this.black;
    this.snap?.dispose();
    this.snap = null;
  }

  bloom(threshold) {
    const { mips, down, up } = this;
    if (!mips.length) return;
    let src = this.scene;
    down.uniforms.uThreshold.value = threshold;
    mips.forEach((m, i) => {
      down.uniforms.tSrc.value = src.texture;
      down.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.pass(down, m);
      src = m;
    });
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
    for (let i = mips.length - 1; i > 0; i--) {
      up.uniforms.tSrc.value = mips[i].texture;
      up.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height);
      this.pass(up, mips[i - 1]);
    }
    this.renderer.autoClear = auto;
  }

  compose(look, fade, time, aspect, target = null) {
    const u = this.final.uniforms;
    u.tScene.value = this.scene.texture;
    u.uTexel.value.set(1 / this.w, 1 / this.h);
    u.tBloom.value = this.mips.length ? this.mips[0].texture : this.black;
    u.uBloom.value = this.mips.length ? look.bloom ?? 0.2 : 0;
    u.uExposure.value = look.exposure ?? 1;
    u.uContrast.value = look.contrast ?? 1;
    u.uSat.value = look.saturation ?? 1;
    u.uVignette.value = look.vignette ?? 0.3;
    u.uGrain.value = look.grain ?? 0.012;
    if (look.tint) u.uTint.value.copy(look.tint);
    else u.uTint.value.setRGB(1, 1, 1);
    u.uFade.value = fade;
    u.uTime.value = time % 97;
    u.uAspect.value = aspect;
    if (!u.tSnap.value) u.tSnap.value = this.black;
    if (!this.flat) return this.pass(this.final, target);
    this.pass(this.develop, this.flat);
    this.enlarge.uniforms.tFlat.value = this.flat.texture;
    this.enlarge.uniforms.uFlat.value.set(this.w, this.h);
    this.enlarge.uniforms.uEdge.value = look.edge ?? 0.05;
    this.pass(this.enlarge, target);
  }
}

/* --------------------------------------------------------------------------
   Building blocks shared by the worlds
   -------------------------------------------------------------------------- */
/* Image elements are decoded again on the main thread when WebGL reads them. Bitmaps are not,
   but only some browsers honour the flip option, so check that once. */
const BITMAP_OPTIONS = { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" };
let bitmapFlips = null;

function canFlipBitmaps() {
  bitmapFlips ??= (async () => {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 2;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#f00";
    g.fillRect(0, 0, 1, 1);
    const blob = await new Promise((r) => c.toBlob(r));
    const bitmap = await createImageBitmap(blob, BITMAP_OPTIONS);
    g.clearRect(0, 0, 1, 2);
    g.drawImage(bitmap, 0, 0);
    return g.getImageData(0, 1, 1, 1).data[0] > 128 && g.getImageData(0, 0, 1, 1).data[0] < 128;
  })().catch(() => false);
  return bitmapFlips;
}

async function decodeBitmap(url) {
  if (!(await canFlipBitmaps())) return null;
  try {
    const res = await fetch(url);
    return res.ok ? await createImageBitmap(await res.blob(), BITMAP_OPTIONS) : null;
  } catch {
    return null;
  }
}

async function decodeElement(url) {
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  await img.decode();
  return img;
}

function createKit(renderer, env) {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const seeds = (n, k) => {
    const a = new Float32Array(n * k);
    for (let i = 0; i < a.length; i++) a[i] = Math.random();
    return a;
  };

  function tune(tex, { color = true, wrap = false } = {}) {
    tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    return tex;
  }

  /* Decode off the main thread, then upload one texture per frame to avoid a long stall. */
  let uploads = Promise.resolve();
  async function texture(url, opts) {
    const image = (await decodeBitmap(url)) || (await decodeElement(url));
    const bitmap = !(image instanceof HTMLImageElement);
    const tex = tune(new THREE.Texture(image), opts);
    if (bitmap) tex.flipY = false; // already flipped while decoding
    tex.needsUpdate = true;
    const turn = uploads.then(() => (bitmap && image.width * image.height > 6e6 ? uploadInStrips(tex, opts) : uploadWhole(tex)));
    uploads = turn.catch(() => {});
    return turn;
  }

  async function uploadWhole(tex) {
    await nextFrame();
    renderer.initTexture(tex);
    return tex;
  }

  /* A 4K map takes several frames' worth of time to copy, so spread it over that many. */
  async function uploadInStrips(source, opts) {
    const { width, height } = source.image;
    const tex = tune(new THREE.DataTexture(null, width, height), opts);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    await nextFrame();
    renderer.initTexture(tex);
    const strips = Math.ceil((width * height) / 1.1e6);
    for (let i = 0; i < strips; i++) {
      const y0 = Math.round((height * i) / strips), y1 = Math.round((height * (i + 1)) / strips);
      await nextFrame();
      tex.generateMipmaps = i === strips - 1;
      renderer.copyTextureToTexture(source, tex, new THREE.Box2(new THREE.Vector2(0, y0), new THREE.Vector2(width, y1)), new THREE.Vector2(0, y0));
    }
    source.image.close();
    source.dispose();
    return tex;
  }

  /* Link shaders on the driver's own threads before they are first drawn. */
  function compile(scene, cam, target) {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    const job = renderer.compileAsync(scene, cam);
    renderer.setRenderTarget(prev);
    return job;
  }

  /* Render a shader into a texture once, for detail that would be too costly per frame.
     Large bakes are drawn in tiles, one per frame, so the page keeps responding. */
  async function bake(fragmentShader, w, h, { wrap = true, wrapT = false, uniforms = {}, type = THREE.HalfFloatType, tiles = 1 } = {}) {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type,
    });
    rt.texture.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    rt.texture.wrapT = wrapT ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    rt.texture.anisotropy = maxAniso;
    const m = new THREE.ShaderMaterial({ uniforms, vertexShader: FSQ_VERT, fragmentShader: GLSL_NOISE + fragmentShader, depthTest: false });
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    quad.frustumCulled = false;
    scene.add(quad);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    await compile(scene, cam, rt);
    rt.scissorTest = tiles > 1;
    for (let i = 0; i < tiles; i++) {
      if (i) await nextFrame();
      if (tiles > 1) rt.scissor.set(0, Math.floor((h * i) / tiles), w, Math.ceil(h / tiles));
      rt.texture.generateMipmaps = i === tiles - 1 || i === 0;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      renderer.setRenderTarget(prev);
    }
    rt.scissorTest = false;
    m.dispose();
    quad.geometry.dispose();
    rt.texture.userData.target = rt;
    return rt.texture;
  }

  /* Threads of light or gas running along u, tiling both ways, shared by the space scenes:
     soft swells, medium and fine threads, and the dark lanes between them. */
  let threadMap;
  const threads = () => (threadMap ??= bake(/* glsl */ `varying vec2 vUv;
    float lattice(vec2 p, vec2 per) {
      vec2 i = floor(p), f = fract(p), a = mod(i, per), b = mod(i + 1.0, per);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash12(a), hash12(vec2(b.x, a.y)), f.x), mix(hash12(vec2(a.x, b.y)), hash12(b), f.x), f.y);
    }
    float cloud(vec2 uv, vec2 per, float seed) {
      float a = 0.5, s = 0.0;
      for (int i = 0; i < 5; i++) { s += a * lattice(uv * per + seed, per); per *= 2.0; seed += 9.2; a *= 0.52; }
      return s / 0.96;
    }
    float ridges(vec2 uv, vec2 per, float seed) {
      float a = 0.6, s = 0.0;
      for (int i = 0; i < 4; i++) { float n = 1.0 - abs(2.0 * lattice(uv * per + seed, per) - 1.0); s += a * n * n * n; per *= 2.0; seed += 5.7; a *= 0.58; }
      return s;
    }
    void main() {
      vec2 uv = vUv;
      uv.y += 0.050 * (cloud(uv, vec2(3.0, 4.0), 40.0) - 0.5) + 0.012 * (cloud(uv, vec2(7.0, 16.0), 11.0) - 0.5);
      gl_FragColor = vec4(smoothstep(0.25, 0.75, cloud(uv, vec2(4.0, 9.0), 3.0)), ridges(uv, vec2(3.0, 26.0), 17.0),
                          ridges(uv, vec2(6.0, 72.0), 29.0), smoothstep(0.30, 0.60, cloud(uv, vec2(2.0, 22.0), 71.0)));
    }`, 2048, 1024, { type: THREE.UnsignedByteType, wrapT: true, tiles: 8 }));

  /* A cube of cloud that tiles in every direction, for things with real depth. r: billows,
     g: medium cells, b: fine cells, a: smooth swells. */
  let cloudCube;
  const cumulus = () => (cloudCube ??= (async () => {
    const N = env.mobile ? 64 : 96;
    const rt = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.RepeatWrapping;
    const m = new THREE.ShaderMaterial({
      depthTest: false, uniforms: { uZ: { value: 0 } }, vertexShader: FSQ_VERT,
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uZ;
        vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
        float swell(vec3 p, float n) {
          p *= n; vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float c[8];
          for (int k = 0; k < 8; k++) { vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); c[k] = dot(h3(mod(i + o, n) + n) * 2.0 - 1.0, f - o); }
          return mix(mix(mix(c[0], c[1], u.x), mix(c[2], c[3], u.x), u.y), mix(mix(c[4], c[5], u.x), mix(c[6], c[7], u.x), u.y), u.z);
        }
        float cells(vec3 p, float n) {
          p *= n; vec3 i = floor(p), f = fract(p); float d = 1.0;
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 o = vec3(x, y, z), r = o + h3(mod(i + o, n) + 3.0 * n) - f; d = min(d, dot(r, r)); }
          return 1.0 - sqrt(d);
        }
        void main() {
          vec3 p = vec3(vUv, uZ);
          float s = 0.5 + 0.9 * (swell(p, 4.0) + 0.5 * swell(p, 8.0) + 0.25 * swell(p, 16.0) + 0.125 * swell(p, 32.0));
          float a = cells(p, 4.0) * 0.6 + cells(p, 8.0) * 0.27 + cells(p, 16.0) * 0.13, b = cells(p, 8.0) * 0.6 + cells(p, 16.0) * 0.27 + cells(p, 30.0) * 0.13;
          gl_FragColor = vec4(clamp(mix(s, a, 0.45) * 1.25 - 0.10, 0.0, 1.0), b, cells(p, 16.0) * 0.6 + cells(p, 30.0) * 0.4, clamp(s, 0.0, 1.0));
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad.frustumCulled = false;
    scene.add(quad);
    await compile(scene, cam, rt);
    for (let z = 0; z < N; z++) {
      if (z % 12 === 11) await nextFrame();
      m.uniforms.uZ.value = (z + 0.5) / N;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt, z);
      renderer.render(scene, cam);
      renderer.setRenderTarget(prev);
    }
    m.dispose();
    quad.geometry.dispose();
    return rt.texture;
  })());

  /* Uniforms every animated material shares; the engine refreshes them once per frame. */
  const shared = {
    uTime: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uBreeze: { value: 0 },
    uFlash: { value: 0 }, uNight: { value: 0 }, uWind: { value: 0 }, uPx: { value: 1 },
  };

  function shader({ uniforms = {}, vertexShader, fragmentShader, ...rest }) {
    return new THREE.ShaderMaterial({
      uniforms: { ...shared, ...uniforms },
      vertexShader: GLSL_NOISE + vertexShader,
      fragmentShader: GLSL_NOISE + fragmentShader,
      ...rest,
    });
  }

  /* Soft floating particles, animated entirely on the GPU. */
  function motes({ count, color, size = 0.3, opacity = 0.5, box = [46, 26, 20], center = [0, 0, -16], drift = [0.1, 0.05, 0], wander = 0.6, twinkle = 0.5, ring = 0 }) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(seeds(count, 3), 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds(count, 4), 4));
    const mat = shader({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uOpacity: { value: opacity },
        uBox: { value: new THREE.Vector3(...box) }, uCenter: { value: new THREE.Vector3(...center) },
        uDrift: { value: new THREE.Vector3(...drift) }, uWander: { value: wander }, uTwinkle: { value: twinkle }, uRing: { value: ring },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uTime, uWind, uPx, uSize, uWander, uTwinkle; uniform vec3 uBox, uCenter, uDrift;
        varying float vA; varying float vHue;
        void main() {
          vec3 p = position * uBox + uDrift * (0.6 + aSeed.x) * uTime + vec3(uWind * (0.5 + aSeed.y), 0.0, 0.0);
          p += uWander * vec3(sin(uTime * 0.31 + aSeed.x * 40.0), sin(uTime * 0.43 + aSeed.y * 40.0), cos(uTime * 0.27 + aSeed.z * 40.0));
          vec3 w = mod(p, uBox) / uBox;
          vec3 edge = smoothstep(0.0, 0.12, w) * smoothstep(1.0, 0.88, w);
          vA = edge.x * edge.y * edge.z * (0.35 + 0.65 * aSeed.w);
          vA *= 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed.z * 1.6) + aSeed.w * 30.0));
          vHue = aSeed.y;
          vec4 mv = viewMatrix * vec4((w - 0.5) * uBox + uCenter, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uSize * (0.35 + 1.3 * aSeed.x * aSeed.x) * uPx / max(-mv.z, 0.5), 1.0, 160.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uOpacity, uRing; varying float vA; varying float vHue;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float soft = pow(max(1.0 - r, 0.0), 1.8);
          float disc = smoothstep(1.0, 0.9, r) * (0.45 + 0.55 * smoothstep(0.55, 0.95, r));
          gl_FragColor = vec4(mix(uColor, uColor.brg, vHue * uRing * 0.6), mix(soft, disc, uRing) * vA * uOpacity);
        }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  /* Rain and snow with real depth, sitting between the camera and the scenery. */
  function precipitation({ tint = 0xcfe2f5, box = [44, 30, 34], center = [0, 2, -20] } = {}) {
    const group = new THREE.Group();
    const n = env.mobile ? 420 : 1100;
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    quad.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds(n, 4), 4));
    quad.instanceCount = n;
    const uniforms = {
      uColor: { value: new THREE.Color(tint) }, uBox: { value: new THREE.Vector3(...box) }, uCenter: { value: new THREE.Vector3(...center) },
    };
    const rain = new THREE.Mesh(quad, shader({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime, uRain; uniform vec3 uBox, uCenter; varying float vA; varying float vY;
        void main() {
          float speed = 26.0 + aSeed.w * 14.0;
          vec3 dir = normalize(vec3(-0.16, -1.0, 0.0));
          vec3 p = aSeed.xyz * uBox + dir * speed * uTime;
          p = (mod(p, uBox) / uBox - 0.5) * uBox + uCenter;
          vec3 toCam = normalize(cameraPosition - p);
          vec3 side = normalize(cross(dir, toCam));
          p += side * position.x * (0.018 + 0.016 * aSeed.w) - dir * position.y * (0.9 + aSeed.w * 1.1);
          vY = position.y;
          vA = step(aSeed.w * 0.95 + 0.05, uRain) * (0.10 + 0.22 * aSeed.x);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uFlash; varying float vA; varying float vY;
        void main() { gl_FragColor = vec4(uColor * (0.8 + uFlash * 2.0), vA * sin(vY * 3.14159)); }`,
    }));
    rain.frustumCulled = false;

    const sn = env.mobile ? 320 : 900;
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute("position", new THREE.BufferAttribute(seeds(sn, 3), 3));
    sgeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds(sn, 4), 4));
    const snow = new THREE.Points(sgeo, shader({
      transparent: true, depthWrite: false, uniforms,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime, uSnow, uPx, uWind; uniform vec3 uBox, uCenter; varying float vA; varying float vS;
        void main() {
          vec3 p = position * uBox + vec3(-0.5 * uTime + uWind * 0.4, -(1.5 + 1.6 * aSeed.x) * uTime, 0.0);
          p.x += sin(uTime * (0.5 + aSeed.y) + aSeed.z * 30.0) * 0.9;
          p.z += cos(uTime * (0.4 + aSeed.x) + aSeed.y * 30.0) * 0.6;
          p = (mod(p, uBox) / uBox - 0.5) * uBox + uCenter;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float s = (0.05 + 0.12 * aSeed.w * aSeed.w) * uPx / max(-mv.z, 0.6);
          gl_PointSize = clamp(s, 1.2, 70.0);
          vS = smoothstep(14.0, 60.0, s);
          vA = step(aSeed.w * 0.95 + 0.05, uSnow) * mix(0.85, 0.28, vS);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vS;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(0.92, 0.96, 1.0), smoothstep(1.0, mix(0.1, 0.7, vS), r) * vA);
        }`,
    }));
    snow.frustumCulled = false;
    group.add(rain, snow);
    group.userData.update = () => {
      rain.visible = env.rain > 0.02;
      snow.visible = env.snow > 0.02;
    };
    return group;
  }

  /* Rounded box centred on the origin. */
  function roundedBox(w, h, d, r, seg = 3) {
    const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
    s.absarc(x, y, r * 0.98, 0, Math.PI / 2);
    s.absarc(-x, y, r * 0.98, Math.PI / 2, Math.PI);
    s.absarc(-x, -y, r * 0.98, Math.PI, Math.PI * 1.5);
    s.absarc(x, -y, r * 0.98, Math.PI * 1.5, Math.PI * 2);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(d - 2 * r, 0.001), bevelEnabled: true, bevelSize: r * 0.02 + 0.001, bevelThickness: r, bevelSegments: seg, curveSegments: 6,
    });
    g.translate(0, 0, -Math.max(d - 2 * r, 0.001) / 2);
    return g;
  }

  return { THREE, renderer, env, shared, tune, texture, compile, bake, shader, motes, precipitation, roundedBox, threads, cumulus, nextFrame, maxAniso, GLSL_NOISE };
}

/* --------------------------------------------------------------------------
   Engine
   -------------------------------------------------------------------------- */
function start() {
  const canvas = document.getElementById("scene-canvas");
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
  } catch {
    canvas.remove(); // The CSS gradient underneath stays as the backdrop.
    return;
  }
  // Asking for the shader log waits for the compiler. Turn it on with ?debug when editing shaders.
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has("debug");
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const env = {
    t: 0, dt: 0, mx: 0, my: 0, aspect: 1, pw: 1, ph: 1, mobile: window.innerWidth <= 900,
    rain: 0, snow: 0, breeze: 0, flash: 0, night: root.getAttribute("data-light") === "night" ? 1 : 0, wind: 0,
  };
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 600);
  const post = new Post(renderer);
  const kit = createKit(renderer, env);

  /* ---- Quality ---------------------------------------------------------- */
  // How many pixels a world is drawn with, and how many the finished picture may have on screen.
  const TIERS = [
    { pixels: 1.1e6, dpr: 1, screen: 4.2e6, bloom: false },
    { pixels: 2.0e6, dpr: 1.5, screen: 6.0e6, bloom: true },
    { pixels: 2.6e6, dpr: 2, screen: 8.3e6, bloom: true },
  ];
  const cores = navigator.hardwareConcurrency || 8;
  const top = env.mobile || cores <= 4 ? 1 : 2;
  let tier = top;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight, q = TIERS[tier], area = w * h;
    // Scenes that march through clouds name a budget of their own. The others are cheap enough
    // to get up to a fifth more in a big window.
    const roomy = tier === 2 ? Math.min(1.2, Math.max(1, Math.sqrt(area / 1.44e6))) : 1;
    const pixels = Math.min(q.pixels * roomy, active?.world.pixels ?? Infinity);
    env.mobile = w <= 900;
    env.aspect = w / h;
    // Ordinary displays get a slightly larger buffer, which the browser scales down smoothly.
    const dpr = window.devicePixelRatio || 1;
    const drawn = Math.min(Math.max(dpr, 1.25), q.dpr, Math.sqrt(pixels / area));
    // The canvas matches the screen, so the browser never has to stretch it.
    const native = Math.min(dpr, 2, Math.sqrt(q.screen / area)), enlarge = native > drawn * 1.002;
    renderer.setPixelRatio(enlarge ? native : drawn);
    renderer.setSize(w, h, false);
    env.pw = enlarge ? Math.floor(w * drawn) : canvas.width;
    env.ph = enlarge ? Math.floor(h * drawn) : canvas.height;
    post.resize(env.pw, env.ph, q.bloom, canvas.width, canvas.height);
    camera.aspect = env.aspect;
    active?.world.resize?.();
  }
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { resize(); draw(); }, 90);
  });

  /* Lower the resolution when frames run long, and undo it if that did not help (a browser that
     caps the frame rate, or a computer busy with something else). Once frames have been quick for
     a while, try the better picture again. Each failure makes the next try wait longer. */
  const pace = { sum: 0, n: 0, before: 0, warm: 0, calm: 0, patience: 12e3, hold: 0, rest: 60e3 };
  function setTier(next, warm) {
    tier = next;
    pace.warm = warm;
    pace.calm = 0;
    resize();
  }
  function watchPace(ms) {
    if (document.hidden || ms > 250) return;
    if (pace.warm < 45) { pace.warm++; return; }
    pace.sum += ms;
    if (++pace.n < 75) return;
    const span = pace.sum, avg = span / pace.n;
    pace.sum = pace.n = 0;
    pace.hold -= span;
    if (pace.before) {
      if (avg > pace.before * 0.88) {
        pace.hold = pace.rest;
        pace.rest *= 4;
        setTier(tier + 1, 25);
      }
      pace.before = 0;
    } else if (avg > 22) {
      pace.calm = 0;
      if (tier === 0 || pace.hold > 0) return;
      pace.before = avg;
      pace.patience = Math.min(pace.patience * 2, 600e3);
      setTier(tier - 1, 25);
    } else if (tier < top && (pace.calm += span) > pace.patience) setTier(tier + 1, 0);
  }

  /* ---- Input ------------------------------------------------------------ */
  let tx = 0, ty = 0, scroll = 0;
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    tx = (e.clientX / window.innerWidth) * 2 - 1;
    ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  const viewport = document.getElementById("desk-viewport");
  viewport?.addEventListener("scroll", () => {
    scroll = viewport.scrollTop / Math.max(1, viewport.scrollHeight - viewport.clientHeight);
  }, { passive: true });

  /* ---- Worlds ----------------------------------------------------------- */
  const cache = new Map();
  let active = null, fade = 1, request = 0, refit = false;

  /* A kit that remembers what was made with it, so that all of it can be given back. */
  function lend() {
    const made = [], keep = (fn) => async (...args) => { const tex = await fn(...args); made.push(tex); return tex; };
    return { made, kit: { ...kit, bake: keep(kit.bake), texture: keep(kit.texture) } };
  }

  /* Give back the graphics memory of a scene nobody is looking at. */
  function release({ name, world, made }) {
    cache.delete(name);
    const drop = (o) => {
      if (o.isLight) o.dispose();
      o.geometry?.dispose();
      for (const m of [o.material ?? []].flat()) {
        // Textures drawn on the card are either in `made` or shared between scenes.
        for (const { value } of Object.values(m.uniforms ?? {})) if ((value?.isDataTexture || value?.isData3DTexture) && !value.isRenderTargetTexture) value.dispose();
        for (const value of Object.values(m)) if (value?.isTexture) value.dispose();
        m.dispose();
      }
    };
    [world.scene, ...(world.extras ?? [])].forEach((s) => (s.isObject3D ? s.traverse(drop) : s.dispose()));
    made.forEach((tex) => (tex.userData.target ?? tex).dispose());
  }
  // Keep the scene on screen and the one before it.
  const shown = [];
  function tidy() {
    if (!active) return;
    shown.splice(0, shown.length, active, ...shown.filter((w) => w !== active));
    while (shown.length > 2) release(shown.pop());
  }

  const bring = (name) => import(`./worlds/${WORLD_FILES[name]}.js${VERSION}`);

  function load(name) {
    if (!cache.has(name)) {
      const own = lend();
      const job = bring(name)
        .then((m) => m.default(own.kit))
        .then(async (world) => {
          await kit.compile(world.scene, camera, post.scene);
          return { name, world, made: own.made };
        });
      job.catch((err) => { console.warn(`[scene3d] ${name} failed to load`, err); cache.delete(name); });
      cache.set(name, job);
    }
    return cache.get(name);
  }

  async function show(name) {
    if (!WORLD_FILES[name]) return;
    const id = ++request;
    let next;
    try { [next] = await Promise.all([load(name), passesReady]); } catch { return; }
    if (id !== request) { if (next !== active && !shown.includes(next)) { shown.push(next); tidy(); } return; }
    if (next === active) return;
    if (active) post.capture(active.world.look, env.aspect);
    active = next;
    refit = true; // the next frame gives it its own resolution
    renderer.shadowMap.needsUpdate = true;
    fade = 0;
    pace.warm = 0;
    canvas.classList.add("ready");
  }

  let weather = root.getAttribute("data-weather") || "sunny";
  window.addEventListener("dz-scene-change", (e) => show(e.detail || "gargantua"));
  window.addEventListener("dz-weather-change", (e) => { weather = e.detail || "sunny"; });
  document.querySelectorAll("button[data-scene]").forEach((b) =>
    b.addEventListener("pointerenter", () => { if (!env.mobile) bring(b.dataset.scene).catch(() => {}); }) // only the file: building it is work
  );

  /* ---- Frame ------------------------------------------------------------ */
  const ease = (rate) => 1 - Math.exp(-rate * env.dt);

  function draw() {
    if (!active) return;
    const { world } = active, look = world.look;
    renderer.setRenderTarget(post.scene);
    renderer.render(world.scene, camera);
    if (look.bloom) post.bloom(look.threshold ?? 0.8);
    post.compose(look, fade * fade * (3 - 2 * fade), env.t, env.aspect);
  }

  const covered = () => document.body.classList.contains("blog-open") || document.body.classList.contains("inspect-open");
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    // A full-screen reader hides the backdrop. Finish any dissolve, then rest until it closes.
    if (!active || (fade === 1 && covered())) { last = now; return; }
    // Sixty frames a second are plenty for a backdrop, and thirty while another window has the
    // focus. A faster screen would only double the work and spin up the fans.
    const ms = now - last, watched = document.hasFocus();
    if (ms < (watched ? 1000 / 60 : 1000 / 30) - 4) return;
    last = now;
    if (watched) watchPace(ms);
    if (refit) { refit = false; resize(); }
    env.dt = Math.min(ms / 1000, 0.05);
    env.t += env.dt * (reducedMotion.matches ? 0.25 : 1);

    const k = ease(2.6);
    env.rain += ((weather === "rain" ? 1 : 0) - env.rain) * k;
    env.snow += ((weather === "snow" ? 1 : 0) - env.snow) * k;
    env.breeze += ((weather === "breeze" ? 1 : 0) - env.breeze) * k;
    env.night += ((root.getAttribute("data-light") === "night" ? 1 : 0) - env.night) * k;
    env.wind += env.dt * (0.15 + env.breeze * 1.8 + env.rain * 0.4);
    if (env.rain > 0.5 && !reducedMotion.matches && Math.random() < 0.22 * env.dt) {
      env.flash = 1;
      window.dispatchEvent(new Event("dz-lightning"));
    }
    env.flash *= Math.exp(-7 * env.dt);

    const desk = window.deskView || { x: 0, y: 0, zoom: 1 };
    let gx = tx - desk.x / 900, gy = ty - desk.y / 700;
    if (env.mobile) {
      gx = Math.sin(env.t * 0.21) * 0.5;
      gy = Math.cos(env.t * 0.17) * 0.25 + (scroll - 0.5) * 0.9;
    }
    env.mx += (gx - env.mx) * ease(3.2);
    env.my += (gy - env.my) * ease(3.2);

    const s = kit.shared;
    s.uTime.value = env.t;
    s.uRain.value = env.rain;
    s.uSnow.value = env.snow;
    s.uBreeze.value = env.breeze;
    s.uFlash.value = env.flash;
    s.uNight.value = env.night;
    s.uWind.value = env.wind;

    const { world } = active;
    // Keep very wide windows inside the photographed area by narrowing the lens.
    const maxH = (world.maxHFov ?? 100) * (Math.PI / 180);
    const v = world.fov * (Math.PI / 180);
    camera.fov = Math.min(v, 2 * Math.atan(Math.tan(maxH / 2) / env.aspect)) * (180 / Math.PI);
    // Zooming the desk pushes in on the world a little too.
    camera.fov *= 1 - (desk.zoom - 1) * (desk.zoom > 1 ? 0.22 : 0.1);
    camera.updateProjectionMatrix();
    s.uPx.value = post.h / (2 * Math.tan((camera.fov * Math.PI) / 360));
    world.update(env, camera);
    camera.updateMatrixWorld();

    if (fade < 1) {
      fade = Math.min(1, fade + env.dt / 1.1);
      if (fade === 1) { post.releaseSnap(); tidy(); }
    }
    draw();
  }

  resize();
  const passesReady = post.warmUp(kit.compile);
  show(root.getAttribute("data-scene") || "gargantua");
  requestAnimationFrame(frame);
}

start();
