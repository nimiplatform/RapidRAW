import { DEFAULT_ADJUSTMENTS } from './develop';
import type { PhotoItem, PhotoSourceKind, PixelBuffer } from './types';

export const PREVIEW_WIDTH = 720;
export const PREVIEW_HEIGHT = 480;
export const THUMB_WIDTH = 144;
export const THUMB_HEIGHT = 96;

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Deterministic 2D value noise for organic terrain, mist, clouds, and water ripples. */
function hash2(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return mix(mix(a, b, ux), mix(c, d, ux), uy);
}

function fbm(x: number, y: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    value += amp * noise2(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

function ridge1D(x: number, seed: number): number {
  return (
    Math.sin(x * 3.1 + seed) * 0.35 +
    Math.sin(x * 7.3 + seed * 1.9) * 0.22 +
    Math.sin(x * 16.5 + seed * 3.1) * 0.1 +
    (noise2(x * 9 + seed * 5, seed) - 0.5) * 0.25
  );
}

/**
 * Sample 1: Alpine Golden Hour — Cobalt twilight zenith grading into molten peach-gold alpenglow,
 * layered jagged alpine ridges with snow-lit slopes and deep indigo shadow valleys,
 * mirrored glacial lake with subtle ripples, and a foreground pine silhouette.
 */
function renderAlpineGoldenHour(width: number, height: number): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  const horizonY = 0.62;
  const sunX = 0.66;
  const sunY = 0.43;

  // Precompute ridge silhouettes along X for speed
  const farRidge = new Float32Array(width);
  const midRidge = new Float32Array(width);
  const nearRidge = new Float32Array(width);
  for (let x = 0; x < width; x += 1) {
    const u = x / width;
    farRidge[x] = 0.39 - Math.abs(ridge1D(u * 1.4, 1.1)) * 0.22 - Math.exp(-((u - 0.32) ** 2) * 18) * 0.14;
    midRidge[x] = 0.48 - Math.abs(ridge1D(u * 1.9, 4.3)) * 0.17 - Math.exp(-((u - 0.78) ** 2) * 22) * 0.12;
    nearRidge[x] = 0.575 - Math.abs(ridge1D(u * 3.4, 8.7)) * 0.08 - (u < 0.18 ? (0.18 - u) * 0.45 : 0);
  }

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const inLake = v > horizonY;
      const ripple = inLake
        ? (Math.sin(v * 185 + u * 28 + noise2(u * 14, v * 48) * 5) * 0.008) *
          smoothstep(horizonY, 1, v)
        : 0;
      const sampleV = inLake ? Math.max(0.02, horizonY - (v - horizonY) * 1.12 + ripple) : v;
      const sampleX = Math.min(width - 1, Math.max(0, Math.round((u + ripple * 1.4) * (width - 1))));

      // Base sky gradient: deep twilight cobalt -> rose-violet -> warm amber alpenglow
      const skyT = clamp01(sampleV / horizonY);
      let r = mix(0.08, 0.96, skyT * skyT);
      let g = mix(0.16, 0.58, Math.pow(skyT, 1.35));
      let b = mix(0.36, 0.32, Math.pow(skyT, 0.9));

      // Subtle violet belt mid-sky
      const belt = Math.exp(-((skyT - 0.48) ** 2) * 14);
      r += belt * 0.16;
      g += belt * 0.04;
      b += belt * 0.14;

      // Sun glow and atmospheric bloom
      const dx = (u - sunX) * (width / height);
      const dy = sampleV - sunY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const sunHalo = Math.exp(-dist * 4.5) * 0.65;
      const sunCore = Math.exp(-dist * 24) * 0.95;
      r += sunHalo * 0.95 + sunCore * 1.0;
      g += sunHalo * 0.62 + sunCore * 0.92;
      b += sunHalo * 0.25 + sunCore * 0.72;

      // Wispy sunlit cirrus clouds
      const cloudNoise = fbm(u * 5.5 + 1.2, sampleV * 11.5, 4);
      const cloudMask = smoothstep(0.54, 0.78, cloudNoise) * smoothstep(0.56, 0.12, sampleV);
      if (cloudMask > 0.001) {
        const cr = mix(0.95, 1.0, sunHalo);
        const cg = mix(0.54, 0.82, sunHalo);
        const cb = mix(0.42, 0.58, sunHalo);
        r = mix(r, cr, cloudMask * 0.65);
        g = mix(g, cg, cloudMask * 0.65);
        b = mix(b, cb, cloudMask * 0.65);
      }

      // Layer 1: Far snow-capped granite peaks
      const fY = farRidge[sampleX]!;
      if (sampleV >= fY) {
        const slope =
          sampleX < width - 2 ? (farRidge[sampleX + 2]! - farRidge[sampleX]!) * 24 : 0;
        const lit = smoothstep(-0.18, 0.24, slope);
        const snowLine = smoothstep(0.11, 0.02, sampleV - fY + (noise2(u * 26, sampleV * 26) - 0.5) * 0.05);
        const rockR = mix(0.14, 0.58, lit);
        const rockG = mix(0.17, 0.36, lit);
        const rockB = mix(0.28, 0.34, lit);
        const snowR = mix(0.45, 0.98, lit);
        const snowG = mix(0.49, 0.76, lit);
        const snowB = mix(0.64, 0.62, lit);
        const haze = smoothstep(0, 0.26, sampleV - fY) * 0.35;
        r = mix(mix(rockR, snowR, snowLine), 0.72, haze);
        g = mix(mix(rockG, snowG, snowLine), 0.5, haze);
        b = mix(mix(rockB, snowB, snowLine), 0.48, haze);
      }

      // Layer 2: Mid alpine ridge with warm rim light
      const mY = midRidge[sampleX]!;
      if (sampleV >= mY) {
        const slope =
          sampleX < width - 2 ? (midRidge[sampleX + 2]! - midRidge[sampleX]!) * 28 : 0;
        const lit = smoothstep(-0.12, 0.22, slope);
        const tex = fbm(u * 24, sampleV * 24, 3) * 0.14;
        r = mix(0.09, 0.42, lit) + tex * 0.6;
        g = mix(0.12, 0.26, lit) + tex * 0.45;
        b = mix(0.2, 0.26, lit) + tex * 0.4;
      }

      // Layer 3: Near dark forested shore ridge
      const nY = nearRidge[sampleX]!;
      if (sampleV >= nY) {
        const pine = (noise2(u * 95, 2.3) - 0.5) * 0.03;
        r = 0.05 + pine * 0.6;
        g = 0.08 + pine;
        b = 0.1 + pine;
      }

      // Glacial lake water absorption & specular glint
      if (inLake) {
        const depthT = smoothstep(horizonY, 1, v);
        r = r * mix(0.76, 0.36, depthT) + 0.02;
        g = g * mix(0.8, 0.48, depthT) + 0.05;
        b = b * mix(0.86, 0.62, depthT) + 0.08;
        const sunStreak =
          Math.exp(-((u - sunX) ** 2) * 95) *
          (0.35 + 0.65 * Math.sin(v * 210 + noise2(u * 40, v * 80) * 6) ** 2);
        r += sunStreak * 0.48;
        g += sunStreak * 0.32;
        b += sunStreak * 0.12;
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(clamp01(r) * 255);
      data[idx + 1] = Math.round(clamp01(g) * 255);
      data[idx + 2] = Math.round(clamp01(b) * 255);
      data[idx + 3] = 255;
    }
  }

  return { width, height, data };
}

