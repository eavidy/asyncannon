import { setTimeout } from "node:timers/promises";

export const BENCH_CONFIG = {
  suiteName: "Timer comparison",
  concurrency: [4, 16, 32],
  duration: 350,
  warmupDuration: 80,
  intervalSample: 50,
};

export const SERIES = [3, 6].map((ms) => ({
  name: `timer-${ms}ms`,
  run: () => setTimeout(ms),
}));
