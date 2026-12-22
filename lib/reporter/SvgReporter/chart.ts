import { readFileSync } from "node:fs";
import { fixedScaleAxis, lineChartConfig, node, type Layer, type SceneNode } from "chartist";
import { applyStyles, toScene } from "chartist/server";
import type { Rect } from "./layout.ts";

const numberFormatters = new Map<number, Intl.NumberFormat>();

export function format(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  let formatter = numberFormatters.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: digits });
    numberFormatters.set(digits, formatter);
  }
  return formatter.format(value);
}

type CategoryAxis = { type: "category"; data: string[]; axisLabel?: { width?: number } };
type ValueAxis = {
  type: "value";
  min: number;
  max?: number;
  name?: string;
  axisLabel?: { formatter?: ((value: number) => string) | string };
};
export type Axis = CategoryAxis | ValueAxis;
export type BarSeries = {
  name: string;
  type: "bar";
  stack?: string;
  barMaxWidth: number;
  itemStyle: { color: string; opacity?: number };
  label: { show: boolean; formatter: () => string };
  data: (number | null)[];
};
export type LineSeries = {
  name: string;
  type: "line";
  step?: "end";
  showSymbol: boolean;
  lineStyle: { color: string; type?: "dashed"; width?: number };
  data: (number | null)[][];
  boundaries: number[];
};
export type Series = BarSeries | LineSeries;

const AXIS_LEFT = 54;
const AXIS_BOTTOM = 22;

// Split alpha from the paint for SVG 1.1 renderers that do not support rgba().
function svgPaint(property: "fill" | "stroke", value: string) {
  const rgba = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/.exec(value);
  return rgba
    ? `${property}: rgb(${rgba.slice(1, 4).join(", ")}); ${property}-opacity: ${rgba[4]};`
    : `${property}: ${value};`;
}

let axisStyles: string | undefined;
function chartistAxisStyles() {
  if (axisStyles === undefined) {
    const css = readFileSync(new URL(import.meta.resolve("chartist/styles.css")), "utf8");
    const sample = node("svg").append(node("line").addClass("ct-grid")).append(node("text").addClass("ct-label"));
    const [grid, label] = applyStyles(sample, css).children;
    axisStyles = `
.ct-grid { ${svgPaint("stroke", String(grid.attrs.stroke ?? "currentColor"))} stroke-width: ${grid.attrs["stroke-width"] ?? 1}; stroke-dasharray: ${grid.attrs["stroke-dasharray"] ?? "none"}; }
.ct-label { ${svgPaint("fill", String(label.attrs.fill ?? "currentColor"))} font-size: 10px; }
`;
  }
  return axisStyles;
}