/**
 * Sample 2: Tokyo Rain Neon — Deep indigo nocturnal street canyon, glowing vertical
 * cyan/magenta/amber neon signs, warm izakaya lantern glow, and wet rain-slicked asphalt
 * shimmering with elongated bokeh reflections.
 */
function renderTokyoRainNeon(width: number, height: number): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  const roadY = 0.6;

  const signs = [
    { x: 0.14, y0: 0.16, y1: 0.5, w: 0.055, r: 0.12, g: 0.92, b: 1.0 },
    { x: 0.25, y0: 0.24, y1: 0.54, w: 0.048, r: 1.0, g: 0.18, b: 0.56 },
    { x: 0.36, y0: 0.32, y1: 0.56, w: 0.036, r: 1.0, g: 0.64, b: 0.16 },
    { x: 0.64, y0: 0.28, y1: 0.55, w: 0.042, r: 0.22, g: 0.85, b: 1.0 },
    { x: 0.75, y0: 0.18, y1: 0.52, w: 0.056, r: 1.0, g: 0.22, b: 0.45 },
    { x: 0.87, y0: 0.12, y1: 0.48, w: 0.062, r: 1.0, g: 0.72, b: 0.2 },
  ];

  const bokeh = [
    { x: 0.46, y: 0.52, rad: 0.022, r: 1.0, g: 0.35, b: 0.25 },
    { x: 0.53, y: 0.53, rad: 0.019, r: 1.0, g: 0.85, b: 0.42 },
    { x: 0.49, y: 0.49, rad: 0.014, r: 0.28, g: 0.92, b: 1.0 },
    { x: 0.58, y: 0.54, rad: 0.025, r: 1.0, g: 0.24, b: 0.62 },
    { x: 0.41, y: 0.55, rad: 0.02, r: 0.35, g: 0.95, b: 0.78 },
  ];

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const onRoad = v > roadY;
      const wetJitter = onRoad ? (noise2(u * 45, v * 120) - 0.5) * 0.022 : 0;
      const sampleV = onRoad ? Math.max(0.05, roadY - (v - roadY) * 1.18) : v;
      const sampleU = clamp01(u + wetJitter);

      // Deep midnight rain sky & perspective building walls
      const alleyCenter = Math.abs(sampleU - 0.5);
      const isBuilding = alleyCenter > 0.09 + (1 - sampleV) * 0.12;
      let r = mix(0.03, 0.08, sampleV);
      let g = mix(0.05, 0.09, sampleV);
      let b = mix(0.12, 0.18, sampleV);

      if (isBuilding) {
        const facadeGrid =
          (Math.sin(sampleU * 140) > 0.6 && Math.sin(sampleV * 110) > 0.55) ? 1 : 0;
        const winSeed = hash2(Math.floor(sampleU * 22), Math.floor(sampleV * 18));
        r = 0.045;
        g = 0.055;
        b = 0.09;
        if (facadeGrid && winSeed > 0.68) {
          r += 0.34;
          g += 0.26;
          b += 0.14;
        }
      } else {
        // Atmospheric misty alley haze
        const mist = fbm(sampleU * 8, sampleV * 8, 3);
        r += mist * 0.08;
        g += mist * 0.1;
        b += mist * 0.16;
      }

      // Accumulate glowing neon signage + soft atmospheric bloom
      for (const s of signs) {
        const dx = Math.abs(sampleU - s.x);
        const insideY = sampleV >= s.y0 && sampleV <= s.y1;
        const dy = insideY ? 0 : Math.min(Math.abs(sampleV - s.y0), Math.abs(sampleV - s.y1));
        const dist = Math.sqrt(dx * dx + dy * dy);
        const glow = Math.exp(-dist * (onRoad ? 9.5 : 13.5)) * (onRoad ? 0.58 : 0.44);
        r += s.r * glow;
        g += s.g * glow;
        b += s.b * glow;

        if (!onRoad && dx < s.w * 0.5 && insideY) {
          // Crisp bright neon sign face with simulated vertical glyph bars
          const glyph = smoothstep(0.32, 0.62, noise2(sampleU * 85, sampleV * 55));
          const core = 0.55 + glyph * 0.45;
          r = mix(r, s.r * 1.05, core);
          g = mix(g, s.g * 1.05, core);
          b = mix(b, s.b * 1.05, core);
        }
      }

      // Distant car taillights & rain bokeh circles
      for (const bk of bokeh) {
        const dx = (sampleU - bk.x) * (width / height);
        const dy = sampleV - bk.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const orb = smoothstep(bk.rad, bk.rad * 0.35, d) * 0.72 + Math.exp(-d * 18) * 0.22;
        r += bk.r * orb;
        g += bk.g * orb;
        b += bk.b * orb;
      }

      // Wet asphalt puddle darkening + longitudinal specular streaks
      if (onRoad) {
        const asphaltTex = fbm(u * 26, v * 65, 3);
        const puddle = smoothstep(0.38, 0.68, asphaltTex);
        const reflGain = mix(0.42, 0.92, puddle);
        r = r * reflGain + 0.015;
        g = g * reflGain + 0.02;
        b = b * reflGain + 0.035;
      } else {
        // Diagonal subtle rain streaks
        const rain = smoothstep(0.84, 0.97, noise2(u * 130 + v * 16, v * 28));
        r += rain * 0.09;
        g += rain * 0.11;
        b += rain * 0.14;
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(clamp01(r) * 255);
      data[idx + 1] = Math.round(clamp01(g) * 255);
      data[idx + 2] = Math.round(clamp01(b) * 255);
      data[idx + 3] = 255;
    }
  }

  return { width, height, data };
}

