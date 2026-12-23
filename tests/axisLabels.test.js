import { placeAxisLabels } from '../src/utils/axisLabels';

const xs = (labels, width = 300) => placeAxisLabels(labels, width).map((l) => l.x);

describe('placeAxisLabels', () => {
  it('leaves labels that already fit where they are', () => {
    expect(xs([{ text: '2024', x: 100 }, { text: '2025', x: 200 }])).toEqual([100, 200]);
  });

  it('moves labels centred on either edge fully inside the chart', () => {
    const [first, last] = xs([{ text: '2026', x: 0 }, { text: '2027', x: 300 }]);
    expect(first).toBeCloseTo(14.96);
    expect(last).toBeCloseTo(285.04);
  });

  it('separates neighbouring years at the left edge', () => {
    const [a, b] = xs([{ text: '2025', x: 0 }, { text: '2026', x: 27 }]);
    expect(a).toBeCloseTo(14.96);
    expect(b - a).toBeCloseTo(31.92);
  });

  it('separates neighbouring years at the right edge', () => {
    const [a, b] = xs([{ text: '2026', x: 273 }, { text: '2027', x: 300 }]);
    expect(b).toBeCloseTo(285.04);
    expect(b - a).toBeCloseTo(31.92);
  });

  it('handles a chart with no labels', () => {
    expect(placeAxisLabels([], 300)).toEqual([]);
  });
});

it('fits twelve month labels inside the chart', () => {
  const months = Array.from({ length: 12 }, (_, i) => ({ text: 'May', x: 9.75 + i * 25.5 }));
  const placed = xs(months);
  expect(placed[0]).toBeGreaterThanOrEqual(11.2);
  expect(placed[11]).toBeLessThanOrEqual(288.8);
});
