import process from "node:process";
import { CHILD_TASK_ENV, loadBenchModule, type ChildTask } from "./asyncannon/child_process.ts";
import { runItemInProcess } from "./asyncannon/run_in_process.ts";

const taskJson = process.env[CHILD_TASK_ENV];
if (!taskJson) throw new Error(`Missing ${CHILD_TASK_ENV}`);
const { config, itemName, runOptions } = JSON.parse(taskJson) as ChildTask;
const { series } = await loadBenchModule(runOptions.modulePath);
const item = series.find(({ name }) => name === itemName);
if (!item) throw new Error(`${runOptions.modulePath}: unknown benchmark series ${itemName}`);
await runItemInProcess(item, config, {
  mode: "in-process",
  resultDir: runOptions.resultDir,
});
