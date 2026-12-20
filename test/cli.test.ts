import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const cli = fileURLToPath(new URL("../dist/bench-cli/main.js", import.meta.url));

test("runs a benchmark in a child process and writes a report", () => {
  const dir = mkdtempSync(join(tmpdir(), "asyncannon-test-"));
  try {
    const modulePath = join(dir, "timer.mjs");
    const output = join(dir, "results");
    writeFileSync(
      modulePath,
      `
      export const BENCH_CONFIG = { benchName: "timer", concurrency: [2], duration: 60, warmupDuration: 0, intervalSample: 10 };
      export const SERIES = ["timer"];
      export default () => ({ fn: () => new Promise(resolve => setTimeout(resolve, 2)), close: async () => {} });
    `,
    );
    execFileSync(process.execPath, [cli, "run", modulePath, "--out", output], { timeout: 15_000 });
    expect(readFileSync(join(output, "report.svg"), "utf8")).toContain("<svg");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 20_000);
