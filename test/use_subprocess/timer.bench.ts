import { writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { type BenchSuiteConfig, defineBenchItem } from "../../lib/asyncannon.ts";

// tsx must transform this enum; Node's default type stripping cannot run it.
enum Delay {
  Milliseconds = 2,
}

export const BENCH_CONFIG: BenchSuiteConfig = {
  suiteName: "TypeScript timer",
  concurrency: [1],
  duration: 40,
  intervalSample: 10,
};

export const SERIES = [
  defineBenchItem<unknown>({
    name: "timer",
    async setup() {
      return Delay.Milliseconds;
    },
    async run(_context, delay) {
      if (delay !== Delay.Milliseconds) throw new Error("Expected the delay returned by setup");
      await setTimeout(delay);
    },
    async teardown(delay) {
      const output = process.env.ASYNCANNON_TEST_TIMER_OBSERVATION;
      if (!output) throw new Error("Missing observation path");
      await writeFile(output, JSON.stringify({ delay, pid: process.pid }));
    },
  }),
];
