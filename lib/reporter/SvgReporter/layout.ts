import { node, type SceneNode } from "chartist";
import { type Axis, renderChart, type Series } from "./chart.ts";
export { format } from "./chart.ts";

export const WIDTH = 1200;
export const MARGIN = 40;
export const CONTENT_WIDTH = WIDTH - MARGIN * 2;
export const CHART_HEIGHT = 220;
export const ROW_HEIGHT = 22;
export const BETTER_HINT = { higher: "higher is better", lower: "lower is better" };

export type Rect = { left: number; top: number; width: number; height: number };
export type TableColumn = { title: string; width: number; align?: "left" | "right" };
type TableRow = { cells: string[]; color: string };

type Ranked<T> = { item: T; index: number; value: number | null; ratio: number | null };

/**
 * 按数值从高到低排序（无数据的项排在末尾，同值保持原顺序），
 * 并计算每项相对于最低值的倍数；最低值为 0 时只有同为 0 的项有倍数。
 */
export function rankDescending<T>(items: readonly T[], value: (item: T) => number | null): Ranked<T>[] {
  const ranked: Ranked<T>[] = items.map((item, index) => ({ item, index, value: value(item), ratio: null }));
  ranked.sort((a, b) => {
    if (a.value === null || b.value === null) {
      return (a.value === null ? 1 : 0) - (b.value === null ? 1 : 0) || a.index - b.index;
    }
    return b.value - a.value || a.index - b.index;
  });
  const values = ranked.flatMap((row) => (row.value === null ? [] : [row.value]));
  const lowest = values.length ? Math.min(...values) : null;
  for (const row of ranked) {
    if (row.value === null || lowest === null) continue;
    row.ratio = lowest === 0 ? (row.value === 0 ? 1 : null) : row.value / lowest;
  }
  return ranked;
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const formatRatio = (ratio: number | null) => (ratio === null ? "N/A" : `${ratio.toFixed(2)}x`);

export const errorRate = (success: number, failed: number) =>
  success + failed > 0 ? (failed / (success + failed)) * 100 : null;

/** 自上而下累积 SVG 区块，每个区块只需关心自己的高度。 */
export class ReportLayout {
  top = 0;
  readonly charts: SceneNode[] = [];
  readonly graphics: SceneNode[] = [];
  readonly seriesNames = new Set<string>();

  text(
    text: string,
    options: {
      x?: number;
      color?: string;
      fontSize?: number;
      bold?: boolean;
      italic?: boolean;
      align?: "left" | "right";
    } = {},
  ) {
    const size = options.fontSize ?? 12;
    this.graphics.push(
      node("text", {
        x: options.x ?? MARGIN,
        y: this.top + size,
        fill: options.color,
        "font-size": size,
        "font-weight": options.bold ? "bold" : undefined,
        "font-style": options.italic ? "italic" : undefined,
        "text-anchor": options.align === "right" ? "end" : "start",
      }).text(text),
    );
  }

  /** 标题，hint 右对齐显示在同一行。 */
  heading(text: string, size = 15, hint?: string) {
    this.top += 8;
    this.text(text, { fontSize: size, bold: true });
    if (hint) this.text(hint, { x: WIDTH - MARGIN, align: "right", italic: true });
    this.top += size + 12;
  }

  table(columns: TableColumn[], rows: TableRow[], left = MARGIN) {
    const xs: number[] = [];
    let x = left;
    for (const column of columns) {
      xs.push(column.align === "right" ? x + column.width : x);
      x += column.width;
    }
    columns.forEach((column, i) => this.text(column.title, { x: xs[i], align: column.align, bold: true }));
    this.top += ROW_HEIGHT - 4;
    this.graphics.push(
      node("line", {
        x1: left,
        y1: this.top,
        x2: Math.min(x, WIDTH - MARGIN),
        y2: this.top,
        stroke: "currentColor",
      }),
    );
    this.top += 4;
    for (const row of rows) {
      row.cells.forEach((cell, i) => this.text(cell, { x: xs[i], align: columns[i].align, color: row.color }));
      this.top += ROW_HEIGHT;
    }
  }

  /** 在给定矩形中添加一组坐标系与系列，不移动 top。 */
  grid(rect: Rect, xAxis: Axis, yAxis: Axis, series: Series[]) {
    for (const item of series) this.seriesNames.add(item.name);
    if (rect.width > 0 && rect.height > 0) this.charts.push(renderChart(rect, xAxis, yAxis, series));
  }
}
