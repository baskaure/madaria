/**
 * Liquid Glass (Apple « Tahoe ») — portage sans React du composant
 * apple-tahoe-liquid-glass-button (21st.dev) pour Astro.
 *
 * Même moteur que l'original : contour squircle (Lissé), carte de déplacement
 * et plan de reflets calculés en canvas, filtre SVG partagé appliqué en
 * backdrop-filter (réfraction sur Chromium, verre dépoli ailleurs), ressorts
 * pour l'interaction (appui, glisser, lueur sous le pointeur).
 *
 * Usage : composant src/components/LiquidGlass.astro, ou n'importe quel
 * élément avec data-liquid-glass='{"material":"regular"}' puis initLiquidGlass().
 */

export type LiquidGlassMode = 'auto' | 'refract' | 'frost';
export type GlassMaterial = 'clear' | 'regular';
export type GlassAppearance = 'light' | 'dark';
export type GlassMotion = 'full' | 'reduced' | 'none';
type GlassEngine = 'chromium' | 'webkit' | 'gecko';

export interface LiquidGlassOptions {
  /** « clear » = réfraction pure, « regular » = dépoli. Défaut « clear ». */
  material?: GlassMaterial;
  /** Calibrage clair ou sombre (ton, liseré, lueur). Défaut « light ». */
  appearance?: GlassAppearance;
  /** Force de courbure au bord (px). 5-8 puces, 18 boutons/cartes, 40-60 grandes surfaces. */
  refraction?: number;
  /** Largeur (px) du bord courbe. Défaut : moitié du petit côté, max 32. */
  bezel?: number;
  /** Flou de lissage après courbure (px). Défaut 1. */
  blur?: number;
  /** Saturation de secours (sans réfraction). Défaut 1.2. */
  saturation?: number;
  /** Luminosité de secours. Défaut 1.05. */
  brightness?: number;
  /** Séparation chromatique au bord, 0-1. Défaut 0. */
  dispersion?: number;
  /** Flou (px) quand le navigateur ne réfracte pas. Défaut 10. */
  fallbackBlur?: number;
  /** « auto » réfracte sur Chromium, dépolit ailleurs. */
  mode?: LiquidGlassMode;
  /** Ressorts d'appui/glisser + lueur sous le pointeur. Défaut false. */
  interactive?: boolean;
  /** Niveau d'animation ; « full » respecte prefers-reduced-motion. */
  motion?: GlassMotion;
  /** Teinte #rrggbb (verre coloré). */
  tint?: string;
}

// --------------------------------------------------------------------------
// Environnement
// --------------------------------------------------------------------------

let detectedEngine: GlassEngine | null = null;

/** Chromium rend les filtres SVG en backdrop-filter ; les autres dépolissent. */
export function detectEngine(): GlassEngine {
  if (detectedEngine) return detectedEngine;
  if (typeof navigator === 'undefined') return 'webkit';
  const ua = navigator.userAgent;
  if (/Firefox\//.test(ua)) return (detectedEngine = 'gecko');
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands;
  if (brands && brands.length) {
    return (detectedEngine = brands.some((b) => /Chromium|Google Chrome|Microsoft Edge|Brave/i.test(b.brand)) ? 'chromium' : 'webkit');
  }
  return (detectedEngine = /(Chrome|Chromium|Edg|SamsungBrowser)\/\d+/.test(ua) ? 'chromium' : 'webkit');
}

const detectMode = (): 'refract' | 'frost' => (detectEngine() === 'chromium' ? 'refract' : 'frost');

// --------------------------------------------------------------------------
// Ressorts
// --------------------------------------------------------------------------

interface SpringOptions { duration: number; bounce: number }

const springs = {
  press: { duration: 0.24, bounce: 0.2 },
  release: { duration: 0.5, bounce: 0.42 },
  glow: { duration: 0.42, bounce: 0 },
  track: { duration: 0.18, bounce: 0 },
} as const satisfies Record<string, SpringOptions>;

class Spring {
  value: number;
  velocity = 0;
  target: number;
  private stiffness = 0;
  private damping = 0;
  constructor(value: number, options: SpringOptions) {
    this.value = value;
    this.target = value;
    this.configure(options);
  }
  configure({ duration, bounce }: SpringOptions): this {
    const omega = (2 * Math.PI) / duration;
    this.stiffness = omega * omega;
    this.damping = bounce >= 0 ? (4 * Math.PI * (1 - bounce)) / duration : (4 * Math.PI) / (duration * (1 + bounce));
    return this;
  }
  get settled(): boolean {
    return this.value === this.target && this.velocity === 0;
  }
  step(dt: number): this {
    if (this.settled || !(dt > 0)) return this;
    const omega = Math.sqrt(this.stiffness);
    const zeta = this.damping / (2 * omega);
    const x0 = this.value - this.target;
    const v0 = this.velocity;
    let x: number, v: number;
    if (zeta < 1) {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * omega * dt);
      const a = x0, b = (v0 + zeta * omega * x0) / wd;
      const cos = Math.cos(wd * dt), sin = Math.sin(wd * dt);
      x = decay * (a * cos + b * sin);
      v = decay * ((b * wd - zeta * omega * a) * cos - (a * wd + zeta * omega * b) * sin);
    } else if (zeta === 1) {
      const decay = Math.exp(-omega * dt);
      const b = v0 + omega * x0;
      x = decay * (x0 + b * dt);
      v = decay * (b - omega * (x0 + b * dt));
    } else {
      const root = omega * Math.sqrt(zeta * zeta - 1);
      const r1 = -zeta * omega + root, r2 = -zeta * omega - root;
      const c2 = (v0 - r1 * x0) / (r2 - r1), c1 = x0 - c2;
      const e1 = Math.exp(r1 * dt), e2 = Math.exp(r2 * dt);
      x = c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    }
    const scale = Math.max(1, Math.abs(this.target), Math.abs(x0));
    if (Math.abs(x) < 1e-4 * scale && Math.abs(v) < 1e-3 * scale) {
      this.value = this.target;
      this.velocity = 0;
    } else {
      this.value = this.target + x;
      this.velocity = v;
    }
    return this;
  }
}

