import { BenchCollector } from "../collector/BenchCollector.ts";
import { runConcurrencyBench } from "../ConcurrencyBench.ts";
import { ConcurrencyBenchResult, ConcurrencyBenchResultWithCPUAndMemory } from "../types/bench_result.ts";
import { createBenchLogger, formatCount, formatMs, SeriesSummary } from "../utils/logger.ts";
import path from "node:path";
import { BenchItemDefined, BenchRunInProcessOptions, BenchSuiteConfig } from "./defined.ts";

export async function runItemInProcess(
  item: BenchItemDefined,
  config: BenchSuiteConfig,
  options: BenchRunInProcessOptions,
): Promise<ConcurrencyBenchResultWithCPUAndMemory> {
  const { name, run, setup, teardown } = item;

  const collector = new BenchCollector(resolveDataDir(options.resultDir));
  await collector.ensureDirsExist();
  const logger = createBenchLogger();

  const setupStart = performance.now();
  const setupInfo = await setup?.();
  logger.info(`setup     ${formatMs(performance.now() - setupStart)}`);
  let result: ConcurrencyBenchResultWithCPUAndMemory;
  try {
    // 在初始化之后、测量之前回收，避免前一系列与初始化产生的垃圾计入测量
    if (options.mode === "in-process-gc") {
      if (typeof globalThis.gc !== "function") throw new Error("in-process-gc requires GC to be exposed");
      const gcStart = performance.now();
      globalThis.gc();
      logger.info(`gc        ${formatMs(performance.now() - gcStart)}`);
    }
    await using sampleCollector = await collector.openSampleCollector(name);
    const context = {};
    result = await runConcurrencyBench({
      concurrency: config.concurrency,
      duration: config.duration,
      name: config.suiteName,
      warmupDuration: config.warmupDuration,
      fn: (index) => run(context, setupInfo),
      intervalSample: config.intervalSample,
      onOperateSuccess: (sample) => sampleCollector.push(sample),
      onOperateFailed: () => {},
      onProgress: logger.progress,
    });
    logger.drain(result);
  } finally {
    const closeStart = performance.now();
    await teardown?.(setupInfo);
    logger.info(`teardown  ${formatMs(performance.now() - closeStart)}`);
  }
  await collector.saveBenchResult(name, result);

  const summary = summarizeResult(name, result);
  const failed = summary.failed ? `, ${formatCount(summary.failed)} failed` : "";
  logger.info(
    `result    ${formatCount(summary.success)} ok${failed}, avg ${formatCount(summary.ops)} ops/s` +
      ` over ${formatMs(summary.duration)}`,
  );
  return result;
}
function summarizeResult(name: string, result: ConcurrencyBenchResult): SeriesSummary {
  const duration = result.endTime - result.startTime;
  return {
    name,
    success: result.totalSuccessSamples,
    failed: result.totalFailedSamples,
    duration,
    ops: duration > 0 ? (result.totalSuccessSamples * 1000) / duration : 0,
  };
}
export function resolveDataDir(resultDir?: string) {
  return path.resolve(resultDir ?? "./.bench-data");
}