/**
 * Sample 3: Nordic Fjord Fog — Moody Scandinavian coastal mist drifting over dark basalt cliffs,
 * glacial silver-teal water, and a crisp burnt-terracotta Norwegian boathouse focal point.
 */
function renderNordicFjordFog(width: number, height: number): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  const waterY = 0.64;

  const leftCliff = new Float32Array(width);
  const rightCliff = new Float32Array(width);
  for (let x = 0; x < width; x += 1) {
    const u = x / width;
    leftCliff[x] =
      0.16 + smoothstep(0.08, 0.56, u) * 0.5 + (noise2(u * 12, 3.1) - 0.5) * 0.06;
    rightCliff[x] =
      0.22 + smoothstep(0.92, 0.42, u) * 0.46 + (noise2(u * 11, 7.4) - 0.5) * 0.06;
  }

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const inWater = v > waterY;
      const sampleV = inWater
        ? Math.max(0.04, waterY - (v - waterY) * 0.95 + Math.sin(v * 140) * 0.004)
        : v;

      // Soft Scandinavian overcast slate-silver sky
      const skyBreak = Math.exp(-((u - 0.5) ** 2) * 8 - ((sampleV - 0.25) ** 2) * 10);
      let r = mix(0.46, 0.68, sampleV) + skyBreak * 0.18;
      let g = mix(0.54, 0.74, sampleV) + skyBreak * 0.19;
      let b = mix(0.61, 0.78, sampleV) + skyBreak * 0.18;

      // Basalt cliffs framing the fjord
      const lc = leftCliff[x]!;
      const rc = rightCliff[x]!;
      if (sampleV >= lc && u < 0.58) {
        const rock = fbm(u * 20, sampleV * 24, 3);
        const depthFog = smoothstep(0.24, 0.56, u) * 0.45;
        r = mix(0.11 + rock * 0.08, 0.56, depthFog);
        g = mix(0.14 + rock * 0.09, 0.62, depthFog);
        b = mix(0.17 + rock * 0.1, 0.66, depthFog);
      }
      if (sampleV >= rc && u > 0.4) {
        const rock = fbm(u * 22 + 5, sampleV * 22, 3);
        const depthFog = smoothstep(0.76, 0.42, u) * 0.5;
        r = mix(0.1 + rock * 0.09, 0.54, depthFog);
        g = mix(0.14 + rock * 0.1, 0.6, depthFog);
        b = mix(0.16 + rock * 0.1, 0.64, depthFog);
      }

      // Drifting horizontal mist ribbons
      const mistBand =
        Math.exp(-((sampleV - 0.47) ** 2) * 55) * (0.45 + 0.55 * fbm(u * 5.2, sampleV * 14, 4));
      r = mix(r, 0.82, mistBand * 0.72);
      g = mix(g, 0.86, mistBand * 0.72);
      b = mix(b, 0.89, mistBand * 0.72);

      // Terracotta Nordic boathouse on rocky shoreline (lower-right third)
      const houseX = u >= 0.66 && u <= 0.75;
      const roofPeak = 0.555 + Math.abs(u - 0.705) * 0.82;
      if (houseX && sampleV >= roofPeak && sampleV <= waterY) {
        if (sampleV < 0.588) {
          // Dark slate gable roof
          r = 0.14;
          g = 0.16;
          b = 0.19;
        } else {
          // Warm Nordic red-ochre timber wall
          const plank = 0.92 + 0.08 * Math.sin(u * 420);
          r = 0.68 * plank;
          g = 0.22 * plank;
          b = 0.15 * plank;
          // Warm glowing cabin window
          if (u >= 0.692 && u <= 0.718 && sampleV >= 0.6 && sampleV <= 0.624) {
            r = 0.98;
            g = 0.82;
            b = 0.48;
          }
        }
      }

      // Glacial teal water surface with gentle reflection attenuation
      if (inWater) {
        const wT = smoothstep(waterY, 1, v);
        r = mix(r * 0.74, 0.14, wT * 0.55);
        g = mix(g * 0.82, 0.26, wT * 0.55);
        b = mix(b * 0.86, 0.32, wT * 0.55);
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(clamp01(r) * 255);
      data[idx + 1] = Math.round(clamp01(g) * 255);
      data[idx + 2] = Math.round(clamp01(b) * 255);
      data[idx + 3] = 255;
    }
  }

  return { width, height, data };
}

