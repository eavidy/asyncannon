import { analyzeSampleGroup, type ConcurrencyBenchSample } from "asyncannon";
import { renderSvgString } from "asyncannon/report/svg";
import { expect, test } from "vitest";

function sampleGroup(
  name: string,
  successSamples: ConcurrencyBenchSample[] = [
    [10, 14],
    [20, 28],
    [600, 608],
  ],
) {
  const timestamp = [0, 500, 1000];
  const mib = 1024 ** 2;
  return analyzeSampleGroup({
    run: {
      name,
      warmup: { iterations: 0, duration: 0 },
      stageSamples: [
        { concurrency: 1, startTime: 0 },
        { concurrency: 2, startTime: 500 },
      ],
      totalSuccessSamples: successSamples.length,
      totalFailedSamples: 0,
      startTime: 0,
      endTime: 1000,
      clearTime: 1000,
      snapshot: {
        timestamp,
        user: [0, 2000, 16000],
        system: [0, 1000, 5000],
        rss: [40, 44, 48].map((size) => size * mib),
        heapTotal: [12, 16, 16].map((size) => size * mib),
        heapUsed: [8, 9, 11].map((size) => size * mib),
        external: [2, 3, 4].map((size) => size * mib),
        arrayBuffers: [0.5, 1, 2].map((size) => size * mib),
        currentConcurrency: timestamp.map(
          (time) => successSamples.filter(([start, end]) => start <= time && end > time).length,
        ),
        nextOperationIndex: timestamp.map((time) => successSamples.filter(([start]) => start < time).length),
        successCount: timestamp.map((time) => successSamples.filter(([, end]) => end <= time).length),
        errorCount: [0, 0, 0],
      },
    },
    successSamples,
    failedSamples: [],
  });
}

test("renders the complete standalone SVG report", async () => {
  const svg = await renderSvgString({
    title: "Concurrency benchmark example",
    results: [
      sampleGroup("A < B"),
      sampleGroup("Baseline", [
        [10, 18],
        [490, 502],
        [510, 525],
        [600, 619],
      ]),
      sampleGroup("missing", []),
    ],
    manifest: {
      createdAt: "2026-01-01T00:00:00.000Z",
      mode: "in-process",
      params: { concurrency: [1, 2], duration: 500, intervalSample: 500 },
      environment: {
        runtime: "node",
        runtimeVersion: "v26.15.0",
        v8: "example",
        platform: "linux",
        arch: "arm64",
        osRelease: "example",
        cpuModel: "Example CPU",
        cpuCount: 8,
        totalMemory: 16 * 1024 ** 3,
      },
    },
  });
  await expect(svg).toMatchFileSnapshot("./__snapshots__/full-report.svg");
});

test("keeps CPU stair steps and stage markers on a continuous time axis", async () => {
  const svg = await renderSvgString({ results: [sampleGroup("timer")], sections: ["cpu"], metrics: ["cpu"] });
  expect(svg).toMatch(/<path d="M[^"]+H[^"]+V[^"]+"/);
  expect(svg).toContain('stroke-dasharray="4 4"');
  expect(svg).not.toMatch(/NaN|Infinity|foreignObject/);
});

test("paints the full canvas white and shares distinct colors across legends, charts and tables", async () => {
  const results = Array.from({ length: 32 }, (_, i) => sampleGroup(`Series ${i + 1}`));
  const svg = await renderSvgString({ results, sections: ["summary", "throughput"], metrics: ["ops"] });
  expect(svg).toMatch(
    /^<svg\b[^>]*viewBox="0 0 (\d+) (\d+)"[^>]*><title>[^<]*<\/title><rect width="\1" height="\2" fill="#fff"\/>/,
  );
  const legend = [
    ...svg.matchAll(/<rect\b[^>]*rx="[^"]+"[^>]*fill="(#[0-9a-f]{6})"\/><text\b[^>]*>(Series \d+)<\/text>/g),
  ];
  expect(legend.map(([, , name]) => name)).toEqual(results.map(({ name }) => name));
  expect(new Set(legend.map(([, color]) => color)).size).toBe(results.length);
  for (const [, color, name] of legend) {
    expect(svg).toMatch(new RegExp(`<path\\b[^>]*stroke="${color}"`));
    expect(svg).toMatch(new RegExp(`<text\\b[^>]*fill="${color}"[^>]*>${name}</text>`));
  }
  expect(svg).toMatch(/<text[^>]*font-size="10px"/);
  expect(svg).toMatch(/<line[^>]*stroke="rgb\(0, 0, 0\)"[^>]*stroke-opacity="0.2"[^>]*>/);
});
