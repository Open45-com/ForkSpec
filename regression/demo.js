import { runExport } from "./runner.js";
import { beforeDiscount, afterDiscount } from "./adapters.js";

const [policy, file, ...extra] = process.argv.slice(2);
const checkout =
  policy === "before"
    ? beforeDiscount
    : policy === "after"
      ? afterDiscount
      : null;
if (!checkout || !file || extra.length) {
  console.error("Usage: node regression/demo.js before|after <export.json>");
  process.exitCode = 2;
} else {
  try {
    process.exitCode = await runExport(file, checkout);
  } catch (error) {
    console.error(error.code ? "Cannot read export." : error.message);
    process.exitCode = 2;
  }
}
