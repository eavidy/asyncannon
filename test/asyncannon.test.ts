import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, vi } from "vitest";
import {
  asynccannon,
  type BenchItemDefined,
  type BenchRunInProcessOptions,
  type BenchRunInSubprocessOptions,
} from "../lib/asyncannon.ts";
import { BenchCollector } from "../lib/collector/BenchCollector.ts";
import * as inProcess from "../lib/asyncannon/run_in_process.ts";
import { BENCH_CONFIG, SERIES } from "./use_subprocess/timer.bench.ts";

const modulePath = fileURLToPath(new URL("./use_subprocess/timer.bench.ts", import.meta.url));
const cases: { label: string; options: BenchRunInProcessOptions | BenchRunInSubprocessOptions }[] = [
  { label: "the current process", options: { mode: "in-process" } },
  {
    label: "a tsx child process",
    options: {
      mode: "subprocess",
      modulePath,
      // spawn cannot launch pnpm's .cmd shim directly on Windows.
      ...(process.platform === "win32"
        ? { runtime: process.execPath, runtimeArgs: [createRequire(import.meta.url).resolve("tsx/cli")] }
        : { runtime: "tsx" }),
    },
  },
];

test("passes the suite options to the in-process runner and records manifest metadata", async () => {
  const stopBeforeMeasurement = new Error("simulated setup failure");
  const runItem = vi.spyOn(inProcess, "runItemInProcess").mockRejectedValue(stopBeforeMeasurement);
  const saveManifest = vi.spyOn(BenchCollector.prototype, "saveManifest").mockResolvedValue(undefined);
  const config = { ...BENCH_CONFIG, meta: { test: "metadata" } };
  const options = { mode: "in-process", resultDir: "not-written" } as const;
  try {
    await asynccannon(SERIES, config, options);
    expect(runItem).toHaveBeenCalledExactlyOnceWith(SERIES[0], config, options);
    expect(saveManifest).toHaveBeenCalledTimes(1);
    expect(saveManifest.mock.calls[0][0]).toMatchObject({
      benchName: config.suiteName,
      meta: config.meta,
      mode: options.mode,
    });
  } finally {
    runItem.mockRestore();
    saveManifest.mockRestore();
  }
});

test.each(cases)(
  "writes benchmark results from $label",
  async ({ options }) => {
    const dir = await mkdtemp(join(tmpdir(), "asyncannon-suite-test-"));
    const resultDir = join(dir, "results");
    const observation = join(dir, "observation.json");
    vi.stubEnv("ASYNCANNON_TEST_TIMER_OBSERVATION", observation);
    try {
      // A child loads its own callbacks from disk, not from the calling process.
      const series: BenchItemDefined[] =
        options.mode === "subprocess"
          ? [
              {
                name: "timer",
                async run() {
                  throw new Error("Expected to load the fixture in the child");
                },
              },
            ]
          : SERIES;
      await asynccannon(series, BENCH_CONFIG, { ...options, resultDir });

      const collector = new BenchCollector(resultDir);
      expect(await collector.readManifest()).toMatchObject({
        benchName: BENCH_CONFIG.suiteName,
        mode: options.mode,
        params: { concurrency: [1], duration: 40, intervalSample: 10 },
        series: ["timer"],
      });
      const { result } = await collector.getBenchResult("timer");
      expect(result.totalSuccessSamples).toBeGreaterThan(0);
      expect(result.totalFailedSamples).toBe(0);
      expect(await collector.readSampleFile("timer")).toHaveLength(result.totalSuccessSamples);

      const { delay, pid } = JSON.parse(await readFile(observation, "utf8"));
      expect(delay).toBe(2);
      if (options.mode === "subprocess") expect(pid).not.toBe(process.pid);
      else expect(pid).toBe(process.pid);
    } finally {
      vi.unstubAllEnvs();
      await rm(dir, { recursive: true, force: true });
    }
  },
  15_000,
);
