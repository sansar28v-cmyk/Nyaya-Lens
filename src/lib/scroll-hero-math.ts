// Pure math for the bowl-glow scroll hero (kept DOM-free so it can be unit-tested).
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;

/** Scroll keys fitted to the reference motion: q = scrollY / innerHeight. */
const Q = [0, 0.03, 0.08, 0.18, 0.4, 0.66, 0.87, 1.15, 1.43, 1.8];
const TIP = [0.3, 0.45, 0.65, 0.8, 0.95, 1.05, 1.05, 1.1, 1.3, 2.4];
const HALF = [0.34, 0.38, 0.38, 0.38, 0.38, 0.46, 0.66, 0.9, 1.6, 3.0];
const SOFT = [0.22, 0.26, 0.22, 0.22, 0.19, 0.16, 0.13, 0.1, 0.1, 0.1];

function interp(arr: number[], q: number) {
  if (q <= Q[0]) return arr[0];
  if (q >= Q[Q.length - 1]) return arr[arr.length - 1];
  let i = 0;
  while (q > Q[i + 1]) i++;
  return mix(arr[i], arr[i + 1], (q - Q[i]) / (Q[i + 1] - Q[i]));
}
export const bowlParams = (q: number) => ({ tip: interp(TIP, q), half: interp(HALF, q), soft: interp(SOFT, q) });

export const RND = 0.25;
const N = 48;

/** Bowl edge as a polyline: CX = half·aspect·(1 − yy/tip)^0.72, CY = yy. */
export function bowlPolyline(tip: number, half: number, aspect: number) {
  const xs = new Float64Array(N); const ys = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const yy = -0.3 + ((tip + 0.3) * k) / (N - 1);
    xs[k] = half * aspect * Math.pow(Math.max(0, 1 - yy / tip), 0.72);
    ys[k] = yy;
  }
  return { xs, ys };
}

/** 0 (outside / white) … 1 (core). Exact distance to the nearest SEGMENT, signed, then inflated by RND. */
export function bowlField(px: number, py: number, line: { xs: Float64Array; ys: Float64Array }, tip: number, half: number, aspect: number, soft: number) {
  let best = Infinity;
  for (let k = 1; k < N; k++) {
    const ax = line.xs[k - 1], ay = line.ys[k - 1], bx = line.xs[k], by = line.ys[k];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const u = len2 === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / len2);
    const ex = px - (ax + dx * u), ey = py - (ay + dy * u);
    const d = ex * ex + ey * ey;
    if (d < best) best = d;
  }
  best = Math.sqrt(best);
  const inside = py < tip && px < half * aspect * Math.pow(1 - py / tip, 0.72);
  const sd = (inside ? -best : best) - RND;
  return 1 - smooth((sd + soft) / (2 * soft));
}

export type RGB = [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const lerpRGB = (a: RGB, b: RGB, u: number): RGB => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];

export function bowlColor(g: number, outside: RGB, rim: RGB, core: RGB): RGB {
  if (g < 0.38) return lerpRGB(outside, rim, smooth(g / 0.38));
  return lerpRGB(rim, core, smooth((g - 0.38) / 0.62));
}

/** Per-letter reveal state. stage 0: ghost→(fade+blur) · 1: ghost→accent · 2: accent→final. */
export function letterState(t: number) {
  if (t <= 0) return { opacity: 0, blur: 8, stage: 0, u: 0 };
  if (t < 0.35) { const u = t / 0.35; return { opacity: u, blur: 8 - 6.5 * u, stage: 0, u: 0 }; }
  if (t < 0.7) { const u = (t - 0.35) / 0.35; return { opacity: 1, blur: 1.5 * (1 - u), stage: 1, u }; }
  return { opacity: 1, blur: 0, stage: 2, u: (t - 0.7) / 0.3 };
}
export const letterT = (p: number, spread: number, i: number, n: number) => clamp((p * (1 + spread) - i / n) / spread);
