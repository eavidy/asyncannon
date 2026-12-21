import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const cli = fileURLToPath(new URL("../dist/src/cli.js", import.meta.url));

test.each(["subprocess", "in-process", "in-process-gc"])(
  "runs a benchmark in %s mode and writes a report",
  (mode) => {
    const dir = mkdtempSync(join(tmpdir(), "asyncannon-test-"));
    try {
      const benchmarkDir = join(dir, "benchmark");
      mkdirSync(benchmarkDir);
      const modulePath = join(benchmarkDir, "timer.mjs");
      writeFileSync(
        modulePath,
        `
      import { writeFileSync } from "node:fs";
      export const BENCH_CONFIG = { suiteName: "timer", concurrency: [2], duration: 60, warmupDuration: 0, intervalSample: 10, resultDir: "results", mode: "in-process" };
      export const SERIES = [
        { name: "setup-fails", async setup() { throw new Error("setup failed"); }, async run() {} },
        {
          name: "timer",
          async setup() { return 2; },
          async run(_context, delay) {
            if (delay !== 2) throw new Error("setup value was not passed to run");
            await new Promise(resolve => setTimeout(resolve, delay));
          },
          async teardown(delay) {
            writeFileSync(new URL("./teardown.json", import.meta.url), JSON.stringify({ delay, ppid: process.ppid }));
          },
        },
      ];
    `,
      );
      const args = [cli, "run", modulePath, "--mode", mode];
      if (mode === "in-process-gc") args.unshift("--expose-gc");
      if (mode === "subprocess") args.push("--out", "override");
      execFileSync(process.execPath, args, { cwd: dir, timeout: 15_000 });
      const output = mode === "subprocess" ? join(dir, "override") : join(benchmarkDir, "results");
      const svg = readFileSync(join(output, "report.svg"), "utf8");
      expect(svg).toContain("<svg");
      expect(svg).toContain("Throughput by concurrency");
      expect(svg).toContain("Latency distribution by stage");
      expect(svg).toContain("CPU utilization");
      expect(svg).toContain("ct-grid");
      expect(svg).not.toMatch(/NaN|Infinity|foreignObject/);
      const manifest = JSON.parse(readFileSync(join(output, "manifest.json"), "utf8"));
      expect(manifest).toMatchObject({ benchName: "timer", mode, series: ["timer"] });
      const teardown = JSON.parse(readFileSync(join(benchmarkDir, "teardown.json"), "utf8"));
      expect(teardown.delay).toBe(2);
      if (mode === "subprocess") expect(teardown.ppid).not.toBe(process.pid);
      else expect(teardown.ppid).toBe(process.pid);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  20_000,
);
