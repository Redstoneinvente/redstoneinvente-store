/**
 * DEVELOPMENT FIXTURE: puts test stock on the catalog so checkout can be tried
 * locally. Refuses to run unless DEPLOY_ENV is local or staging.
 *   DEPLOY_ENV=local node --experimental-strip-types scripts/seed-dev.ts
 */
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const env = process.env.DEPLOY_ENV;
if (env !== "local" && env !== "staging") {
  console.error("Refusing to seed: DEPLOY_ENV must be local or staging.");
  process.exit(1);
}
const file = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "store.db");
fs.mkdirSync(path.dirname(file), { recursive: true });
const db = new DatabaseSync(file);
db.exec("CREATE TABLE IF NOT EXISTS inventory (sku TEXT PRIMARY KEY, on_hand INTEGER NOT NULL DEFAULT 0 CHECK (on_hand >= 0), reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0), updated_at TEXT NOT NULL DEFAULT (datetime('now')))");
const stock: Record<string, number> = {
  "RI-X1VI-PRT-LGT": 12,
  "RI-X1VI-PRT-DRK": 3,
  "RI-X1VI-PRT-RED": 0, // out of stock on purpose, to exercise that state
  "RI-X1IV-PRT-LGT": 8,
  "RI-X1IV-PRT-RED": 6,
  "RI-X1VIII-PRT-LGT": 10,
  "RI-X1VIII-PRT-DRK": 10,
  "RI-X1IV-PRT-GLW": 15,
  "RI-X1VI-PRT-GLW": 20,
  "RI-X1VIII-PRT-GLW": 15,
  "RI-X1V-PRT-GLW": 10,
  "RI-X1VII-PRT-GLW": 10,
  "RI-X1VI-SHT-CHR": 0,
};
const up = db.prepare("INSERT INTO inventory (sku, on_hand, reserved) VALUES (?, ?, 0) ON CONFLICT(sku) DO UPDATE SET on_hand = excluded.on_hand, reserved = 0");
for (const [sku, n] of Object.entries(stock)) up.run(sku, n);
console.log(`Seeded test stock into ${file}:`, stock);
