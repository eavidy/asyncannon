import path from "node:path";
import { BenchCollector, genResultSvgFromResultDir } from "asyncannon";
import { resolveSvgReportOptions } from "asyncannon/report/svg";
import { type SvgReportCliOptions, toSvgReportOptions } from "./report_options.ts";

export type ReportOptions = SvgReportCliOptions & { force?: boolean; output?: string };

/**
 * 为单个结果目录生成 SVG 报告。未指定任何显示选项且报告已存在时跳过；
 * 指定显示选项时复用缓存的分析结果重新渲染；force 时重新分析并覆盖。
 */
export async function reportCommand(dir: string, options: ReportOptions) {
  const resultDir = path.resolve(dir);
  const report = toSvgReportOptions(options);
  resolveSvgReportOptions(report);
  const manifest = await new BenchCollector(resultDir).readManifest();
  if (!manifest?.series.length) throw new Error(`No benchmark results found in ${resultDir}`);

  const start = performance.now();
  const svgPath = await genResultSvgFromResultDir(resultDir, { force: options.force, report });
  console.log(`generated ${svgPath} (${Math.round(performance.now() - start)}ms)`);
}
