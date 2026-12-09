import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * SQLite via Node's built-in driver (Node >= 22.13). One file, no native build.
 * Host on a server with a persistent disk and back the file up (see docs/HANDOVER.md).
 */

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS inventory (
  sku        TEXT PRIMARY KEY,
  on_hand    INTEGER NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved   INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  ref              TEXT NOT NULL UNIQUE,
  access_key       TEXT NOT NULL,
  status           TEXT NOT NULL,
  test             INTEGER NOT NULL DEFAULT 0,
  email            TEXT NOT NULL,
  name             TEXT NOT NULL,
  phone            TEXT NOT NULL,
  address_json     TEXT NOT NULL,
  country          TEXT NOT NULL,
  shipping_rate_id TEXT NOT NULL,
  shipping_label   TEXT NOT NULL,
  shipping_minor   INTEGER NOT NULL,
  subtotal_minor   INTEGER NOT NULL,
  tax_minor        INTEGER NOT NULL DEFAULT 0,
  total_minor      INTEGER NOT NULL,
  currency         TEXT NOT NULL,
  reserved_until   TEXT,
  stock_held       INTEGER NOT NULL DEFAULT 0,
  note             TEXT,
  tracking         TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at          TEXT,
  fulfilled_at     TEXT
);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL REFERENCES orders(id),
  sku         TEXT NOT NULL,
  device      TEXT NOT NULL,
  design      TEXT NOT NULL,
  colorway    TEXT NOT NULL,
  unit_minor  INTEGER NOT NULL,
  qty         INTEGER NOT NULL CHECK (qty > 0),
  currency    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payment_attempts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id        INTEGER NOT NULL REFERENCES orders(id),
  provider        TEXT NOT NULL,
  merchant_tx_id  TEXT NOT NULL UNIQUE,
  checkout_id     TEXT,
  status          TEXT NOT NULL DEFAULT 'created',
  result_code     TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payment_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  provider     TEXT NOT NULL,
  event_key    TEXT NOT NULL,
  order_id     INTEGER,
  outcome      TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  received_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (provider, event_key)
);

CREATE TABLE IF NOT EXISTS interest (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL,
  device     TEXT NOT NULL,
  design     TEXT,
  other      TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (email, device, design)
);

CREATE TABLE IF NOT EXISTS outbox (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  kind       TEXT NOT NULL,
  order_id   INTEGER,
  to_email   TEXT NOT NULL,
  subject    TEXT NOT NULL,
  text_body  TEXT NOT NULL,
  html_body  TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'queued',
  error      TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at    TEXT,
  UNIQUE (kind, order_id)
);
`;

let _db: DatabaseSync | null = null;

export function db(): DatabaseSync {
  if (_db) return _db;
  const file = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "store.db");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  _db = new DatabaseSync(file);
  _db.exec(SCHEMA);
  return _db;
}

/** Reset the cached handle (tests). */
export function closeDb() {
  _db?.close();
  _db = null;
}

/**
 * Run fn inside an IMMEDIATE transaction (takes the write lock up front, so
 * concurrent checkouts cannot both read the same stock and oversell).
 */
export function tx<T>(fn: (d: DatabaseSync) => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const out = fn(d);
    d.exec("COMMIT");
    return out;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

export type Row = Record<string, unknown>;
