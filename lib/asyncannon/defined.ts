/**
 * @public
 */
export type BenchItemDefined<T = unknown> = {
  name: string;
  run: (context: {}, instance: T) => Promise<unknown>;
  setup?: () => Promise<T>;
  teardown?: (instance: T) => Promise<unknown>;
};
/**
 * @public
 */
export function defineBenchItem<T>(item: BenchItemDefined<T>): BenchItemDefined<T> {
  return item;
}
/**
 * @public
 */
export type BenchSuiteUserConfig = BenchSuiteConfig &
  (Omit<BenchRunInSubprocessOptions, "modulePath"> | BenchRunInProcessOptions);

/**
 * @public
 */
export type BenchSuiteConfig = {
  suiteName: string;
  /**
   * 每组并发的持续时间，单位毫秒。
   */
  duration: number;
  concurrency: number | number[];
  /** 预热时长，单位毫秒 */
  warmupDuration?: number;
  /** 采样间隔，单位毫秒 */
  intervalSample?: number;

  /** 附加数据 */
  meta?: Record<string, any>;
};
/**
 * @public
 */
export type BenchRunInSubprocessOptions = {
  mode: "subprocess";
  modulePath: string;
  /** 数据保存目录 */
  resultDir?: string;
  /** 运行命令  */
  runtime?: string;
  /** 命令行启动系列子进程时，追加在默认运行时参数之后、入口文件之前的参数。 */
  runtimeArgs?: string[];
};
/**
 * @public
 */
export type BenchRunInProcessOptions = {
  mode?: "in-process" | "in-process-gc";
  /** 数据保存目录 */
  resultDir?: string;
};
/**
 * @public
 */
export type BenchRunMode = "in-process" | "in-process-gc" | "subprocess";
