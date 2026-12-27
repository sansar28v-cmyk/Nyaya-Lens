import { describe, expect, it } from "vitest";
import { bowlColor, bowlField, bowlParams, bowlPolyline, hex, letterState, letterT } from "@/lib/scroll-hero-math";

describe("bowl scroll table", () => {
  it("matches the keyed values", () => {
    expect(bowlParams(0)).toEqual({ tip: 0.3, half: 0.34, soft: 0.22 });
    const k = bowlParams(0.66); expect(k.tip).toBeCloseTo(1.05); expect(k.half).toBeCloseTo(0.46); expect(k.soft).toBeCloseTo(0.16);
    expect(bowlParams(1.8).half).toBe(3); expect(bowlParams(9).tip).toBe(2.4);
  });
  it("interpolates linearly between keys", () => { expect(bowlParams(0.015).tip).toBeCloseTo(0.375); });
});
describe("bowl field", () => {
  const aspect = 1.6, { tip, half, soft } = bowlParams(0);
  const line = bowlPolyline(tip, half, aspect);
  it("is solid inside, white far outside, and softer below the rounded bottom", () => {
    expect(bowlField(0, 0.05, line, tip, half, aspect, soft)).toBeCloseTo(1, 2);
    expect(bowlField(1.5, 0.9, line, tip, half, aspect, soft)).toBeLessThan(0.01);
    const mid = bowlField(0, 0.55, line, tip, half, aspect, soft);
    expect(mid).toBeGreaterThan(0.1); expect(mid).toBeLessThan(0.95);
  });
  it("floods the whole screen by q≈1.8", () => {
    const p = bowlParams(1.8), l = bowlPolyline(p.tip, p.half, aspect);
    for (const [x, y] of [[0, 1], [aspect / 2, 1], [aspect / 2, 0.5], [0, 0]]) expect(bowlField(x, y, l, p.tip, p.half, aspect, p.soft)).toBeGreaterThan(0.99);
  });
  it("colours: white outside → core inside", () => {
    const [o, r, c] = [hex("#ffffff"), hex("#FBE3D3"), hex("#F4B08F")];
    expect(bowlColor(0, o, r, c)).toEqual(o);
    expect(bowlColor(1, o, r, c).map(Math.round)).toEqual(c);
  });
});
describe("letter reveal", () => {
  it("states follow the table", () => {
    expect(letterState(0)).toMatchObject({ opacity: 0, blur: 8 });
    expect(letterState(0.35)).toMatchObject({ opacity: 1, stage: 1 });
    expect(letterState(0.7)).toMatchObject({ stage: 2, blur: 0 });
    expect(letterState(1).u).toBeCloseTo(1);
  });
  it("earlier letters finish first", () => { expect(letterT(0.5, 0.35, 0, 10)).toBeGreaterThan(letterT(0.5, 0.35, 9, 10)); });
});