/**
 * Sample 4: Warm Ceramic Portrait — Sunlit studio editorial composition with diagonal
 * golden window light across Venetian-plaster backdrop and sculpted stoneware vessels
 * in warm terracotta, sage glaze, and cream matte with rich tonal gradients.
 */
function renderWarmCeramicPortrait(width: number, height: number): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  const tableY = 0.72;
  const aspect = width / height;

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;

      // Textured warm plaster studio wall + diagonal sunlight shaft
      const plaster = (fbm(u * 14, v * 14, 3) - 0.5) * 0.08;
      const sunShaft = smoothstep(0.18, 0.72, 1 - Math.abs(u * 0.75 + v * 0.58 - 0.64) * 2.4);
      let r = 0.42 + plaster + sunShaft * 0.34;
      let g = 0.34 + plaster * 0.9 + sunShaft * 0.26;
      let b = 0.28 + plaster * 0.8 + sunShaft * 0.16;

      // Linen table surface
      if (v > tableY) {
        const tableDepth = smoothstep(tableY, 1, v);
        const weave = (noise2(u * 140, v * 65) - 0.5) * 0.03;
        r = mix(0.68, 0.46, tableDepth) + sunShaft * 0.14 + weave;
        g = mix(0.6, 0.4, tableDepth) + sunShaft * 0.11 + weave;
        b = mix(0.51, 0.34, tableDepth) + sunShaft * 0.07 + weave;

        // Soft cast shadows beneath vessels
        const sh1 = Math.exp(-((u - 0.51) ** 2) * 32 - ((v - 0.75) ** 2) * 220);
        const sh2 = Math.exp(-((u - 0.67) ** 2) * 58 - ((v - 0.77) ** 2) * 260);
        const shadowMul = 1 - Math.min(0.65, sh1 * 0.55 + sh2 * 0.48);
        r *= shadowMul;
        g *= shadowMul;
        b *= shadowMul;
      }

      // Vessel 1: Tall matte cream stoneware amphora (left-center)
      const v1Cx = 0.44;
      if (v >= 0.26 && v <= 0.75) {
        const t = (v - 0.26) / 0.49;
        const radius =
          t < 0.22
            ? 0.042 + (0.22 - t) * 0.04
            : 0.045 + Math.sin(clamp01((t - 0.16) / 0.84) * Math.PI) * 0.095;
        const dx = (u - v1Cx) * aspect;
        if (Math.abs(dx) <= radius) {
          const nx = dx / Math.max(0.001, radius);
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx));
          const key = clamp01(nx * -0.58 + nz * 0.78 + 0.12);
          const rim = Math.pow(clamp01(1 - nz), 3) * (nx > 0 ? 0.35 : 0.12);
          const grain = (noise2(u * 90, v * 90) - 0.5) * 0.03;
          r = 0.28 + key * 0.66 + rim * 0.4 + grain;
          g = 0.24 + key * 0.6 + rim * 0.32 + grain;
          b = 0.2 + key * 0.52 + rim * 0.24 + grain;
        }
      }

      // Vessel 2: Sculpted terracotta vase (front-right)
      const v2Cx = 0.61;
      if (v >= 0.44 && v <= 0.78) {
        const t = (v - 0.44) / 0.34;
        const radius = 0.035 + Math.sin(Math.pow(t, 0.75) * Math.PI) * 0.088;
        const dx = (u - v2Cx) * aspect;
        if (Math.abs(dx) <= radius) {
          const nx = dx / Math.max(0.001, radius);
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx));
          const key = clamp01(nx * -0.62 + nz * 0.76 + 0.08);
          const spec = Math.pow(clamp01(nx * -0.45 + nz * 0.89), 18) * 0.28;
          r = 0.22 + key * 0.64 + spec;
          g = 0.1 + key * 0.33 + spec * 0.85;
          b = 0.07 + key * 0.2 + spec * 0.7;
        }
      }

      // Vessel 3: Low celadon sage ceramic bowl (front-left)
      const v3Cx = 0.31;
      if (v >= 0.62 && v <= 0.79) {
        const t = (v - 0.62) / 0.17;
        const radius = 0.075 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.15) * 1.1, 2)));
        const dx = (u - v3Cx) * aspect;
        if (Math.abs(dx) <= radius) {
          const nx = dx / Math.max(0.001, radius);
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx));
          const key = clamp01(nx * -0.6 + nz * 0.76 + 0.1);
          const spec = Math.pow(clamp01(nx * -0.4 + nz * 0.91), 24) * 0.35;
          r = 0.14 + key * 0.36 + spec;
          g = 0.19 + key * 0.44 + spec;
          b = 0.16 + key * 0.37 + spec * 0.9;
        }
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(clamp01(r) * 255);
      data[idx + 1] = Math.round(clamp01(g) * 255);
      data[idx + 2] = Math.round(clamp01(b) * 255);
      data[idx + 3] = 255;
    }
  }

  return { width, height, data };
}

