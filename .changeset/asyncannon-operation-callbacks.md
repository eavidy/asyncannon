---
"asyncannon": minor
---

`runConcurrencyBench` 的 `collectorSuccess` 和 `collectorFailed` 选项改为必填的 `onOperateSuccess(sample)` 和 `onOperateFailed(sample)` 回调。要继续使用收集器，可在对应回调中调用 `collector.push(sample)`。