function rubberBand(offset: number, limit: number, coefficient = 0.55): number {
  if (limit <= 0) return 0;
  return Math.sign(offset) * limit * (1 - 1 / ((Math.abs(offset) * coefficient) / limit + 1));
}

function resolveMotion(motion: GlassMotion | undefined): GlassMotion {
  if (motion === 'none' || motion === 'reduced') return motion;
  if (typeof matchMedia !== 'function') return 'full';
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
}

// --------------------------------------------------------------------------
// Matières et tables de ton
// --------------------------------------------------------------------------

const MATERIALS = {
  clear: {
    light: { shadowLift: 0.18, highlightRolloff: 0 },
    dark: { shadowLift: 0.15, highlightRolloff: 0.2 },
  },
  regular: {
    blur: 4.5,
    light: { fillSigma: 15, fillOpacity: 0.34, tone: [0.36, 0.67, -0.1113, 1.1031] as const },
    dark: { fillSigma: 14, fillOpacity: 0.65, tone: [0.105, 0.83, -0.2091, 1.0648] as const },
  },
} as const;

const toneTableCache = new Map<string, string>();

function toneTable(material: GlassMaterial, appearance: GlassAppearance, nested: boolean): string {
  const key = `${material}|${appearance}|${nested ? 'n' : ''}`;
  const cached = toneTableCache.get(key);
  if (cached) return cached;
  const dark = appearance === 'dark';
  let values: number[];
  if (material === 'regular') {
    const [a, b, q] = (dark ? MATERIALS.regular.dark : MATERIALS.regular.light).tone;
    const w = dark ? 0.9 : 0.8;
    values = Array.from({ length: 33 }, (_, n) => {
      const v = n / 32;
      return w * (a + b * v + q * v * v) + (1 - w) * v;
    });
  } else {
    const spec = dark ? MATERIALS.clear.dark : MATERIALS.clear.light;
    values = Array.from({ length: 33 }, (_, n) => {
      const v = n / 32;
      const tone = v + spec.shadowLift * (1 - v) ** 3 - spec.highlightRolloff * v ** 3;
      const tinted = dark ? 0.38 * v + 0.2 : 0.78 * v + 0.26;
      const tw = dark ? 0.14 : 0.06;
      const layerLight = dark && nested ? 0.08 * (1 - v) : 0;
      return Math.max(0, Math.min(1, (1 - tw) * tone + tw * tinted + layerLight));
    });
  }
  const table = values.map((v) => v.toFixed(5)).join(' ');
  toneTableCache.set(key, table);
  return table;
}