const sampleBufferCache = new Map<string, PixelBuffer>();

export function renderSyntheticSample(
  kind: Exclude<PhotoSourceKind, 'uploaded'>,
  width = PREVIEW_WIDTH,
  height = PREVIEW_HEIGHT,
): PixelBuffer {
  const key = `${kind}:${width}x${height}`;
  const cached = sampleBufferCache.get(key);
  if (cached) return cached;

  let buffer: PixelBuffer;
  switch (kind) {
    case 'synthetic-alpine':
      buffer = renderAlpineGoldenHour(width, height);
      break;
    case 'synthetic-tokyo':
      buffer = renderTokyoRainNeon(width, height);
      break;
    case 'synthetic-fjord':
      buffer = renderNordicFjordFog(width, height);
      break;
    case 'synthetic-ceramic':
      buffer = renderWarmCeramicPortrait(width, height);
      break;
  }

  sampleBufferCache.set(key, buffer);
  return buffer;
}

export function createSeedPhotos(): readonly PhotoItem[] {
  const baseAdj = {
    ...DEFAULT_ADJUSTMENTS,
    toneCurve: { ...DEFAULT_ADJUSTMENTS.toneCurve },
  };
  return [
    {
      id: 'photo-alpine-golden-hour',
      title: 'Alpine Golden Hour',
      subtitle: 'Dolomites Twilight Ridge',
      filename: 'L1042891_Alpine_Golden.DNG',
      sourceKind: 'synthetic-alpine',
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      exif: {
        camera: 'Leica Q3',
        lens: 'Summilux 28mm f/1.7 ASPH',
        focalLength: '28 mm',
        aperture: 'f/4.0',
        shutterSpeed: '1/320 s',
        iso: 100,
        bitDepth: '14-bit Linear',
        colorSpace: 'Display P3 / Rec.709',
        capturedAt: '2026-10-14 17:48',
        location: 'Seceda Ridge, South Tyrol',
      },
      adjustments: baseAdj,
      activePresetId: null,
      history: [
        {
          id: 'hist-init-alpine',
          timestamp: '2026-10-14T17:48:00.000Z',
          label: 'Original Import',
          adjustments: baseAdj,
        },
      ],
      virtualCopies: [],
      activeCopyId: null,
      rating: 5,
      flagged: true,
    },
    {
      id: 'photo-tokyo-rain-neon',
      title: 'Tokyo Rain Neon',
      subtitle: 'Shinjuku Wet Asphalt',
      filename: 'DSCF8812_Shinjuku_Rain.RAF',
      sourceKind: 'synthetic-tokyo',
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      exif: {
        camera: 'Fujifilm GFX 100 II',
        lens: 'GF 55mm f/1.7 R WR',
        focalLength: '55 mm',
        aperture: 'f/1.7',
        shutterSpeed: '1/125 s',
        iso: 1600,
        bitDepth: '16-bit Linear',
        colorSpace: 'Display P3 / Rec.709',
        capturedAt: '2026-11-02 22:19',
        location: 'Omoide Yokocho, Tokyo',
      },
      adjustments: baseAdj,
      activePresetId: null,
      history: [
        {
          id: 'hist-init-tokyo',
          timestamp: '2026-11-02T22:19:00.000Z',
          label: 'Original Import',
          adjustments: baseAdj,
        },
      ],
      virtualCopies: [],
      activeCopyId: null,
      rating: 4,
      flagged: false,
    },
    {
      id: 'photo-nordic-fjord-fog',
      title: 'Nordic Fjord Fog',
      subtitle: 'Aurlandsfjord Mist',
      filename: 'B0019204_Nordic_Fjord.3FR',
      sourceKind: 'synthetic-fjord',
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      exif: {
        camera: 'Hasselblad X2D 100C',
        lens: 'XCD 38mm f/2.5V',
        focalLength: '38 mm',
        aperture: 'f/5.6',
        shutterSpeed: '1/160 s',
        iso: 64,
        bitDepth: '16-bit Linear',
        colorSpace: 'Display P3 / Rec.709',
        capturedAt: '2026-09-21 07:12',
        location: 'Undredal, Western Norway',
      },
      adjustments: baseAdj,
      activePresetId: null,
      history: [
        {
          id: 'hist-init-fjord',
          timestamp: '2026-09-21T07:12:00.000Z',
          label: 'Original Import',
          adjustments: baseAdj,
        },
      ],
      virtualCopies: [],
      activeCopyId: null,
      rating: 4,
      flagged: false,
    },
    {
      id: 'photo-warm-ceramic-portrait',
      title: 'Warm Ceramic Portrait',
      subtitle: 'Sunlit Stoneware Study',
      filename: 'DSC04510_Ceramic_Studio.ARW',
      sourceKind: 'synthetic-ceramic',
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      exif: {
        camera: 'Sony A7R V',
        lens: 'FE 50mm f/1.2 GM',
        focalLength: '50 mm',
        aperture: 'f/2.0',
        shutterSpeed: '1/250 s',
        iso: 200,
        bitDepth: '14-bit Linear',
        colorSpace: 'Display P3 / Rec.709',
        capturedAt: '2026-11-18 15:05',
        location: 'Studio North, Copenhagen',
      },
      adjustments: baseAdj,
      activePresetId: null,
      history: [
        {
          id: 'hist-init-ceramic',
          timestamp: '2026-11-18T15:05:00.000Z',
          label: 'Original Import',
          adjustments: baseAdj,
        },
      ],
      virtualCopies: [],
      activeCopyId: null,
      rating: 5,
      flagged: false,
    },
  ];
}
