import { describe, it, expect } from 'vitest';
import { applyCurve, temperatureGains, toneCurve } from '../lib/tone';
import { straightenScale } from '../lib/straighten';

describe('toneCurve', () => {
  it('changes nothing at zero', () => {
    const curve = toneCurve(0, 0);
    curve.forEach((v, i) => expect(v).toBeCloseTo(i / (curve.length - 1), 10));
  });

  it('keeps black and white, and never reverses tones', () => {
    for (const [s, h] of [[100, 100], [-100, -100], [100, -100], [-100, 100]]) {
      const curve = toneCurve(s, h);
      expect(curve[0]).toBe(0);
      expect(curve[curve.length - 1]).toBe(1);
      for (let i = 1; i < curve.length; i++) expect(curve[i]).toBeGreaterThanOrEqual(curve[i - 1]);
    }
  });

  it('moves shadows around a third and highlights around two thirds', () => {
    expect(applyCurve(1 / 3, toneCurve(100, 0)) - 1 / 3).toBeCloseTo(0.14, 2);
    expect(applyCurve(2 / 3, toneCurve(0, 100)) - 2 / 3).toBeCloseTo(0.14, 2);
    expect(applyCurve(2 / 3, toneCurve(0, -100)) - 2 / 3).toBeCloseTo(-0.14, 2);
    expect(applyCurve(0.9, toneCurve(100, 0)) - 0.9).toBeLessThan(0.01);
  });
});

describe('temperatureGains', () => {
  it('warms by raising red and lowering blue, and cools the other way', () => {
    expect(temperatureGains(0)).toEqual([1, 1, 1]);
    const [r, g, b] = temperatureGains(100);
    expect(r).toBeGreaterThan(1);
    expect(g).toBe(1);
    expect(b).toBeLessThan(1);
    expect(temperatureGains(-100)).toEqual([b, 1, r]);
  });
});

describe('straightenScale', () => {
  it('zooms just enough that a turned image still fills its frame', () => {
    expect(straightenScale(0, 1200, 800)).toBe(1);
    expect(straightenScale(45, 100, 100)).toBeCloseTo(Math.SQRT2, 10);
    const t = (10 * Math.PI) / 180;
    expect(straightenScale(10, 2000, 1000)).toBeCloseTo(Math.cos(t) + 2 * Math.sin(t), 10);
    expect(straightenScale(-10, 1000, 2000)).toBeCloseTo(straightenScale(10, 2000, 1000), 10);
  });
});
