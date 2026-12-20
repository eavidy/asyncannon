import { type BenchSuiteUserConfig, defineBenchItem } from "asyncannon";

export const BENCH_CONFIG: BenchSuiteUserConfig = {
  suiteName: "PostgreSQL client query",
  duration: 250,
  concurrency: [25, 100, 200, 400],
  intervalSample: 500,
  warmupDuration: 100,

  resultDir: "./.benchResult",
  runtime: "tsx",
  mode: "subprocess",

  meta: {
    poolSize: 4,
    maxPipeline: 100,
    queryName: "selectArgs",
  },
};

export const SERIES = [
  defineBenchItem({
    name: "postgres",
    async setup(): Promise<number> {
      return randomInt(50);
    },
    async run(_context, _data) {
      return new Promise<void>((resolve) => setTimeout(resolve, randomInt(50)));
    },
    async teardown(_data) {},
  }),
  defineBenchItem({
    name: "pg",
    async run() {
      return new Promise<void>((resolve) => setTimeout(resolve, randomInt(50)));
    },
  }),
];
function randomInt(max: number) {
  return Math.floor(Math.random() * max);
}