/** Assign a stable series color for the chart marks, legend and tables. */
export function seriesColor(index: number): string {
  // Step by the golden angle to spread successive colors across the hue wheel.
  const hue = (215 + index * 137.508) % 360;
  const saturation = 0.72;
  const lightness = 0.28;
  const amplitude = saturation * lightness;
  // Convert HSL to hex for standalone SVG renderers without HSL support.
  const rgb = [0, 8, 4].map((offset) => {
    const sector = (offset + hue / 30) % 12;
    const channel = lightness - amplitude * Math.max(-1, Math.min(sector - 3, 9 - sector, 1));
    return Math.round(channel * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${rgb.join("")}`;
}

function label(text: string, x: number, y: number, anchor = "middle"): SceneNode[] {
  return text.split("\n").map((line, i) =>
    node("text", { x, y: y + i * 12, "text-anchor": anchor, "font-size": 10 })
      .addClass("ct-label")
      .text(line),
  );
}

function maxValue(axis: ValueAxis, dimension: "x" | "y", series: Series[], horizontal: boolean) {
  if (axis.max !== undefined) return axis.max;
  let high = axis.min;
  const totals = new Map<string, number>();
  for (const item of series) {
    if (item.type === "line") {
      for (const point of item.data) {
        const value = point[dimension === "x" ? 0 : 1];
        if (value != null && Number.isFinite(value)) high = Math.max(high, value);
      }
    } else if ((dimension === "x") === horizontal) {
      item.data.forEach((value, index) => {
        if (value == null || !Number.isFinite(value)) return;
        const key = JSON.stringify([item.stack ?? item.name, index]);
        const total = (item.stack ? (totals.get(key) ?? 0) : 0) + value;
        totals.set(key, total);
        high = Math.max(high, total);
      });
    }
  }
  if (dimension === "x" && !horizontal) {
    for (const item of series)
      if (item.type === "line") for (const boundary of item.boundaries) high = Math.max(high, boundary);
  }
  if (high <= axis.min) return axis.min + 1;
  return dimension === "y" && series.some((item) => item.type === "bar") ? high * 1.15 : high;
}

function axisOptions(axis: Axis, dimension: "x" | "y", high: number, compact: boolean) {
  const isCategory = axis.type === "category";
  return {
    type: fixedScaleAxis(),
    low: isCategory ? 0 : axis.min,
    high,
    divisor: compact ? 4 : 6,
    offset: dimension === "x" ? AXIS_BOTTOM : AXIS_LEFT,
    showGrid: !isCategory,
    showLabel: !isCategory,
    labelInterpolationFnc(value: string | number) {
      const formatter = axis.axisLabel && "formatter" in axis.axisLabel ? axis.axisLabel.formatter : undefined;
      return typeof formatter === "function"
        ? formatter(Number(value))
        : typeof formatter === "string"
          ? formatter.replace("{value}", format(Number(value), 3))
          : format(Number(value), 3);
    },
  };
}

function categoryName(value: string, width: number) {
  const max = Math.max(3, Math.floor(width / 6));
  return value.length > max ? value.slice(0, max - 1) + "…" : value;
}

export function renderChart(rect: Rect, xAxis: Axis, yAxis: Axis, series: Series[]): SceneNode {
  const horizontal = yAxis.type === "category";
  const xHigh = xAxis.type === "category" ? Math.max(xAxis.data.length, 1) : maxValue(xAxis, "x", series, horizontal);
  const yHigh = yAxis.type === "category" ? Math.max(yAxis.data.length, 1) : maxValue(yAxis, "y", series, horizontal);
  const plot: Layer = {
    type: "benchmark",
    coordinates: ["cartesian"],
    compose({ area, axes }) {
      const x = (value: number) => area.x1 + axes.x!.project(value);
      const y = (value: number) => area.y1 - axes.y!.project(value);
      const layers: SceneNode[] = [];
      const annotations: SceneNode[] = [];

      if (xAxis.type === "category") {
        xAxis.data.forEach((name, i) => {
          const title = categoryName(name, xAxis.axisLabel?.width ?? rect.width / xHigh);
          annotations.push(...label(title, x(i + 0.5), area.y1 + 16));
        });
      }
      if (yAxis.type === "category") {
        yAxis.data.forEach((name, i) => {
          const title = categoryName(name, yAxis.axisLabel?.width ?? 80);
          annotations.push(...label(title, area.x1 - 8, y(yHigh - i - 0.5) + 3, "end"));
        });
      } else if (yAxis.name) {
        annotations.push(...label(yAxis.name, area.x1, area.y2 - 8, "start"));
      }

      const stacks = new Map<string, number>();
      for (const item of series) {
        if (item.type === "line") {
          const { color, type, width } = item.lineStyle;
          for (const boundary of item.boundaries) {
            const px = x(boundary);
            layers.push(
              node("line", {
                x1: px,
                y1: area.y2,
                x2: px,
                y2: area.y1,
                stroke: color,
                "stroke-dasharray": "4 4",
                "stroke-opacity": 0.55,
              }),
            );
          }
          const path: string[] = [];
          let previousY: number | undefined;
          for (const [xx, yy] of item.data) {
            if (xx == null || yy == null || !Number.isFinite(xx) || !Number.isFinite(yy)) {
              previousY = undefined;
              continue;
            }
            const px = x(xx);
            const py = y(yy);
            if (previousY === undefined) path.push(`M${px} ${py}`);
            else if (item.step) path.push(`H${px}V${py}`);
            else path.push(`L${px} ${py}`);
            previousY = py;
            if (item.showSymbol) annotations.push(node("circle", { cx: px, cy: py, r: 2, fill: color }));
          }
          if (path.length)
            layers.push(
              node("path", {
                d: path.join(" "),
                fill: "none",
                stroke: color,
                "stroke-width": width ?? 2,
                "stroke-dasharray": type === "dashed" ? "4 3" : undefined,
              }),
            );
          continue;
        }

        const thickness = Math.max(
          1,
          Math.min(item.barMaxWidth, (horizontal ? area.height / yHigh : area.width / xHigh) * 0.68),
        );
        const origin = horizontal && xAxis.type === "value" ? xAxis.min : 0;
        item.data.forEach((value, index) => {
          if (value == null || !Number.isFinite(value)) return;
          const key = JSON.stringify([item.stack, index]);
          const from = item.stack ? (stacks.get(key) ?? 0) : 0;
          const to = from + value;
          if (item.stack) stacks.set(key, to);
          if (to < origin) return;
          const { color, opacity } = item.itemStyle;
          const x0 = horizontal ? x(Math.max(origin, from)) : x(index + 0.5) - thickness / 2;
          const y0 = horizontal ? y(yHigh - index - 0.5) - thickness / 2 : y(to);
          const w = horizontal ? x(to) - x0 : thickness;
          const h = horizontal ? thickness : y(from) - y0;
          if (w > 0 && h > 0)
            layers.push(
              node("rect", {
                x: x0,
                y: y0,
                width: w,
                height: h,
                fill: color,
                "fill-opacity": opacity,
              }),
            );
          if (item.label.show) {
            const text = item.label.formatter();
            annotations.push(
              ...label(
                text,
                horizontal ? x(to) + 6 : x(index + 0.5),
                horizontal ? y(yHigh - index - 0.5) + 3 : y(to) - 5 - 12 * (text.split("\n").length - 1),
                horizontal ? "start" : "middle",
              ),
            );
          }
        });
      }
      return [...layers, ...annotations];
    },
  };

  const config = lineChartConfig(
    { series: [] },
    {
      chartPadding: 0,
      axisX: axisOptions(xAxis, "x", xHigh, rect.width < 600),
      axisY: axisOptions(yAxis, "y", yHigh, true),
      layers: { above: [plot] },
    },
  );
  const chart = toScene(config, { width: rect.width + AXIS_LEFT, height: rect.height + AXIS_BOTTOM });
  // Inline the upstream defaults for standalone SVG; keep the existing label size.
  const styled = applyStyles(chart, chartistAxisStyles());
  // Chart coordinates include room for axes; the report rectangle describes the plot area itself.
  return styled.attr({ x: rect.left - AXIS_LEFT, y: rect.top, overflow: "visible" });
}
