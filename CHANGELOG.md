# asyncannon

## 0.3.1

### Patch Changes

- 32f5b1e: Give SVG reports a white background and automatically assign distinct colors shared by each series' legend, charts, and tables.

## 0.3.0

### Minor Changes

- 081783a: `runConcurrencyBench` 的 `collectorSuccess` 和 `collectorFailed` 选项改为必填的 `onOperateSuccess(sample)` 和 `onOperateFailed(sample)` 回调。要继续使用收集器，可在对应回调中调用 `collector.push(sample)`。

## 0.2.1

### Patch Changes

- 6130241: Generate standalone benchmark SVG reports with Chartist instead of ECharts, without requiring a browser or Canvas.
