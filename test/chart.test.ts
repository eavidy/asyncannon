import { renderToString } from "chartist/server";
import { expect, test } from "vitest";
import { renderChart, type BarSeries, seriesColor } from "../lib/reporter/SvgReporter/chart.ts";

test("clips latency segments at the stage minimum and escapes labels in standalone SVG", () => {
  const bar: BarSeries = {
    name: "A < B",
    type: "bar",
    stack: "a",
    barMaxWidth: 16,
    itemStyle: { color: "#123abc" },
    label: { show: true, formatter: () => "8" },
    data: [4, null],
  };
  const svg = renderToString(
    renderChart(
      { left: 100, top: 30, width: 360, height: 100 },
      { type: "value", min: 5, max: 10 },
      { type: "category", data: ["A < B", "missing"] },
      [{ ...bar, label: { ...bar.label, show: false } }, bar],
    ),
  );
  expect(svg).toContain("A &lt; B");
  expect(svg).toContain("missing");
  expect(svg).toContain(">8</text>");
  // Only the interval from 5 to 8 is visible; the first segment and null row draw no bar.
  const bars = svg.match(/<rect\b[^>]*fill="#123abc"[^>]*>/g) ?? [];
  expect(bars).toHaveLength(1);
  expect(bars[0]).toContain('width="216"');
});

test("keeps CPU stair steps and stage markers on a continuous time axis", () => {
  const svg = renderToString(
    renderChart({ left: 80, top: 20, width: 600, height: 200 }, { type: "value", min: 0 }, { type: "value", min: 0 }, [
      {
        name: "timer",
        type: "line",
        step: "end",
        showSymbol: false,
        lineStyle: { color: "#123abc", type: "dashed", width: 1 },
        data: [
          [0, 1],
          [0.25, 1],
          [0.25, 2],
          [1, 2],
        ],
        boundaries: [0.25],
      },
    ]),
  );
  expect(svg).toMatch(/<path d="M[^"]+H[^"]+V[^"]+"/);
  expect(svg).toContain('stroke-dasharray="4 4"');
  expect(svg).not.toMatch(/NaN|Infinity|foreignObject/);
});

test("uses Chartist defaults in standalone SVG without changing chart dimensions or label size", () => {
  const color = seriesColor(0);
  expect(color).toBe("#d70206");
  expect(seriesColor(1)).toBe("#f05b4f");
  const svg = renderToString(
    renderChart(
      { left: 100, top: 30, width: 360, height: 100 },
      { type: "value", min: 0, max: 10 },
      { type: "category", data: ["A"] },
      [
        {
          type: "bar",
          name: "A",
          barMaxWidth: 16,
          itemStyle: { color },
          label: { show: false, formatter: () => "" },
          data: [8],
        },
      ],
    ),
  );
  expect(svg).toMatch(/<svg[^>]*width="414"[^>]*height="122"/);
  expect(svg).toMatch(/<text[^>]*font-size="10px"/);
  expect(svg).toMatch(/<line[^>]*stroke="rgb\(0, 0, 0\)"[^>]*stroke-opacity="0.2"[^>]*>/);
  expect(svg).toContain('fill="#d70206"');
  expect(svg).not.toMatch(/#dbe3ed|#64748b|hsl\(/);
});
