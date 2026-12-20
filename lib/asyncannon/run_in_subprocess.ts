import { fileURLToPath } from "node:url";
import process from "node:process";
import path from "node:path";
import { CHILD_TASK_ENV, ChildTask } from "./child_process.ts";
import { spawn } from "node:child_process";
import { BenchItemDefined, BenchRunInSubprocessOptions, BenchSuiteConfig } from "./defined.ts";

const extension = import.meta.url.endsWith(".ts") ? ".ts" : ".js";
const childEntry = fileURLToPath(new URL(`../subprocess-entry${extension}`, import.meta.url));

export function spawnBenchItem(
  item: BenchItemDefined,
  config: BenchSuiteConfig,
  options: BenchRunInSubprocessOptions,
): Promise<void> {
  const { runtime = process.execPath, runtimeArgs = [] } = options;
  const modulePath = path.resolve(options.modulePath);

  return new Promise((resolve, reject) => {
    const child = spawn(runtime, [...runtimeArgs, childEntry], {
      stdio: "inherit",
      env: {
        ...process.env,
        [CHILD_TASK_ENV]: JSON.stringify({
          config,
          itemName: item.name,
          runOptions: { ...options, modulePath },
        } satisfies ChildTask),
      },
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(signal ? `child process killed by ${signal}` : `child process exited with code ${code}`));
    });
  });
}
