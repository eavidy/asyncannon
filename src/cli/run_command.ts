import path from "node:path";
import fs from "node:fs/promises";
import {
  BenchCollector,
  type BenchRunMode,
  type BenchRunInProcessOptions,
  type BenchRunInSubprocessOptions,
  type BenchSuiteConfig,
  genResultSvgFromResultDir,
  asynccannon,
} from "asyncannon";
import { resolveSvgReportOptions } from "asyncannon/report/svg";
import { type SvgReportCliOptions, toSvgReportOptions } from "./report_options.ts";
import { loadBenchModule } from "./subprocess.ts";

export const BENCH_RUN_MODES: BenchRunMode[] = ["subprocess", "in-process", "in-process-gc"];

export type RunOptions = SvgReportCliOptions & {
  series?: string[];
  out?: string;
  concurrency?: number[];
  duration?: number;
  warmup?: number;
  interval?: number;
  meta?: Record<string, unknown>;
  report: boolean;
  mode?: BenchRunMode;
};

/** Run the selected benchmark items using the requested execution mode. */
export async function runCommand(modulePath: string, options: RunOptions): Promise<void> {
  modulePath = path.resolve(modulePath);
  const baseDir = path.dirname(modulePath);
  const { config: base, series } = await loadBenchModule(modulePath);
  const seriesFilter = new Set(options.series);
  const selected = seriesFilter.size ? series.filter((item) => seriesFilter.has(item.name)) : series;
  if (!selected.length) throw new Error("No series to run");
  const resultNames = selected.map(({ name }) => BenchCollector.replaceName(name));
  if (new Set(resultNames).size !== selected.length)
    throw new Error("Benchmark series must have distinct result names");

  const outputDir =
    options.out === undefined ? path.resolve(baseDir, base.resultDir ?? ".bench-data") : path.resolve(options.out);
  const mode = options.mode ?? base.mode ?? "subprocess";
  if (!BENCH_RUN_MODES.includes(mode)) throw new Error(`Unknown benchmark mode: ${mode}`);
  const gc = mode === "in-process-gc" ? globalThis.gc : undefined;
  if (mode === "in-process-gc" && !gc) throw new Error("in-process-gc requires a runtime started with GC exposed");
  const config: BenchSuiteConfig = {
    suiteName: base.suiteName,
    concurrency: options.concurrency ?? base.concurrency,
    duration: options.duration ?? base.duration,
    warmupDuration: options.warmup ?? base.warmupDuration,
    intervalSample: options.interval ?? base.intervalSample,
    meta: options.meta ? { ...base.meta, ...options.meta } : base.meta,
  };
  const runOptions: BenchRunInProcessOptions | BenchRunInSubprocessOptions =
    mode === "subprocess"
      ? {
          mode,
          modulePath,
          resultDir: outputDir,
          ...(base.mode === "subprocess" && { runtime: base.runtime, runtimeArgs: base.runtimeArgs }),
        }
      : { mode, resultDir: outputDir };
  const report = toSvgReportOptions(options);
  if (options.report) resolveSvgReportOptions(report);
  const collector = new BenchCollector(outputDir);
  await collector.ensureDirsExist();
  const files = await fs.readdir(outputDir);
  if (files.length) throw new Error(`Output directory is not empty: ${outputDir}`);

  await asynccannon(selected, config, runOptions);
  console.log(`\nResults saved to ${outputDir}`);
  if (!options.report) return;
  const svg = await genResultSvgFromResultDir(outputDir, { report });
  console.log(`\nSVG report generated: ${svg}`);
}
