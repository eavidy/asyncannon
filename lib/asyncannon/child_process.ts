import { pathToFileURL } from "node:url";
import { BenchItemDefined, BenchSuiteConfig, BenchRunInSubprocessOptions } from "./defined.ts";

export type ChildTask = {
  itemName: string;
  config: BenchSuiteConfig;
  runOptions: BenchRunInSubprocessOptions;
};
export const CHILD_TASK_ENV = "BENCH_CLI_CHILD_TASK";

export async function loadBenchModule(file: string) {
  const mod = (await import(pathToFileURL(file).href)) as {
    BENCH_CONFIG?: BenchSuiteConfig;
    SERIES?: BenchItemDefined<any>[];
  };
  if (typeof mod.BENCH_CONFIG !== "object" || mod.BENCH_CONFIG === null) {
    throw new Error(`${file}: BENCH_CONFIG is not exported`);
  }
  if (
    !Array.isArray(mod.SERIES) ||
    !mod.SERIES.every((item) => item && typeof item.name === "string" && typeof item.run === "function")
  ) {
    throw new Error(`${file}: SERIES must be an array of benchmark items`);
  }
  return { config: mod.BENCH_CONFIG, series: mod.SERIES };
}
