import { BenchCollector, BenchManifestInfo } from "./collector/BenchCollector.ts";
import { createBenchLogger, formatMs, printSeriesTitle, printSummary, type SeriesSummary } from "./utils/logger.ts";
import {
  BenchItemDefined,
  BenchRunInProcessOptions,
  BenchRunInSubprocessOptions,
  BenchSuiteConfig,
} from "./asyncannon/defined.ts";
import { resolveDataDir, runItemInProcess } from "./asyncannon/run_in_process.ts";
import { spawnBenchItem } from "./asyncannon/run_in_subprocess.ts";

export * from "./asyncannon/defined.ts";

async function runBenchSuite(
  series: BenchItemDefined[],
  config: BenchSuiteConfig,
  runItem: (item: BenchItemDefined, config: BenchSuiteConfig) => Promise<unknown>,
) {
  const startTime = performance.now();
  const summaries: SeriesSummary[] = [];
  for (let i = 0; i < series.length; i++) {
    const item = series[i];
    const name = item.name;
    printSeriesTitle(i, series.length, name);
    const logger = createBenchLogger();
    const itemStart = performance.now();
    try {
      await runItem(item, config);
      logger.info(`done in ${formatMs(performance.now() - itemStart)}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn(`failed    ${message}`);
      summaries.push({ name, success: 0, failed: 0, duration: 0, ops: 0, error: message });
    }
  }
  printSummary(summaries, performance.now() - startTime);
}

/**
 * @public
 */
export async function asynccannon(
  series: BenchItemDefined[],
  config: BenchSuiteConfig,
  options: BenchRunInSubprocessOptions | BenchRunInProcessOptions = {},
): Promise<void> {
  const mode = options.mode ?? "in-process";
  const manifestInfo = getManifestInfo(config, mode);
  const seriesName = series.map((item) => item.name);
  printBenchHeader(seriesName, config, mode);
  const collector = new BenchCollector(resolveDataDir(options.resultDir));
  switch (options.mode) {
    case "subprocess":
      await runBenchSuite(series, config, (item, config) => spawnBenchItem(item, config, options));
      break;
    case "in-process":
      await runBenchSuite(series, config, (item, config) => runItemInProcess(item, config, options));
      break;
    case "in-process-gc":
      if (typeof globalThis.gc !== "function") throw new Error("");
      await runBenchSuite(series, config, (item, config) => runItemInProcess(item, config, options));
      break;
    default:
      throw new Error("unknown mode");
  }
  await collector.saveManifest(manifestInfo, seriesName);
}

function printBenchHeader(seriesName: string[], input: BenchSuiteConfig, mode: string) {
  const concurrency = typeof input.concurrency === "number" ? [input.concurrency] : input.concurrency;
  console.log(`\nBenchmark: ${input.suiteName}`);
  console.log(`  series       ${seriesName.join(", ")}`);
  console.log(`  concurrency  ${concurrency.join(", ")} (${formatMs(input.duration)} each)`);
  console.log(`  warmup       ${formatMs(input.warmupDuration ?? 0)}`);
  if (input.intervalSample) {
    console.log(`  sampling     every ${formatMs(input.intervalSample)}`);
  }
  console.log(`  mode         ${mode}`);
  if (input.meta !== undefined) console.log(`  meta         ${JSON.stringify(input.meta)}`);
}
function getManifestInfo(config: BenchSuiteConfig, mode: string): BenchManifestInfo {
  return {
    benchName: config.suiteName,
    params: {
      concurrency: config.concurrency,
      duration: config.duration,
      warmupDuration: config.warmupDuration,
      intervalSample: config.intervalSample ?? 0,
    },
    meta: config.meta,
    mode: mode,
  };
}
