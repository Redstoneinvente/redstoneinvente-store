/**
 * Prints the launch checklist using the current environment variables.
 *   npm run check:launch      (exit code 1 if any required check fails)
 * Uses the same rules as /admin/launch and the production checkout gate.
 */
import { register } from "node:module";
void register;
const { launchChecks } = await import("../src/lib/launch.ts");
const checks = launchChecks();
for (const c of checks) console.log(`${c.ok ? "✔" : c.required ? "✘" : "!"} ${c.label}${c.ok || !c.detail ? "" : `\n    ${c.detail.replace(/\n/g, "\n    ")}`}`);
const failing = checks.filter((c) => c.required && !c.ok).length;
console.log(failing ? `\n${failing} required check(s) failing: production checkout stays closed.` : "\nAll required checks pass.");
process.exit(failing ? 1 : 0);