function tintChannels(tint: string | undefined): [number, number, number] | undefined {
  if (!tint || !/^#[\da-f]{6}$/i.test(tint)) return undefined;
  return [parseInt(tint.slice(1, 3), 16) / 255, parseInt(tint.slice(3, 5), 16) / 255, parseInt(tint.slice(5, 7), 16) / 255];
}

// --------------------------------------------------------------------------
// Contour squircle (Lissé)
// --------------------------------------------------------------------------

const SMOOTHING = 0.8125;
const rad = (d: number) => (d * Math.PI) / 180;

function cornerParams(radius: number, budget: number) {
  const e = radius;
  let p = (1 + SMOOTHING) * e;
  const o = 90 * (1 - SMOOTHING);
  const i = Math.sin(rad(o / 2)) * e * Math.SQRT2;
  const g = e * Math.tan(rad((90 - o) / 4));
  const c = g * Math.cos(rad(45 * SMOOTHING));
  const d = c * Math.tan(rad(45 * SMOOTHING));
  let u = (p - i - c - d) / 3;
  let a = 2 * u;
  if (p > budget) {
    const rem = budget - d - i - c;
    u = Math.min(u, rem - rem / 6);
    a = rem - u;
    p = budget;
  }
  return { a, b: u, c, d, p, i };
}

interface SquircleOutline {
  corners: [Float64Array, Float64Array, Float64Array, Float64Array];
  extent: number;
  polygon: string;
  width: number;
  height: number;
}

const outlineCache = new Map<string, SquircleOutline>();

function bezier(out: number[], x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, steps: number) {
  for (let s = 1; s <= steps; s++) {
    const t = s / steps, w = 1 - t;
    out.push(
      x0 * w * w * w + 3 * w * w * t * x1 + 3 * w * t * t * x2 + t * t * t * x3,
      y0 * w * w * w + 3 * w * w * t * y1 + 3 * w * t * t * y2 + t * t * t * y3,
    );
  }
}

function squircleOutline(w: number, h: number, radius: number): SquircleOutline {
  const key = `${w}|${h}|${radius}`;
  const cached = outlineCache.get(key);
  if (cached) return cached;
  const hw = w / 2, hh = h / 2;
  const budget = Math.min(hw, hh);
  const r = Math.min(radius, budget);
  if (r < 0.5) {
    const outline: SquircleOutline = {
      corners: [new Float64Array(0), new Float64Array(0), new Float64Array(0), new Float64Array(0)],
      extent: 0,
      polygon: `polygon(0px 0px, ${w}px 0px, ${w}px ${h}px, 0px ${h}px)`,
      width: w,
      height: h,
    };
    outlineCache.set(key, outline);
    return outline;
  }
  const { a, b, c, d, p, i } = cornerParams(r, budget);
  const pts: number[] = [];
  const x0 = hw - p, y0 = -hh;
  bezier(pts, x0, y0, x0 + a, y0, x0 + a + b, y0, x0 + a + b + c, y0 + d, 24);
  const ax = x0 + a + b + c, ay = y0 + d;
  const chord = i * Math.SQRT2;
  const offset = Math.sqrt(Math.max(0, r * r - (chord * chord) / 4));
  const cx = ax + i / 2 - (i / chord) * offset;
  const cy = ay + i / 2 + (i / chord) * offset;
  const angle = Math.atan2(ay - cy, ax - cx);
  const extent = 2 * Math.asin(Math.min(1, chord / (2 * r)));
  for (let s = 1; s <= 8; s++) {
    const theta = angle + (extent * s) / 8;
    pts.push(cx + r * Math.cos(theta), cy + r * Math.sin(theta));
  }
  const qx = ax + i, qy = ay + i;
  bezier(pts, qx, qy, qx + d, qy + c, qx + d, qy + b + c, qx + d, qy + a + b + c, 24);

  const withAnchors = [x0, y0, ...pts, hw, -hh + p];
  const count = withAnchors.length / 2;
  const trPts = new Float64Array(count * 2);
  const trNormals = new Float64Array(count * 2);
  for (let k = 0; k < count; k++) {
    const prev = 2 * Math.max(0, k - 1), next = 2 * Math.min(count - 1, k + 1);
    let tdx = withAnchors[next]! - withAnchors[prev]!, tdy = withAnchors[next + 1]! - withAnchors[prev + 1]!;
    if (k === 0) { tdx = 1; tdy = 0; }
    if (k === count - 1) { tdx = 0; tdy = 1; }
    const len = Math.hypot(tdx, tdy) || 1;
    trPts[2 * k] = withAnchors[2 * k]!;
    trPts[2 * k + 1] = withAnchors[2 * k + 1]!;
    trNormals[2 * k] = tdy / len;
    trNormals[2 * k + 1] = -tdx / len;
  }
  const mirror = (mx: boolean, my: boolean): Float64Array => {
    const run = new Float64Array(count * 4);
    const sx = mx ? -1 : 1, sy = my ? -1 : 1;
    for (let k = 0; k < count; k++) {
      run[4 * k] = sx * trPts[2 * k]!;
      run[4 * k + 1] = sy * trPts[2 * k + 1]!;
      run[4 * k + 2] = sx * trNormals[2 * k]!;
      run[4 * k + 3] = sy * trNormals[2 * k + 1]!;
    }
    return run;
  };
  const tr = mirror(false, false), br = mirror(false, true), bl = mirror(true, true), tl = mirror(true, false);
  const poly: string[] = [];
  const push = (run: Float64Array, step: number) => {
    for (let k = step > 0 ? 0 : count - 1; step > 0 ? k < count : k >= 0; k += step) {
      poly.push(`${(run[4 * k]! + hw).toFixed(2)}px ${(run[4 * k + 1]! + hh).toFixed(2)}px`);
    }
  };
  push(tr, 1); push(br, -1); push(bl, 1); push(tl, -1);
  const outline: SquircleOutline = { corners: [tr, br, bl, tl], extent: p, polygon: `polygon(${poly.join(', ')})`, width: w, height: h };
  if (outlineCache.size > 256) outlineCache.delete(outlineCache.keys().next().value!);
  outlineCache.set(key, outline);
  return outline;
}

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Distance signée et normale sortante du squircle (coordonnées centrées). */
function outlineField(px: number, py: number, outline: SquircleOutline): { d: number; nx: number; ny: number } {
  const hw = outline.width / 2, hh = outline.height / 2, p = outline.extent;
  const ax = Math.abs(px), ay = Math.abs(py);
  const qx = ax - (hw - p), qy = ay - (hh - p);
  if (qx > 0 && qy > 0) {
    const run = (px >= 0 ? (py < 0 ? outline.corners[0] : outline.corners[1]) : py < 0 ? outline.corners[3] : outline.corners[2])!;
    if (run.length === 0) {
      const dx = ax - hw, dy = ay - hh, distance = Math.hypot(dx, dy);
      return { d: distance, nx: dx / (distance || 1), ny: dy / (distance || 1) };
    }
    let best2 = Infinity, bx = 0, by = 0, bnx = 0, bny = 0;
    const n = run.length / 4;
    for (let k = 0; k < n - 1; k++) {
      const x1 = run[4 * k]!, y1 = run[4 * k + 1]!;
      const ex = run[4 * k + 4]! - x1, ey = run[4 * k + 5]! - y1;
      const len2 = ex * ex + ey * ey;
      const t = len2 > 1e-12 ? sat(((px - x1) * ex + (py - y1) * ey) / len2) : 0;
      const sx = x1 + ex * t, sy = y1 + ey * t;
      const d2 = (px - sx) ** 2 + (py - sy) ** 2;
      if (d2 < best2) { best2 = d2; bx = sx; by = sy; bnx = run[4 * k + 2]!; bny = run[4 * k + 3]!; }
    }
    const distance = Math.sqrt(best2);
    const delta = distance > 1e-5 ? 1 / distance : 0;
    const dx = px - bx, dy = py - by;
    const direction = dx * bnx + dy * bny >= 0 ? 1 : -1;
    return {
      d: distance * direction,
      nx: distance > 1e-5 ? dx * delta * direction : bnx,
      ny: distance > 1e-5 ? dy * delta * direction : bny,
    };
  }
  if (qx > qy) return { d: qx - p, nx: Math.sign(px) || 1, ny: 0 };
  return { d: qy - p, nx: 0, ny: Math.sign(py) || 1 };
}

function resolveRadius(value: string, w: number, h: number): number {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return 0;
  const r = value.trim().endsWith('%') ? (n / 100) * Math.min(w, h) : n;
  return Math.max(0, Math.min(r, w / 2, h / 2));
}

// --------------------------------------------------------------------------
// Plans : carte de déplacement (champ) + reflets (overlay)
// --------------------------------------------------------------------------

const COS_SPREAD = Math.cos(1.08);
const COS_DIFFUSE = Math.cos(1.08 * 0.65);
const COS_SIDE = Math.cos(0.98);
const pixelScale = (w: number, h: number) => (w * h > 250_000 ? 0.5 : Math.min(Math.max(window.devicePixelRatio || 1, 1), 2));

function renderPlanes(w: number, h: number, radius: number, bezel: number, dark: boolean, tint?: [number, number, number]) {
  try {
    const outline = squircleOutline(w, h, radius);
    const hw = w / 2, hh = h / 2, p = outline.extent;
    const bz = Math.max(1, Math.min(bezel, hw, hh));
    const pad = 2;
    const out = { field: '', overlay: '' };
    for (let pass = 0; pass < 2; pass++) {
      const isField = pass === 0;
      const cw = isField ? w : w + pad * 2, ch = isField ? h : h + pad * 2;
      const scale = pixelScale(cw, ch);
      const width = Math.max(1, Math.round(cw * scale)), height = Math.max(1, Math.round(ch * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { field: '', overlay: '' };
      const img = ctx.createImageData(width, height);
      const data = img.data;
      for (let j = 0; j < height; j++) {
        const py = (j + 0.5) / scale - ch / 2;
        for (let i = 0; i < width; i++) {
          const px = (i + 0.5) / scale - cw / 2;
          const o = (j * width + i) * 4;
          if (isField) {
            const { d, nx, ny } = outlineField(px, py, outline);
            if (d < -(bz + 4)) { data[o] = 128; data[o + 1] = 128; data[o + 2] = 128; data[o + 3] = 255; continue; }
            const depth = sat(-d / bz);
            const edge = 1 - sat(Math.sqrt((2 - depth) * depth));
            data[o] = Math.round(255 * (0.5 - nx * edge * 0.5));
            data[o + 1] = Math.round(255 * (0.5 - ny * edge * 0.5));
            data[o + 2] = 128;
            data[o + 3] = Math.round(255 * sat(0.5 - d));
          } else {
            const qx = Math.abs(px) - (hw - p), qy = Math.abs(py) - (hh - p);
            if (Math.max(qx, qy) - p > pad + 6) continue;
            const { d, nx, ny } = outlineField(px, py, outline);
            const coverage = sat(0.5 - d);
            const directional = Math.pow(sat((Math.abs(ny) - COS_SPREAD) / (1 - COS_SPREAD)), 1.25);
            const diffuseDir = Math.pow(sat((Math.abs(ny) - COS_DIFFUSE) / (1 - COS_DIFFUSE)), 1.25);
            const stroke = sat(d + 0.9 + 0.5) * sat(0.5 - d);
            let specular = directional * stroke;
            specular = specular / (1 + 0.5 * (1 - specular));
            const diffuse = diffuseDir * 0.18 * Math.pow(1 - sat(-d / 4.5), 2) * coverage;
            const highlight = sat(specular * (dark ? 0.82 : 1) + diffuse * (dark ? 0.4 : 1));
            const adjusted = d - 0.5;
            const falloff = 1 - sat(-adjusted / 0.5);
            const ramp = (falloff > 0 ? 1 : 0) * 0.25 + falloff * 0.75;
            const band = ramp * sat(adjusted + 0.5 + 0.5) * sat(-adjusted + 0.5);
            const wx = sat((nx - COS_SIDE) / (1 - COS_SIDE)) * band;
            const wy = sat((-nx - COS_SIDE) / (1 - COS_SIDE)) * band;
            const shade = (wx / (1 + 0.4 * (1 - wx)) + wy / (1 + 0.4 * (1 - wy))) * (dark ? 0.6 : 0.48);
            const alpha = highlight + shade * (1 - highlight);
            if (alpha <= 0.002) continue;
            if (tint) {
              const base = highlight / Math.max(alpha, 1e-5);
              data[o] = Math.round(255 * Math.min(1, base * (0.45 + 0.55 * tint[0])));
              data[o + 1] = Math.round(255 * Math.min(1, base * (0.45 + 0.55 * tint[1])));
              data[o + 2] = Math.round(255 * Math.min(1, base * (0.45 + 0.55 * tint[2])));
            } else {
              data[o] = data[o + 1] = data[o + 2] = Math.round(255 * Math.min(1, ((dark ? 0.82 : 1) * highlight) / Math.max(alpha, 1e-5)));
            }
            data[o + 3] = Math.round(255 * alpha);
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      out[isField ? 'field' : 'overlay'] = canvas.toDataURL('image/png');
    }
    return out;
  } catch {
    return { field: '', overlay: '' };
  }
}

const planeCache = new Map<string, { field: string; overlay: string }>();

function planes(w: number, h: number, radius: number, bezel: number, dark: boolean, tint?: [number, number, number]) {
  const key = `${w}x${h}r${radius}b${bezel}${dark ? 'd' : 'l'}${tint ? tint.join(',') : ''}`;
  let hit = planeCache.get(key);
  if (!hit) {
    hit = renderPlanes(w, h, radius, bezel, dark, tint);
    if (planeCache.size > 64) planeCache.delete(planeCache.keys().next().value!);
    planeCache.set(key, hit);
  }
  return hit;
}

// --------------------------------------------------------------------------
// Filtres SVG partagés (une géométrie identique = un seul <filter>)
// --------------------------------------------------------------------------

let defsHost: SVGSVGElement | null = null;
const filterRefs = new Map<string, { el: SVGFilterElement; count: number }>();

function host(): SVGSVGElement {
  if (defsHost) return defsHost;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.appendChild(svg);
  return (defsHost = svg);
}

function acquireFilter(id: string, markup: string): void {
  const existing = filterRefs.get(id);
  if (existing) { existing.count++; return; }
  const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
  filter.setAttribute('id', id);
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  filter.innerHTML = markup;
  host().appendChild(filter);
  filterRefs.set(id, { el: filter, count: 1 });
}

function releaseFilter(id: string): void {
  const entry = filterRefs.get(id);
  if (entry && --entry.count <= 0) { entry.el.remove(); filterRefs.delete(id); }
}

function filterMarkup(o: {
  w: number; h: number; field: string; material: GlassMaterial; appearance: GlassAppearance;
  refraction: number; dispersion: number; tint?: [number, number, number]; nested: boolean;
}): string {
  const dark = o.appearance === 'dark';
  const spec = o.material === 'regular' ? (dark ? MATERIALS.regular.dark : MATERIALS.regular.light) : null;
  const parts = [`<feImage href="${o.field}" x="0" y="0" width="${o.w}" height="${o.h}" preserveAspectRatio="none" result="field"/>`];
  let base = 'SourceGraphic';
  if (spec) {
    parts.push(
      `<feGaussianBlur in="SourceGraphic" stdDeviation="${MATERIALS.regular.blur}" result="frost"/>`,
      `<feGaussianBlur in="SourceGraphic" stdDeviation="${spec.fillSigma}" result="fill"/>`,
      `<feBlend in="frost" in2="fill" mode="${dark ? 'darken' : 'lighten'}" result="blend"/>`,
      `<feComposite in="blend" in2="frost" operator="arithmetic" k2="${spec.fillOpacity}" k3="${1 - spec.fillOpacity}" result="mix"/>`,
    );
    base = 'mix';
  }
  const s = o.refraction * 2;
  if (o.dispersion > 0) {
    parts.push(
      `<feDisplacementMap in="${base}" in2="field" scale="${s * (1 + o.dispersion)}" xChannelSelector="R" yChannelSelector="G" result="dr"/>`,
      `<feDisplacementMap in="${base}" in2="field" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="dg"/>`,
      `<feDisplacementMap in="${base}" in2="field" scale="${s * (1 - o.dispersion)}" xChannelSelector="R" yChannelSelector="G" result="db"/>`,
      `<feColorMatrix in="dr" type="matrix" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="r"/>`,
      `<feColorMatrix in="dg" type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="g"/>`,
      `<feColorMatrix in="db" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="b"/>`,
      `<feBlend in="r" in2="g" mode="screen" result="rg"/>`,
      `<feBlend in="rg" in2="b" mode="screen" result="refracted"/>`,
    );
  } else {
    parts.push(`<feDisplacementMap in="${base}" in2="field" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="refracted"/>`);
  }
  const table = toneTable(o.material, o.appearance, o.nested);
  parts.push(`<feComponentTransfer in="refracted" result="tone"><feFuncR type="table" tableValues="${table}"/><feFuncG type="table" tableValues="${table}"/><feFuncB type="table" tableValues="${table}"/></feComponentTransfer>`);
  let color = 'tone';
  if (spec) {
    parts.push(`<feColorMatrix in="tone" type="saturate" values="${spec.tone[3]}" result="color"/>`);
    color = 'color';
  }
  if (o.tint) {
    const body = o.material === 'regular' ? 0.78 : 0.68, rest = 1 - body, t = o.tint;
    parts.push(
      `<feColorMatrix in="${color}" type="saturate" values="0" result="luminance"/>`,
      `<feComponentTransfer in="luminance" result="tinted">`,
      `<feFuncR type="linear" slope="${t[0] * rest}" intercept="${t[0] * body}"/>`,
      `<feFuncG type="linear" slope="${t[1] * rest}" intercept="${t[1] * body}"/>`,
      `<feFuncB type="linear" slope="${t[2] * rest}" intercept="${t[2] * body}"/>`,
      `<feFuncA type="linear" slope="${rest}" intercept="${body}"/>`,
      `</feComponentTransfer>`,
    );
    color = 'tinted';
  }
  parts.push(`<feComposite in="${color}" in2="field" operator="in"/>`);
  return parts.join('');
}

// --------------------------------------------------------------------------
// Interaction (appui, glisser élastique, lueur sous le pointeur)
// --------------------------------------------------------------------------

function attachInteraction(element: HTMLElement, motion: () => GlassMotion): () => void {
  const view = element.ownerDocument.defaultView!;
  const saved = { translate: element.style.translate, scale: element.style.scale };
  const tx = new Spring(0, springs.track), ty = new Spring(0, springs.track);
  const press = new Spring(0, springs.press), glow = new Spring(0, springs.glow);
  let pointer: { id: number; x: number; y: number; cx: number; cy: number; clientX: number; clientY: number } | null = null;
  let hovering = false, previous = 0, written = false, glowX = 0, glowY = 0, raf = 0, awake = false;
  const size = () => ({ width: element.offsetWidth || 1, height: element.offsetHeight || 1 });
  const layout = () => {
    const rect = element.getBoundingClientRect();
    return { cx: rect.left + rect.width / 2 - tx.value, cy: rect.top + rect.height / 2 - ty.value, rect, ...size() };
  };
  const light = (x: number, y: number) => {
    const { rect, width, height } = layout();
    glowX = ((x - rect.left) * width) / (rect.width || 1);
    glowY = ((y - rect.top) * height) / (rect.height || 1);
  };
  const set = (spring: Spring, target: number, o: SpringOptions) => { spring.configure(o).target = target; };
  const move = (e: PointerEvent) => { if (pointer && e.pointerId === pointer.id) { pointer.clientX = e.clientX; pointer.clientY = e.clientY; } };
  const release = (e?: PointerEvent) => {
    if (e && (!pointer || e.pointerId !== pointer.id)) return;
    pointer = null;
    view.removeEventListener('pointermove', move);
    view.removeEventListener('pointerup', release);
    view.removeEventListener('pointercancel', release);
    set(press, 0, springs.release); set(tx, 0, springs.release); set(ty, 0, springs.release);
    set(glow, hovering ? 0.35 : 0, springs.glow);
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const { cx, cy } = layout();
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, cx, cy, clientX: e.clientX, clientY: e.clientY };
    light(e.clientX, e.clientY);
    set(press, 1, springs.press); set(glow, 1, springs.press);
    view.addEventListener('pointermove', move);
    view.addEventListener('pointerup', release);
    view.addEventListener('pointercancel', release);
  };
  const hover = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || !view.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    hovering = e.type !== 'pointerleave';
    if (hovering) light(e.clientX, e.clientY);
    if (!pointer) set(glow, hovering ? 0.35 : 0, springs.glow);
  };
  const frame = (now: number): boolean => {
    const dt = previous ? Math.max(0, (now - previous) / 1000) : 1 / 60;
    previous = now;
    const { width, height } = size();
    if (pointer) {
      const { cx, cy } = layout();
      const small = Math.max(width, height) <= 72;
      const ox = small ? pointer.clientX - pointer.x - (cx - pointer.cx) : pointer.clientX - Math.max(cx - width / 2, Math.min(cx + width / 2, pointer.clientX));
      const oy = small ? pointer.clientY - pointer.y - (cy - pointer.cy) : pointer.clientY - Math.max(cy - height / 2, Math.min(cy + height / 2, pointer.clientY));
      const limit = small ? 4 + 0.15 * Math.max(width, height) : Math.min(10, 3 + 0.04 * Math.max(width, height));
      tx.target = rubberBand(ox, limit);
      ty.target = rubberBand(oy, limit);
      light(pointer.clientX, pointer.clientY);
    }
    for (const s of [tx, ty, press, glow]) s.step(dt);
    const elastic = motion() === 'full';
    const grow = elastic ? Math.min(0.16, 8 / Math.max(width, height)) * press.value : 0;
    const cap = Math.max(width, height) <= 72 ? 0.2 : 0.12;
    const ex = elastic ? Math.min(cap, (0.5 * Math.abs(tx.value)) / width + 0.00007 * Math.abs(tx.velocity)) : 0;
    const ey = elastic ? Math.min(cap, (0.5 * Math.abs(ty.value)) / height + 0.00007 * Math.abs(ty.velocity)) : 0;
    const sx = ((1 + grow) * (1 + ex)) / Math.sqrt(1 + ey), sy = ((1 + grow) * (1 + ey)) / Math.sqrt(1 + ex);
    const moved = elastic && (Math.abs(tx.value) > 0.01 || Math.abs(ty.value) > 0.01);
    const scaled = Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4;
    if (moved || scaled || glow.value > 0.001 || pointer) {
      written = true;
      element.style.translate = moved ? `${tx.value.toFixed(3)}px ${ty.value.toFixed(3)}px` : saved.translate;
      element.style.scale = scaled ? `${sx.toFixed(5)} ${sy.toFixed(5)}` : saved.scale;
      element.style.setProperty('--lg-glow', glow.value.toFixed(4));
      element.style.setProperty('--lg-glow-x', `${glowX.toFixed(2)}px`);
      element.style.setProperty('--lg-glow-y', `${glowY.toFixed(2)}px`);
      element.style.setProperty('--lg-glow-size', `${Math.max(36, Math.min(180, Math.max(width, height) * 0.9)).toFixed(1)}px`);
    } else if (written) {
      written = false;
      element.style.translate = saved.translate;
      element.style.scale = saved.scale;
      for (const n of ['--lg-glow', '--lg-glow-x', '--lg-glow-y', '--lg-glow-size']) element.style.removeProperty(n);
    }
    const active = Boolean(pointer) || [tx, ty, press, glow].some((s) => !s.settled);
    if (!active) previous = 0;
    return active;
  };
  const loop = (now: number) => { if (frame(now)) raf = view.requestAnimationFrame(loop); else awake = false; };
  const wake = () => { if (!awake) { awake = true; raf = view.requestAnimationFrame(loop); } };
  const events: [string, EventListener][] = [
    ['pointerdown', down as EventListener], ['pointerenter', hover as EventListener], ['pointermove', hover as EventListener],
    ['pointerleave', hover as EventListener], ['pointerdown', wake], ['pointerenter', wake],
  ];
  events.forEach(([t, f]) => element.addEventListener(t, f));
  return () => {
    release();
    view.cancelAnimationFrame(raf);
    events.forEach(([t, f]) => element.removeEventListener(t, f));
    element.style.translate = saved.translate;
    element.style.scale = saved.scale;
  };
}

// --------------------------------------------------------------------------
// Application à un élément
// --------------------------------------------------------------------------

const layerBase = 'position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;';

/** Pose le verre sur `element` (qui doit avoir un border-radius). Renvoie une fonction de nettoyage. */
export function applyLiquidGlass(element: HTMLElement, options: LiquidGlassOptions = {}): () => void {
  const {
    material = 'clear', appearance = 'light', refraction, bezel, blur = 1, saturation = 1.2,
    brightness = 1.05, dispersion = 0, fallbackBlur = 10, mode: requested = 'auto', interactive = false, motion, tint,
  } = options;
  const dark = appearance === 'dark';
  const tintRGB = tintChannels(tint);
  const mode = requested === 'auto' ? detectMode() : requested;
  const engine = detectEngine();
  const nested = Boolean(element.parentElement?.closest('[data-liquid-glass-actif]'));
  const amount = refraction ?? (nested ? 8 : 18);
  const spec = material === 'regular' ? (dark ? MATERIALS.regular.dark : MATERIALS.regular.light) : null;

  element.dataset.liquidGlassActif = mode;
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative';
  element.style.isolation = 'isolate';

  const lens = document.createElement('span');
  const overlay = document.createElement('span');
  const fill = document.createElement('span');
  const glowLayer = document.createElement('span');
  for (const s of [lens, overlay, fill, glowLayer]) s.setAttribute('aria-hidden', 'true');
  lens.style.cssText = layerBase;
  overlay.style.cssText = 'position:absolute;inset:-2px;z-index:-1;pointer-events:none;background-size:100% 100%;background-repeat:no-repeat;';
  fill.style.cssText = layerBase;
  glowLayer.style.cssText = layerBase;
  element.prepend(lens, overlay, fill, ...(interactive ? [glowLayer] : []));
  if (interactive) {
    glowLayer.style.setProperty('--lg-glow-color', dark ? 'rgb(255 255 255 / 0.16)' : 'rgb(255 255 255 / 0.3)');
    glowLayer.style.backgroundImage =
      'radial-gradient(var(--lg-glow-size, 64px) circle at var(--lg-glow-x, 50%) var(--lg-glow-y, 50%), color-mix(in srgb, var(--lg-glow-color) calc(var(--lg-glow, 0) * 100%), transparent), transparent 65%)';
  }

  let held: string | null = null;
  const cssTone = `saturate(${saturation}) brightness(${dark ? brightness * 0.88 : brightness})`;
  const engineBlur = engine === 'webkit' ? Math.min(fallbackBlur, 16) : fallbackBlur;

  const build = () => {
    const w = Math.round(element.offsetWidth), h = Math.round(element.offsetHeight);
    if (w < 2 || h < 2) return;
    const radius = Math.round(resolveRadius(getComputedStyle(element).borderTopLeftRadius, w, h));
    const bz = Math.round(bezel ?? Math.min(32, Math.min(w, h) / 2));
    const outline = squircleOutline(w, h, radius);
    const p = planes(w, h, radius, bz, dark, tintRGB);
    overlay.style.backgroundImage = p.overlay ? `url(${p.overlay})` : '';
    lens.style.clipPath = outline.polygon;
    let backdrop: string;
    let refracting = false;
    if (mode === 'refract' && p.field) {
      const id = `lgf${w}x${h}r${radius}b${bz}f${Math.round(amount * 10)}${dark ? 'd' : 'l'}${material === 'regular' ? 'R' : 'C'}${tint ?? ''}p${Math.round(dispersion * 100)}${nested ? 'n' : ''}`.replace(/[^a-zA-Z0-9-]/g, '');
      if (held !== id) {
        acquireFilter(id, filterMarkup({ w, h, field: p.field, material, appearance, refraction: amount, dispersion, tint: tintRGB, nested }));
        if (held) releaseFilter(held);
        held = id;
      }
      backdrop = `url(#${id})${blur > 0 ? ` blur(${blur}px)` : ''}`;
      refracting = true;
    } else {
      if (held) { releaseFilter(held); held = null; }
      backdrop = material === 'regular' ? `blur(${Math.max(2, engineBlur * 0.5)}px) ${cssTone}` : `blur(${engineBlur}px) ${cssTone}`;
    }
    lens.style.backdropFilter = backdrop;
    lens.style.setProperty('-webkit-backdrop-filter', backdrop);
    // Voile de secours (sans réfraction) ou voile sombre.
    let veil = '';
    if (!refracting && (spec || dark)) {
      veil = spec
        ? tintRGB
          ? `rgb(${tintRGB.map((c) => Math.round(c * 255)).join(' ')} / ${spec.fillOpacity})`
          : dark ? `rgb(16 16 18 / ${spec.fillOpacity})` : `rgb(255 255 255 / ${spec.fillOpacity})`
        : 'rgb(8 8 10 / 0.16)';
    } else if (refracting && material === 'clear' && dark) veil = 'rgb(8 8 10 / 0.08)';
    fill.style.backgroundColor = veil;
    element.dataset.liquidGlassActif = refracting ? 'refract' : 'frost';
  };

  let raf = 0;
  const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; build(); }); });
  build();
  ro.observe(element);
  const detach = interactive ? attachInteraction(element, () => resolveMotion(motion)) : null;

  return () => {
    ro.disconnect();
    cancelAnimationFrame(raf);
    detach?.();
    if (held) releaseFilter(held);
    lens.remove(); overlay.remove(); fill.remove(); glowLayer.remove();
    delete element.dataset.liquidGlassActif;
  };
}

/** Active tous les éléments [data-liquid-glass] de la page (options en JSON dans l'attribut). */
export function initLiquidGlass(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-liquid-glass]').forEach((el) => {
    if (el.dataset.liquidGlassActif) return;
    let options: LiquidGlassOptions = {};
    try { options = JSON.parse(el.dataset.liquidGlass || '{}'); } catch { /* options par défaut */ }
    applyLiquidGlass(el, options);
  });
}
