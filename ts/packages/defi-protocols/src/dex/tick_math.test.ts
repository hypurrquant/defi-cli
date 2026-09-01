import { describe, it, expect } from "vitest";
import {
  pctToTickDelta,
  alignTickDown,
  alignTickUp,
  rangeToTicks,
} from "./tick_math.js";

describe("pctToTickDelta", () => {
  it("returns 0 for 0%", () => {
    expect(pctToTickDelta(0)).toBe(0);
  });

  it("returns ~953 for +10% (ln(1.10)/ln(1.0001))", () => {
    // Math.log(1.10) / Math.log(1.0001) ≈ 953.10
    expect(pctToTickDelta(10)).toBe(953);
  });

  it("returns ~100 for +1%", () => {
    // Math.log(1.01) / Math.log(1.0001) ≈ 99.503
    expect(pctToTickDelta(1)).toBe(100);
  });

  it("is negative for negative pct", () => {
    // Math.log(1 - 0.10) / Math.log(1.0001) ≈ -1054
    expect(pctToTickDelta(-10)).toBeLessThan(0);
  });

  it("is monotonically increasing in pct", () => {
    expect(pctToTickDelta(1)).toBeLessThan(pctToTickDelta(5));
    expect(pctToTickDelta(5)).toBeLessThan(pctToTickDelta(10));
  });
});

describe("alignTickDown", () => {
  it("aligns positive tick down to spacing multiple", () => {
    expect(alignTickDown(195, 60)).toBe(180);
  });

  it("returns tick when already aligned", () => {
    expect(alignTickDown(180, 60)).toBe(180);
  });

  it("aligns 0 to 0", () => {
    expect(alignTickDown(0, 60)).toBe(0);
  });

  it("rounds toward -infinity for negative ticks (floor semantics)", () => {
    // floor(-195/60) = floor(-3.25) = -4, * 60 = -240
    expect(alignTickDown(-195, 60)).toBe(-240);
  });

  it("respects tickSpacing of 1 (no-op)", () => {
    expect(alignTickDown(12345, 1)).toBe(12345);
  });
});

describe("alignTickUp", () => {
  it("aligns positive tick up to spacing multiple", () => {
    expect(alignTickUp(195, 60)).toBe(240);
  });

  it("returns tick when already aligned", () => {
    expect(alignTickUp(180, 60)).toBe(180);
  });

  it("aligns 0 to 0", () => {
    expect(alignTickUp(0, 60)).toBe(0);
  });

  it("rounds toward +infinity for negative ticks (ceil semantics)", () => {
    // ceil(-195/60) = ceil(-3.25) = -3, * 60 = -180
    expect(alignTickUp(-195, 60)).toBe(-180);
  });
});

describe("rangeToTicks", () => {
  it("returns symmetric range around currentTick when aligned", () => {
    // delta for 10% ≈ 953, spacing 60
    // lower: floor((0 - 953)/60)*60 = floor(-15.88)*60 = -16*60 = -960
    // upper: ceil((0 + 953)/60)*60 = ceil(15.88)*60 = 16*60 = 960
    const r = rangeToTicks(0, 10, 60);
    expect(r.tickLower).toBe(-960);
    expect(r.tickUpper).toBe(960);
  });

  it("tickLower <= currentTick <= tickUpper (for positive pct)", () => {
    const tick = 12345;
    const r = rangeToTicks(tick, 5, 60);
    expect(r.tickLower).toBeLessThanOrEqual(tick);
    expect(r.tickUpper).toBeGreaterThanOrEqual(tick);
  });

  it("both bounds are multiples of tickSpacing", () => {
    const r = rangeToTicks(12345, 5, 60);
    expect(r.tickLower % 60).toBe(0);
    expect(r.tickUpper % 60).toBe(0);
  });

  it("wider pct -> wider range", () => {
    const narrow = rangeToTicks(0, 1, 60);
    const wide = rangeToTicks(0, 10, 60);
    expect(wide.tickUpper - wide.tickLower).toBeGreaterThan(
      narrow.tickUpper - narrow.tickLower,
    );
  });

  it("works with tickSpacing of 1", () => {
    const r = rangeToTicks(100, 1, 1);
    expect(r.tickUpper - r.tickLower).toBeGreaterThan(0);
  });
});
